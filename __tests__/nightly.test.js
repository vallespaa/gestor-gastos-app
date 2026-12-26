import { execFileSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  BATTERY_JOB,
  COMPLETE_STEP,
  checkRelease,
  checkSameCode,
  describeStatus,
  notify,
  readHistory,
  shouldRun,
} from '../scripts/nightly';

// A GitHub that only knows the calls that the script makes. Each run is
// [number, commit, ...result of the battery in each attempt].
const BOT = 'github-actions[bot]';
const RESULTS = {
  good: { status: 'completed', conclusion: 'success', step: 'success' },
  // The flows ran to the end and some failed.
  bad: { status: 'completed', conclusion: 'failure', step: 'success' },
  // Green without having run the flows, as if the step had another name.
  noFlows: { status: 'completed', conclusion: 'success', step: 'skipped' },
  // The setup failed, or it ran out of time.
  broken: { status: 'completed', conclusion: 'failure', step: 'failure' },
  cancelled: { status: 'completed', conclusion: 'cancelled', step: null },
  skipped: { status: 'completed', conclusion: 'skipped', step: null },
  running: { status: 'in_progress', conclusion: null, step: null },
};

const github = (
  runs,
  { issues = [], commits = [], branch = 'master' } = {},
) => {
  const calls = [];
  const api = (url, body, method) => {
    if (body) calls.push({ url, body, method });
    if (url.startsWith('actions/workflows/nightly.yml/runs'))
      return {
        workflow_runs: runs.map(([number, sha, , options]) => ({
          id: number,
          run_number: number,
          head_sha: sha,
          head_branch: options?.branch ?? branch,
          // What the list of runs shows: green even with no battery.
          conclusion: 'success',
          html_url: `https://run/${number}`,
        })),
      };
    const jobsOf = url.match(/^actions\/runs\/(\d+)\/jobs\?filter=all/);
    if (jobsOf) {
      const attempts = runs.find(([number]) => number === Number(jobsOf[1]))[2];
      return {
        jobs: attempts.flatMap((result, i) => [
          { name: 'decide', status: 'completed', conclusion: 'success' },
          {
            name: BATTERY_JOB,
            run_attempt: i + 1,
            status: RESULTS[result].status,
            conclusion: RESULTS[result].conclusion,
            completed_at: `attempt ${i + 1}`,
            steps: [{ name: COMPLETE_STEP, conclusion: RESULTS[result].step }],
          },
        ]),
      };
    }
    if (url.startsWith('compare/'))
      return {
        total_commits: commits.length,
        commits: commits.map((message) => ({
          sha: 'abcdef0123',
          commit: { message },
        })),
      };
    if (url.startsWith('issues?')) return issues;
    if (url === 'issues') return { number: 99 };
    if (url.startsWith('issues/')) return {};
    throw new Error(`unexpected call: ${url}`);
  };
  return { api, calls };
};

const history = (...runs) => readHistory(github(runs).api, 'master');

describe('the state of the branch', () => {
  it('is green after a good run, with its commit', () => {
    const { ok, text } = describeStatus(history([1, 'aaaaaaa1', ['good']]));
    expect(ok).toBe(true);
    expect(text).toContain('aaaaaaa, attempt 1, https://run/1');
  });

  it('is not green without any run', () => {
    expect(describeStatus(history()).ok).toBe(false);
  });

  it.each(['bad', 'broken', 'cancelled', 'noFlows'])(
    'is red when the last one is %s, and keeps the last good one',
    (result) => {
      const { ok, text } = describeStatus(
        history([2, 'bbbbbbb', [result]], [1, 'aaaaaaa', ['good']]),
      );
      expect(ok).toBe(false);
      expect(text).toContain('Última pasada buena: aaaaaaa');
      expect(text).toContain('EN ROJO');
    },
  );

  // The run itself is green in the list.
  it('does not take a night with no battery for a good one', () => {
    const { lastGood, last } = history(
      [2, 'bbbbbbb', ['skipped']],
      [1, 'aaaaaaa', ['bad']],
    );
    expect(lastGood).toBeUndefined();
    expect(last.sha).toBe('aaaaaaa');
  });

  it('does not count a run on another branch', () => {
    const { batteries } = history([1, 'a', ['good'], { branch: 'feature/x' }]);
    expect(batteries).toEqual([]);
  });

  it('does not count one that is still running', () => {
    const state = history(
      [2, 'bbbbbbb', ['running']],
      [1, 'aaaaaaa', ['good']],
    );
    expect(state.last.sha).toBe('aaaaaaa');
    expect(describeStatus(state).text).toContain('en marcha: https://run/2');
  });
});

describe('repeating an old run', () => {
  const newest = [3, 'ccccccc'];

  it('that is good now does not replace a newer good one', () => {
    const runs = [
      [1, 'aaaaaaa', ['bad', 'good']],
      [...newest, ['good']],
    ];
    expect(history(...runs).lastGood.sha).toBe('ccccccc');
  });

  it('that is good now does not hide that the newest is red', () => {
    const state = history(
      [1, 'aaaaaaa', ['bad', 'good']],
      [...newest, ['bad']],
    );
    expect(state.last.sha).toBe('ccccccc');
    expect(describeStatus(state).ok).toBe(false);
  });

  it('that fails now does not move the last good one back', () => {
    const state = history(
      [...newest, ['bad']],
      [2, 'bbbbbbb', ['good', 'bad']],
      [1, 'aaaaaaa', ['good']],
    );
    expect(state.lastGood.sha).toBe('bbbbbbb');
  });

  it('is red if the newest one fails when repeated', () => {
    const state = history([...newest, ['good', 'bad']]);
    expect(describeStatus(state).ok).toBe(false);
    expect(state.lastGood.sha).toBe('ccccccc');
  });
});

describe('deciding whether to run tonight', () => {
  const tonight = { event: 'schedule', attempt: '1', sha: 'bbbbbbb' };

  it.each([
    ['there is no earlier run', [], true],
    ['the branch has changed', [[1, 'aaaaaaa', ['good']]], true],
    ['the last good one was on this commit', [[1, 'bbbbbbb', ['good']]], false],
    ['the flows already failed on it', [[1, 'bbbbbbb', ['bad']]], false],
    ['it could not finish', [[1, 'bbbbbbb', ['broken']]], true],
    ['it was cancelled', [[1, 'bbbbbbb', ['cancelled']]], true],
    [
      'an old run was repeated on this commit after a newer one',
      [
        [1, 'bbbbbbb', ['bad', 'good']],
        [2, 'aaaaaaa', ['good']],
      ],
      true,
    ],
  ])('when %s', (_case, runs, expected) => {
    expect(shouldRun(tonight, history(...runs))).toBe(expected);
  });

  it.each([
    ['the button', { ...tonight, event: 'workflow_dispatch' }],
    ['a repeated run', { ...tonight, attempt: '2' }],
  ])('always with %s', (_case, input) => {
    expect(shouldRun(input, history([1, 'bbbbbbb', ['good']]))).toBe(true);
  });
});

describe('the notice', () => {
  const run = {
    decide: 'success',
    run: 'true',
    battery: 'failure',
    failed: 'gasto detalle ',
    artifact: 'https://artifact',
    number: 5,
    sha: 'eeeeeee',
    runUrl: 'https://run/5',
  };
  const good = { ...run, battery: 'success', failed: '' };
  const RUNS = [
    [5, 'eeeeeee', ['bad']],
    [4, 'ddddddd', ['good']],
  ];

  // The body of a real notice, written by the script itself.
  const bodyOf = (options, input = run) => {
    const { api, calls } = github(RUNS, options);
    notify(api, 'master', input);
    expect(calls).toHaveLength(1);
    expect(calls[0].url).toBe('issues');
    return calls[0].body.body;
  };
  const ownIssue = () => ({ number: 7, user: { login: BOT }, body: bodyOf() });

  it('says what failed, where the screenshots are and what came in', () => {
    const body = bodyOf({
      commits: [
        'feat: one (#62)\n\nmore',
        'Merge pull request #63 from x',
        'x',
      ],
    });
    expect(body).toContain('`gasto`, `detalle`');
    expect(body).toContain('(https://artifact)');
    expect(body).toContain('[ddddddd, attempt 1](https://run/4)');
    expect(body).toContain('- #62 `feat: one (#62)`');
    expect(body).toContain('- #63 `Merge pull request #63 from x`');
    expect(body).toContain('- abcdef0 `x`');
  });

  it('cannot mention anyone through the title of a pull request', () => {
    const body = bodyOf({ commits: ['fix: ` @someone ` (#1)'] });
    expect(body).toContain("- #1 `fix: ' @someone ' (#1)`");
  });

  it.each([
    ['fails', {}],
    ['is cancelled', { battery: 'cancelled', failed: '' }],
    ['never starts', { battery: 'skipped', failed: '' }],
    ['is not decided', { decide: 'failure', run: '', battery: 'skipped' }],
    [
      'is cancelled early',
      { decide: 'cancelled', run: '', battery: 'skipped' },
    ],
  ])('opens when the battery %s', (_case, input) => {
    bodyOf({}, { ...run, ...input });
  });

  it.each([
    ['open', () => [ownIssue()]],
    ['closed', () => []],
  ])('stays %s on a night with no battery', (_case, issues) => {
    const { api, calls } = github(RUNS, { issues: issues() });
    notify(api, 'master', { ...run, run: 'false', battery: 'skipped' });
    expect(calls).toEqual([]);
  });

  it('is not opened twice', () => {
    const { api, calls } = github(RUNS, { issues: [ownIssue()] });
    notify(api, 'master', run);
    expect(calls).toEqual([]);
  });

  describe.each([
    [
      'of a person who copies it',
      (own) => ({ ...own, user: { login: 'eve' } }),
    ],
    ['of the bot about something else', (own) => ({ ...own, body: 'Hola' })],
    ['without a body', (own) => ({ ...own, body: null })],
    ['that is a pull request', (own) => ({ ...own, pull_request: {} })],
  ])('with an open issue %s', (_case, change) => {
    it('is opened anyway', () => {
      bodyOf({ issues: [change(ownIssue())] });
    });

    it('does not close it after a good run', () => {
      const { api, calls } = github(RUNS, { issues: [change(ownIssue())] });
      notify(api, 'master', good);
      expect(calls).toEqual([]);
    });
  });

  it('is closed after a good run', () => {
    const { api, calls } = github(RUNS, { issues: [ownIssue()] });
    notify(api, 'master', good);
    expect(calls).toEqual([
      expect.objectContaining({ url: 'issues/7/comments' }),
      { url: 'issues/7', body: { state: 'closed' }, method: 'PATCH' },
    ]);
  });

  it.each([
    ['opened', run],
    ['closed', good],
  ])('is not %s by repeating an old run', (_case, input) => {
    const newer = [[6, 'fffffff', ['bad']], ...RUNS];
    const issues = input === good ? [ownIssue()] : [];
    const { api, calls } = github(newer, { issues });
    notify(api, 'master', input);
    expect(calls).toEqual([]);
  });
});

describe('the code to publish', () => {
  const start = process.cwd();
  let dir;
  let tested;

  const write = (name, text) => {
    fs.mkdirSync(path.dirname(path.join(dir, name)), { recursive: true });
    fs.writeFileSync(path.join(dir, name), text);
  };
  const json = (value) => `${JSON.stringify(value, null, 2)}\n`;
  const packages = (version, dependency = '1.0.0', extra = {}) => {
    write('package.json', json({ name: 'app', version, ...extra }));
    write(
      'package-lock.json',
      json({
        name: 'app',
        version,
        packages: {
          '': { name: 'app', version },
          'node_modules/x': { version: dependency },
        },
      }),
    );
  };
  const git = (...args) =>
    execFileSync(
      'git',
      ['-c', 'user.name=t', '-c', 'user.email=t@t', ...args],
      { cwd: dir, encoding: 'utf8' },
    ).trim();
  const commit = () => {
    git('add', '-A');
    git('commit', '-q', '--no-verify', '-m', 'x');
    return git('rev-parse', 'HEAD');
  };

  beforeEach(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), 'nightly-'));
    git('init', '-q');
    packages('1.0.0');
    write('app/a.js', 'a');
    write('x/package.json', json({ version: '1.0.0' }));
    write('docs/CHANGELOG.md', 'a');
    tested = commit();
    process.chdir(dir);
  });
  afterEach(() => {
    process.chdir(start);
    fs.rmSync(dir, { recursive: true });
  });

  it.each([
    ['nothing changes', () => write('docs/CHANGELOG.md', 'a')],
    ['only documents change', () => write('CLAUDE.md', 'b')],
    ['a file of docs that is not .md changes', () => write('docs/a.png', 'b')],
    [
      'only the version and documents change',
      () => {
        packages('1.1.0');
        write('docs/CHANGELOG.md', 'b');
      },
    ],
  ])('is the tested one when %s', (_case, change) => {
    change();
    git('commit', '-q', '--allow-empty', '-m', 'empty');
    git('add', '-A');
    git('commit', '-q', '--allow-empty', '-m', 'x');
    expect(checkSameCode(tested).ok).toBe(true);
  });

  it.each([
    ['the app', 'app/a.js', () => write('app/a.js', 'b')],
    ['a new file', 'app/b.js', () => write('app/b.js', 'b')],
    ['a deleted file', 'app/a.js', () => fs.rmSync(path.join(dir, 'app/a.js'))],
    [
      'a file moved to docs',
      'app/a.js',
      () => fs.renameSync(path.join(dir, 'app/a.js'), path.join(dir, 'docs/a')),
    ],
    [
      'a document moved to the app',
      'app/c.js',
      () =>
        fs.renameSync(
          path.join(dir, 'docs/CHANGELOG.md'),
          path.join(dir, 'app/c.js'),
        ),
    ],
    ['a flow', '.maestro/a.yaml', () => write('.maestro/a.yaml', 'b')],
    ['a test', '__tests__/a.js', () => write('__tests__/a.js', 'b')],
    [
      'a script of package.json',
      'package.json',
      () => packages('1.1.0', '1.0.0', { scripts: { a: 'b' } }),
    ],
    [
      'a dependency in the lock file',
      'package-lock.json',
      () => packages('1.1.0', '1.0.1'),
    ],
    [
      'the package.json of another folder',
      'x/package.json',
      () => write('x/package.json', json({ version: '1.1.0' })),
    ],
  ])('is another one with a change in %s', (_case, file, change) => {
    change();
    commit();
    const { ok, text } = checkSameCode(tested);
    expect(ok).toBe(false);
    expect(text).toContain(file);
  });

  describe('with the last run of the branch', () => {
    const release = (...results) =>
      checkRelease(
        history(...results.map((attempts, i) => [9 - i, tested, attempts])),
      );

    it('can be published after a good one', () => {
      packages('1.1.0');
      commit();
      expect(release(['good']).ok).toBe(true);
    });

    it('cannot if the code changed after it', () => {
      write('app/a.js', 'b');
      commit();
      expect(release(['good']).ok).toBe(false);
    });

    it.each(['bad', 'broken', 'cancelled'])(
      'cannot if it is %s, even with an earlier good one',
      (result) => expect(release([result], ['good']).ok).toBe(false),
    );

    it('cannot without any', () => {
      expect(release(['skipped']).ok).toBe(false);
    });
  });
});

// The script finds the job and the step by their names.
it('uses the names of the workflow', () => {
  const workflow = fs.readFileSync(
    path.resolve('.github/workflows/nightly.yml'),
    'utf8',
  );
  expect(workflow).toMatch(new RegExp(`^  ${BATTERY_JOB}:$`, 'm'));
  expect(workflow).toContain(` name: ${COMPLETE_STEP}\n`);
});

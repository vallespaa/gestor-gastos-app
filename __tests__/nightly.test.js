import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import {
  BATTERY_JOB,
  CHECK_STEP,
  COMPLETE_STEP,
  DECIDE_JOB,
  RUN_STEP,
  describeStatus,
  notify,
  readHistory,
  readResult,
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
  // The battery is skipped too, but it had to run.
  notStarted: { status: 'completed', conclusion: 'skipped', step: null },
  undecided: { status: 'completed', conclusion: 'skipped', step: null },
  undecidedCancelled: {
    status: 'completed',
    conclusion: 'skipped',
    step: null,
  },
  // Green with failures, because the step that looks at them is gone.
  unchecked: { status: 'completed', conclusion: 'success', step: 'success' },
  running: { status: 'in_progress', conclusion: null, step: null },
};

const DECISIONS = { undecided: 'failure', undecidedCancelled: 'cancelled' };
// The step that looks at the failures is skipped if there are none.
const CHECKS = { good: 'skipped', bad: 'failure' };
const jobsOfAttempt = (result, i) => [
  {
    name: DECIDE_JOB,
    run_attempt: i + 1,
    status: 'completed',
    conclusion: DECISIONS[result] ?? 'success',
    completed_at: `decided ${i + 1}`,
    steps: [
      {
        name: RUN_STEP,
        conclusion:
          result === 'skipped' || DECISIONS[result] ? 'skipped' : 'success',
      },
    ],
  },
  {
    name: BATTERY_JOB,
    run_attempt: i + 1,
    status: RESULTS[result].status,
    conclusion: RESULTS[result].conclusion,
    completed_at: `attempt ${i + 1}`,
    steps: [
      { name: COMPLETE_STEP, conclusion: RESULTS[result].step },
      ...(CHECKS[result]
        ? [{ name: CHECK_STEP, conclusion: CHECKS[result] }]
        : []),
    ],
  },
];
// What `decide` sees of its own run while it reads the history.
const DECIDING = {
  name: DECIDE_JOB,
  run_attempt: 1,
  status: 'in_progress',
  conclusion: null,
  steps: [],
};

// What GitHub answers to each call, by the start of its address.
const routes = (
  runs,
  { issues = [], commits = [], more = 0, branch = 'master' } = {},
) => [
  [
    'actions/workflows/nightly.yml/runs',
    {
      workflow_runs: runs.map(([number, sha, , options]) => ({
        id: number,
        run_number: number,
        head_sha: sha,
        head_branch: options?.branch ?? branch,
        status: options?.status ?? 'completed',
        // What the list of runs shows: green even with no battery.
        conclusion: options?.conclusion ?? 'success',
        html_url: `https://run/${number}`,
      })),
    },
  ],
  ...runs.map(([number, , attempts]) => [
    `actions/runs/${number}/jobs?filter=all`,
    {
      jobs:
        attempts === 'deciding' ? [DECIDING] : attempts.flatMap(jobsOfAttempt),
    },
  ]),
  [
    'compare/',
    {
      total_commits: commits.length + more,
      commits: commits.map((message) => ({
        sha: 'abcdef0123',
        commit: { message },
      })),
    },
  ],
  ['issues?', issues],
  ['issues', { number: 99 }],
];

const github = (runs, options = {}) => {
  const calls = [];
  const api = (url, body, method) => {
    if (body) calls.push({ url, body, method });
    const route = routes(runs, options).find(([start]) =>
      url.startsWith(start),
    );
    if (!route || url.startsWith(options.broken)) throw new Error(`no ${url}`);
    return route[1];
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

  it.each([
    'bad',
    'broken',
    'cancelled',
    'noFlows',
    'unchecked',
    'notStarted',
    'undecided',
    'undecidedCancelled',
  ])(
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

  it.each([
    ['is red if GitHub could not read it', 'completed', 'failure', false],
    ['ignores it if it was cancelled', 'completed', 'cancelled', true],
    ['ignores it while it is in the queue', 'queued', null, true],
  ])('with a run without jobs %s', (_case, status, conclusion, ok) => {
    const state = history(
      [2, 'bbbbbbb', [], { status, conclusion }],
      [1, 'aaaaaaa', ['good']],
    );
    expect(describeStatus(state).ok).toBe(ok);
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
    ['it could not even be decided', [[1, 'bbbbbbb', ['undecided']]], true],
    [
      'it could not finish after a good one on this commit',
      [
        [2, 'bbbbbbb', ['broken']],
        [1, 'bbbbbbb', ['good']],
      ],
      true,
    ],
    [
      'the good one was cancelled when repeated',
      [[1, 'bbbbbbb', ['good', 'cancelled']]],
      true,
    ],
    [
      'nothing changed for several nights',
      [
        [3, 'bbbbbbb', ['skipped']],
        [2, 'bbbbbbb', ['skipped']],
        [1, 'bbbbbbb', ['good']],
      ],
      false,
    ],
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

  // It reads the history from inside its own run.
  it('does not count itself as a run that could not finish', () => {
    const state = history([2, 'bbbbbbb', 'deciding'], [1, 'bbbbbbb', ['good']]);
    expect(state.last).toMatchObject({ number: 1, good: true });
    expect(shouldRun(tonight, state)).toBe(false);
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
    failed: 'gasto detalle',
    complete: true,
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

  it('says how many commits do not fit', () => {
    expect(bodyOf({ commits: ['x'], more: 3 })).toContain('- Y 3 commits más.');
    expect(bodyOf({ commits: ['x'] })).not.toContain('commits más');
  });

  it('is opened even if a newer run was cancelled in the queue', () => {
    const cancelled = { status: 'completed', conclusion: 'cancelled' };
    const { api, calls } = github([[6, 'fffffff', [], cancelled], ...RUNS]);
    notify(api, 'master', run);
    expect(calls).toHaveLength(1);
  });

  it.each([
    ['some flow failed', { failed: 'gasto' }],
    ['it is not complete', { complete: false }],
  ])('is not closed by a green battery if %s', (_case, input) => {
    const { api, calls } = github(RUNS, { issues: [ownIssue()] });
    notify(api, 'master', { ...good, ...input });
    expect(calls).toEqual([]);
  });

  it('cannot mention anyone through the title of a pull request', () => {
    const body = bodyOf({ commits: ['fix: ` @someone ` (#1)'] });
    expect(body).toContain("- #1 `fix: ' @someone ' (#1)`");
  });

  it('says that it could not finish, also if some flow had failed', () => {
    expect(bodyOf()).not.toContain('no ha podido terminar');
    const body = bodyOf({}, { ...run, complete: false });
    expect(body).toContain('no ha podido terminar');
    expect(body).toContain('`gasto`, `detalle`');
  });

  it.each([
    ['the history', 'actions/'],
    ['the changes', 'compare/'],
  ])('opens even if %s cannot be read', (_case, broken) => {
    const log = jest.spyOn(console, 'error').mockImplementation(() => {});
    expect(bodyOf({ broken })).toContain('No se ha podido leer');
    log.mockRestore();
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

describe('the result of the flows', () => {
  const flows = ['detalle', 'gasto'];
  const ok = '  OK     detalle (12 s)\n';
  const all = `e2e: abriendo la app…\n${ok}  OK     gasto (9 s)\n`;
  const failed = `${ok}  FALLA  gasto (9 s)\n           Element not found\n`;

  it.each([
    ['all pass', 0, all, true, []],
    ['some fail', 1, failed, true, ['gasto']],
    [
      'it stops after a failure',
      1,
      '  FALLA  detalle (9 s)\n',
      false,
      ['detalle'],
    ],
    ['it is cut after the last failure', 143, failed, false, ['gasto']],
    ['it passes with a flow missing', 0, ok, false, []],
    ['it says it passed with a failure', 0, failed, false, ['gasto']],
    ['it fails with no failure', 1, all, false, []],
    ['the setup fails', 2, '', false, []],
  ])('when %s', (_case, code, output, complete, names) => {
    expect(readResult(String(code), output, flows)).toMatchObject({
      complete,
      failed: names,
    });
  });

  it('is not complete if there are no flows', () => {
    expect(readResult('0', '', []).complete).toBe(false);
  });
});

// The real script, in a temporary repository, with a `gh` that answers from a
// file and notes what it is asked to change.
describe('the command', () => {
  const SCRIPT = path.resolve('scripts/nightly.js');
  const FAKE_GH = `#!/usr/bin/env node
const fs = require('fs');
const [, address, ...rest] = process.argv.slice(2);
const url = address.replace('repos/me/app/', '');
if (rest.length)
  fs.appendFileSync(process.env.LAB + '/calls', JSON.stringify({
    url, method: rest[1], body: JSON.parse(fs.readFileSync(0, 'utf8')),
  }) + '\\n');
const route = JSON.parse(fs.readFileSync(process.env.LAB + '/routes', 'utf8'))
  .find(([start]) => url.startsWith(start));
if (!route) process.exit(1);
console.log(JSON.stringify(route[1]));
`;
  let lab;
  let dir;
  let env;
  let tested;

  const inLab = (name) => path.join(lab, name);
  const answer = (runs, options) =>
    fs.writeFileSync(inLab('routes'), JSON.stringify(routes(runs, options)));
  const read = (name) =>
    fs.existsSync(inLab(name)) ? fs.readFileSync(inLab(name), 'utf8') : '';
  const calls = () => read('calls').split('\n').filter(Boolean).map(JSON.parse);
  const run = (args, extra = {}) => {
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [SCRIPT, ...args],
      { cwd: dir, env: { ...env, ...extra }, encoding: 'utf8' },
    );
    return { status, text: stdout, error: stderr };
  };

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
      { cwd: dir, env, encoding: 'utf8' },
    ).trim();
  const commit = () => {
    git('add', '-A');
    git('commit', '-q', '--no-verify', '-m', 'x');
    return git('rev-parse', 'HEAD');
  };

  beforeEach(() => {
    lab = fs.mkdtempSync(path.join(os.tmpdir(), 'nightly-'));
    dir = inLab('repo');
    fs.mkdirSync(inLab('bin'));
    fs.mkdirSync(dir);
    fs.writeFileSync(inLab('bin/gh'), FAKE_GH, { mode: 0o755 });
    // Neither the GIT_* of a push that runs these tests, which would point to
    // this repository, nor what GitHub Actions gives to the CI.
    env = {
      ...Object.fromEntries(
        Object.entries(process.env).filter(
          ([name]) => !/^(GIT_|GITHUB_|NIGHTLY_)/.test(name),
        ),
      ),
      GIT_CONFIG_GLOBAL: '/dev/null',
      GIT_CONFIG_NOSYSTEM: '1',
      GITHUB_REPOSITORY: 'me/app',
      LAB: lab,
      PATH: `${inLab('bin')}:${process.env.PATH}`,
    };
  });
  afterEach(() => fs.rmSync(lab, { recursive: true }));

  describe('on the code to publish', () => {
    beforeEach(() => {
      git('init', '-q');
      packages('1.0.0');
      write('app/a.js', 'a');
      write('x/package.json', json({ version: '1.0.0' }));
      write('docs/CHANGELOG.md', 'a');
      tested = commit();
    });

    it.each([
      ['nothing changes', () => write('docs/CHANGELOG.md', 'a')],
      ['only documents change', () => write('CLAUDE.md', 'b')],
      [
        'a file of docs that is not .md changes',
        () => write('docs/a.png', 'b'),
      ],
      [
        'only the version and documents change',
        () => {
          packages('1.1.0');
          write('docs/CHANGELOG.md', 'b');
        },
      ],
    ])('same-code accepts it when %s', (_case, change) => {
      change();
      git('commit', '-q', '--allow-empty', '-m', 'empty');
      git('add', '-A');
      git('commit', '-q', '--allow-empty', '-m', 'x');
      expect(run(['same-code', tested]).status).toBe(0);
    });

    it.each([
      ['the app', 'app/a.js', () => write('app/a.js', 'b')],
      ['a new file', 'app/b.js', () => write('app/b.js', 'b')],
      [
        'a folder of the app called docs',
        'app/docs/a.js',
        () => write('app/docs/a.js', 'b'),
      ],
      [
        'a folder that starts like docs',
        'docs2/a.js',
        () => write('docs2/a.js', 'b'),
      ],
      [
        'code with .md in its name',
        'app/a.md.js',
        () => write('app/a.md.js', 'b'),
      ],
      [
        'a deleted file',
        'app/a.js',
        () => fs.rmSync(path.join(dir, 'app/a.js')),
      ],
      [
        'a file moved to docs',
        'app/a.js',
        () =>
          fs.renameSync(path.join(dir, 'app/a.js'), path.join(dir, 'docs/a')),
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
    ])('same-code rejects a change in %s', (_case, file, change) => {
      change();
      commit();
      const { status, text } = run(['same-code', tested]);
      expect(status).toBe(1);
      expect(text).toContain(file);
    });

    it('same-code needs a commit', () => {
      expect(run(['same-code']).status).toBe(2);
    });

    describe('release', () => {
      const release = (...results) => {
        answer(results.map((attempts, i) => [9 - i, tested, attempts]));
        return run(['release']).status;
      };

      it('accepts a good run if only the version changed', () => {
        packages('1.1.0');
        commit();
        expect(release(['good'])).toBe(0);
      });

      it('rejects it if the code changed after it', () => {
        write('app/a.js', 'b');
        commit();
        expect(release(['good'])).toBe(1);
      });

      it.each(['bad', 'broken', 'cancelled', 'undecided'])(
        'rejects one that is %s, even with an earlier good one',
        (result) => expect(release([result], ['good'])).toBe(1),
      );

      it('rejects it without any', () => {
        expect(release(['skipped'])).toBe(1);
      });
    });
  });

  describe('status', () => {
    it('gives the last good run, and 0', () => {
      answer([[1, 'aaaaaaa1', ['good']]]);
      const { status, text } = run(['status']);
      expect(status).toBe(0);
      expect(text).toContain('aaaaaaa, attempt 1, https://run/1');
    });

    it('gives 1 in red', () => {
      answer([[1, 'aaaaaaa1', ['bad']]]);
      const { status, text } = run(['status']);
      expect(status).toBe(1);
      expect(text).toContain('EN ROJO');
    });

    it('fails if GitHub does not answer', () => {
      fs.writeFileSync(inLab('routes'), '[]');
      expect(run(['status']).status).toBe(1);
    });
  });

  describe('decide', () => {
    const decide = (extra) => {
      const files = {
        GITHUB_OUTPUT: inLab('output'),
        GITHUB_STEP_SUMMARY: inLab('summary'),
      };
      const { status } = run(['decide'], {
        GITHUB_EVENT_NAME: 'schedule',
        GITHUB_RUN_ATTEMPT: '1',
        GITHUB_SHA: 'bbbbbbb',
        ...files,
        ...extra,
      });
      expect(status).toBe(0);
      return read('output');
    };

    it('runs on a new commit', () => {
      answer([[1, 'aaaaaaa', ['good']]]);
      expect(decide()).toBe('run=true\n');
    });

    it('does not run on the same one, and says it', () => {
      answer([[1, 'bbbbbbb', ['good']]]);
      expect(decide()).toBe('run=false\n');
      expect(read('summary')).toContain('SIN PASADA');
      expect(read('summary')).toContain('Última pasada buena: bbbbbbb');
    });

    it.each([
      ['the button', { GITHUB_EVENT_NAME: 'workflow_dispatch' }],
      ['a repeated run', { GITHUB_RUN_ATTEMPT: '2' }],
    ])('runs on the same one with %s', (_case, extra) => {
      answer([[1, 'bbbbbbb', ['good']]]);
      expect(decide(extra)).toBe('run=true\n');
    });

    it('looks at the branch that it is told', () => {
      answer([[1, 'bbbbbbb', ['good']]], { branch: 'feature/x' });
      expect(decide()).toBe('run=true\n');
      fs.rmSync(inLab('output'));
      expect(decide({ NIGHTLY_BRANCH: 'feature/x' })).toBe('run=false\n');
    });
  });

  describe('result', () => {
    const result = (code, output) => {
      write('.maestro/gasto.yaml', '');
      write('.maestro/comun/abrir.yaml', '');
      write('flows.txt', output);
      const { status } = run(['result', code, 'flows.txt'], {
        GITHUB_OUTPUT: inLab('output'),
      });
      return [status, read('output')];
    };

    it.each([
      ['0', '  OK     gasto (9 s)\n', 0, 'failed=\ncomplete=true\n'],
      ['1', '  FALLA  gasto (9 s)\n', 0, 'failed=gasto\ncomplete=true\n'],
      ['143', '  FALLA  gasto (9 s)\n', 1, 'failed=gasto\ncomplete=false\n'],
      ['2', '', 1, 'failed=\ncomplete=false\n'],
    ])('of the code %s with "%s"', (code, output, status, written) => {
      expect(result(code, output)).toEqual([status, written]);
    });
  });

  describe('notify', () => {
    const own = {
      number: 7,
      user: { login: BOT },
      body: '<!-- nightly-android-battery -->',
    };
    const notifyFrom = (extra) =>
      run(['notify'], {
        GITHUB_REF: 'refs/heads/master',
        GITHUB_RUN_NUMBER: '5',
        GITHUB_RUN_ID: '555',
        GITHUB_SERVER_URL: 'https://github.com',
        GITHUB_SHA: 'eeeeeee',
        DECIDE: 'success',
        RUN: 'true',
        BATTERY: 'failure',
        FAILED: 'gasto',
        COMPLETE: 'true',
        ARTIFACT: 'https://artifact',
        ...extra,
      }).status;
    const GOOD = { BATTERY: 'success', FAILED: '' };

    it('opens the notice with the data of the run', () => {
      answer([[5, 'eeeeeee', ['bad']]]);
      expect(notifyFrom()).toBe(0);
      expect(calls()).toHaveLength(1);
      const { url, method, body } = calls()[0];
      expect([url, method]).toEqual(['issues', 'POST']);
      expect(body.body).toContain('Commit: eeeeeee');
      expect(body.body).toContain('**Flujos que fallan:** `gasto`');
      expect(body.body).not.toContain('no ha podido terminar');
      expect(body.body).toContain('(https://artifact)');
      expect(body.body).toContain(
        '(https://github.com/me/app/actions/runs/555)',
      );
    });

    it('says that it could not finish', () => {
      answer([[5, 'eeeeeee', ['broken']]]);
      notifyFrom({ FAILED: '', COMPLETE: '' });
      expect(calls()[0].body.body).toContain('no ha podido terminar');
    });

    it.each([
      ['fails', { DECIDE: 'failure', RUN: '', BATTERY: 'skipped' }, 1],
      ['says no', { RUN: 'false', BATTERY: 'skipped' }, 0],
    ])('when decide %s', (_case, extra, opened) => {
      answer([[5, 'eeeeeee', ['skipped']]]);
      notifyFrom(extra);
      expect(calls()).toHaveLength(opened);
    });

    it('closes it after a good run', () => {
      answer([[5, 'eeeeeee', ['good']]], { issues: [own] });
      notifyFrom(GOOD);
      expect(calls().at(-1)).toEqual({
        url: 'issues/7',
        method: 'PATCH',
        body: { state: 'closed' },
      });
    });

    it.each([
      ['open', {}, []],
      ['close', GOOD, [own]],
    ])('does not %s it from another branch', (_case, extra, issues) => {
      answer([[4, 'ddddddd', ['good']]], { issues });
      expect(notifyFrom({ ...extra, GITHUB_REF: 'refs/heads/feature/x' })).toBe(
        0,
      );
      expect(calls()).toEqual([]);
    });

    it.each([
      ['open', {}, []],
      ['close', GOOD, [own]],
    ])('does not %s it by repeating an old run', (_case, extra, issues) => {
      answer([[6, 'fffffff', ['bad']]], { issues });
      notifyFrom(extra);
      expect(calls()).toEqual([]);
    });
  });

  it('explains itself with an unknown name', () => {
    const { status, error } = run(['other']);
    expect(status).toBe(2);
    expect(error).toContain('uso:');
  });
});

// Without this step, a battery with failures would be a green job.
it('fails the battery of the workflow if some flow failed', () => {
  const workflow = fs.readFileSync(
    path.resolve('.github/workflows/nightly.yml'),
    'utf8',
  );
  const battery = workflow.match(/^ {2}battery:\n(?:(?: {4}.*)?\n)+/m)[0];
  const steps = battery.split(/^ {6}- /m);
  const find = (name) => steps.findIndex((s) => s.includes(`name: ${name}\n`));
  const runs = find(COMPLETE_STEP);
  const checks = find(CHECK_STEP);
  expect(runs).toBeGreaterThan(0);
  expect(steps[runs]).toMatch(/^id: flows$/m);
  expect(checks).toBeGreaterThan(runs);
  expect(steps[checks]).toMatch(
    /^ {8}if: steps\.flows\.outputs\.failed != ''$/m,
  );
  expect(steps[checks]).toMatch(/^ {10}exit 1$/m);
  expect(battery).not.toContain('continue-on-error');
});

// The script finds the jobs and the steps by their names.
it('uses the names of the workflow', () => {
  const workflow = fs.readFileSync(
    path.resolve('.github/workflows/nightly.yml'),
    'utf8',
  );
  [DECIDE_JOB, BATTERY_JOB].forEach((job) =>
    expect(workflow).toMatch(new RegExp(`^  ${job}:$`, 'm')),
  );
  [RUN_STEP, COMPLETE_STEP].forEach((step) =>
    expect(workflow).toContain(` name: ${step}\n`),
  );
});

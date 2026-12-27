#!/usr/bin/env node
// The nightly run of all the Android flows (.github/workflows/nightly.yml).
// Its history is the one that GitHub Actions keeps, so nothing is stored apart.
//
//   npm run e2e:status                       last good run, and whether it is red
//   node scripts/nightly.js release          does it count to publish HEAD?
//   node scripts/nightly.js same-code <c>    is HEAD the code tested in <c>?
//
// The workflow uses `decide`, `result` and `notify`. Only `same-code` and
// `result` work without `gh`.
const { execFileSync } = require('child_process');
const fs = require('fs');

// These must match the workflow file.
const WORKFLOW = 'nightly.yml';
const DECIDE_JOB = 'decide';
const RUN_STEP = 'There are flows to run';
const BATTERY_JOB = 'battery';
const COMPLETE_STEP = 'Run all the flows';
// It only runs, and fails the job, if some flow has failed.
const CHECK_STEP = 'Check that they passed';

const BOT = 'github-actions[bot]';
const MARK = '<!-- nightly-android-battery -->';
const TITLE = 'La pasada nocturna de Android ha fallado';

const gh = (path, body, method = 'POST') =>
  JSON.parse(
    execFileSync(
      'gh',
      [
        'api',
        `repos/${process.env.GITHUB_REPOSITORY || '{owner}/{repo}'}/${path}`,
        ...(body ? ['-X', method, '--input', '-'] : []),
      ],
      {
        input: body ? JSON.stringify(body) : '',
        encoding: 'utf8',
        maxBuffer: 1 << 26,
      },
    ),
  );

// --- History ---------------------------------------------------------------

const stepEnded = (job, step, as) =>
  (job.steps ?? []).some(
    ({ name, conclusion }) => name === step && conclusion === as,
  );

// What each attempt of a run says about the commit it tested. A run can be
// green with the battery skipped, so only the jobs count, never the run.
const readBatteries = (run, jobs) => {
  const about = {
    number: run.run_number,
    sha: run.head_sha,
    url: run.html_url,
  };
  const broken = (date) => ({
    ...about,
    date,
    finished: true,
    complete: false,
    good: false,
  });
  // Without jobs, one that waits or was cancelled in the queue tested nothing
  // and replaces no other. Any other is a workflow file that GitHub cannot read.
  if (!jobs.length)
    return run.status === 'completed' && run.conclusion !== 'cancelled'
      ? [broken(run.updated_at)]
      : [];

  const attempts = [...new Set(jobs.map((job) => job.run_attempt))];
  return attempts
    .sort((a, b) => b - a)
    .flatMap((attempt) => {
      const find = (name) =>
        jobs.find((job) => job.run_attempt === attempt && job.name === name);
      const battery = find(BATTERY_JOB);
      if (battery && battery.conclusion !== 'skipped') {
        const complete = stepEnded(battery, COMPLETE_STEP, 'success');
        return [
          {
            ...about,
            date: battery.completed_at,
            finished: battery.status === 'completed',
            // All the flows ran to the end, whatever their result.
            complete,
            // Without the step that looks at the failures, none is good.
            good:
              complete &&
              battery.conclusion === 'success' &&
              stepEnded(battery, CHECK_STEP, 'skipped'),
          },
        ];
      }
      // Skipped: there was nothing to test, or it had to run and could not.
      const decide = find(DECIDE_JOB);
      // This also leaves out the run that is deciding now.
      if (decide?.status !== 'completed') return [];
      const hadToRun =
        decide.conclusion !== 'success' ||
        (battery && stepEnded(decide, RUN_STEP, 'success'));
      return hadToRun ? [broken(decide.completed_at)] : [];
    });
};

// The batteries of the branch from the newest to the oldest, until a good one.
// Repeating an old run keeps its number and its commit, so it stays in its
// place: that is why the order is never the date. Nor does it erase what the
// earlier attempts proved. Only the last 100 runs are read: with no good one
// among them, a single good run is enough to put it right.
const readHistory = (api, branch) => {
  const { workflow_runs: runs } = api(
    `actions/workflows/${WORKFLOW}/runs?branch=${encodeURIComponent(branch)}&per_page=100`,
  );
  const batteries = [];
  const ofBranch = runs
    .filter((run) => run.head_branch === branch)
    .sort((a, b) => b.run_number - a.run_number);
  for (const run of ofBranch) {
    const { jobs } = api(`actions/runs/${run.id}/jobs?filter=all&per_page=100`);
    batteries.push(...readBatteries(run, jobs));
    if (batteries.some(({ good }) => good)) break;
  }
  const finished = batteries.filter((battery) => battery.finished);
  return {
    batteries,
    last: finished[0],
    lastGood: finished.find((battery) => battery.good),
  };
};

// --- decide ----------------------------------------------------------------

// Each night, only if the branch has changed since the last run. One that could
// not finish is tried again. A person who asks for it gets it.
const shouldRun = ({ event, attempt, sha }, { last }) =>
  event !== 'schedule' ||
  Number(attempt) > 1 ||
  !last?.complete ||
  last.sha !== sha;

// --- result ----------------------------------------------------------------

// What the output of scripts/e2e.sh and its exit code say. It is complete only
// if every flow has a result, and the code agrees with them.
const readResult = (code, output, flows) => {
  const results = new Map(
    [...output.matchAll(/^ {2}(OK|FALLA) +(\S+) \(/gm)].map(
      ([, result, flow]) => [flow, result],
    ),
  );
  const failed = [...results.keys()].filter(
    (flow) => results.get(flow) === 'FALLA',
  );
  const missing = flows.filter((flow) => !results.has(flow));
  return {
    failed,
    missing,
    complete:
      flows.length > 0 &&
      !missing.length &&
      Number(code) === (failed.length ? 1 : 0),
  };
};

const listFlows = () =>
  fs
    .readdirSync('.maestro')
    .filter((file) => file.endsWith('.yaml'))
    .map((file) => file.replace(/\.yaml$/, ''));

// --- notify ----------------------------------------------------------------

const readOutcome = ({ decide, run, battery, complete, failed }) => {
  if (decide !== 'success') return 'bad';
  if (run !== 'true') return 'skipped';
  return battery === 'success' && complete && !failed ? 'good' : 'bad';
};

// Titles come from pull requests: as code they cannot mention anyone, and
// without line breaks or backticks they cannot leave it.
const asCode = (text) => `\`${text.replace(/[`\r\n]/g, "'")}\``;

const listChanges = (api, from, to) => {
  const { commits, total_commits: total } = api(`compare/${from}...${to}`);
  const lines = commits.map(({ sha, commit }) => {
    const title = commit.message.split('\n')[0];
    const [, number] =
      title.match(/\(#(\d+)\)$/) ??
      title.match(/^Merge pull request #(\d+)/) ??
      [];
    return `- ${number ? `#${number}` : sha.slice(0, 7)} ${asCode(title)}`;
  });
  if (total > commits.length)
    lines.push(`- Y ${total - commits.length} commits más.`);
  return lines.join('\n') || 'Ninguno: es el mismo commit.';
};

const describeChanges = (api, lastGood, sha) => {
  if (!lastGood) return 'No hay ninguna pasada buena anterior.';
  const good = `${lastGood.sha.slice(0, 7)}, ${lastGood.date}`;
  return `Desde la última buena ([${good}](${lastGood.url})):\n\n${listChanges(api, lastGood.sha, sha)}`;
};

// The notice matters more than its details: without them it is opened anyway.
const orElse = (read, instead) => {
  try {
    return read();
  } catch (error) {
    console.error(error.message);
    return instead;
  }
};

const failureBody = (changes, { sha, failed, complete, artifact, runUrl }) =>
  [
    MARK,
    `Commit: ${sha}`,
    failed &&
      `**Flujos que fallan:** ${failed.trim().split(/\s+/).map(asCode).join(', ')}`,
    !complete &&
      '**La pasada no ha podido terminar:** la causa está en la ejecución.',
    `- [Ejecución](${runUrl})`,
    artifact
      ? `- [Capturas y registros](${artifact}): caducan a los 90 días y hay que iniciar sesión.`
      : '- No hay capturas.',
    '## Qué ha entrado',
    changes,
    'Mientras siga en rojo no se fusionan más PR que toquen algo común, salvo el que lo arregla. No se abre otro aviso hasta que una pasada salga bien, y entonces este se cierra solo.',
  ]
    .filter(Boolean)
    .join('\n\n');

// Anyone can open an issue with the same title or text in a public repository.
const findOwnIssues = (api) =>
  api(
    `issues?state=open&creator=${encodeURIComponent(BOT)}&per_page=100`,
  ).filter(
    ({ user, body, pull_request: isPull }) =>
      user?.login === BOT && !isPull && body?.includes(MARK),
  );

const notify = (api, branch, input) => {
  const outcome = readOutcome(input);
  if (outcome === 'skipped') return 'sin pasada: nada que avisar';

  const read = () => readHistory(api, branch);
  const history = outcome === 'bad' ? orElse(read, null) : read();
  // An old run that somebody repeats says nothing about the branch today.
  if (history?.batteries[0]?.number > input.number)
    return 'hay una pasada más nueva: no se avisa de esta';

  const open = findOwnIssues(api);
  if (outcome === 'bad') {
    if (open.length) return `ya hay un aviso abierto: #${open[0].number}`;
    const changes = orElse(
      () => describeChanges(api, history.lastGood, input.sha),
      'No se ha podido leer desde la última pasada buena.',
    );
    const { number } = api('issues', {
      title: TITLE,
      body: failureBody(changes, input),
    });
    return `aviso abierto: #${number}`;
  }
  for (const { number } of open) {
    api(`issues/${number}/comments`, {
      body: `La pasada ya sale bien: ${input.runUrl} sobre ${input.sha}.`,
    });
    api(`issues/${number}`, { state: 'closed' }, 'PATCH');
  }
  return open.length ? 'avisos cerrados' : 'pasada buena';
};

// --- status ----------------------------------------------------------------

const describe = ({ sha, date, url }) => `${sha.slice(0, 7)}, ${date}, ${url}`;

const describeStatus = ({ batteries, last, lastGood }) => {
  const lines = [
    `Última pasada buena: ${lastGood ? describe(lastGood) : 'ninguna'}`,
  ];
  if (last && !last.good)
    lines.push(
      `EN ROJO: la última ${last.complete ? 'ha fallado' : 'no pudo terminar'} (${describe(last)})`,
    );
  if (batteries[0] && !batteries[0].finished)
    lines.push(`Hay una en marcha: ${batteries[0].url}`);
  return { ok: Boolean(last?.good), text: lines.join('\n') };
};

// --- release ---------------------------------------------------------------

const git = (...args) =>
  execFileSync('git', args, { encoding: 'utf8', maxBuffer: 1 << 26 });

const isDocument = (path) => path.startsWith('docs/') || path.endsWith('.md');

// The same text once the version is the same. npm writes both files in this
// format, so any other difference shows, even one of spaces.
const onlyVersionChanges = (path, before, after) => {
  if (!['package.json', 'package-lock.json'].includes(path)) return false;
  const old = JSON.parse(before);
  const { version } = JSON.parse(after);
  old.version = version;
  if (old.packages?.['']) old.packages[''].version = version;
  return `${JSON.stringify(old, null, 2)}\n` === after;
};

// The files that changed since a commit and force to run the flows again.
const changedCode = (commit) =>
  git('diff', '--name-status', '--no-renames', '-z', commit, 'HEAD')
    .split('\0')
    .slice(0, -1)
    .reduce((files, value, i, all) => {
      if (i % 2) files.push({ status: all[i - 1], path: value });
      return files;
    }, [])
    .filter(({ status, path }) => {
      if (isDocument(path)) return false;
      if (status !== 'M') return true;
      return !onlyVersionChanges(
        path,
        git('show', `${commit}:${path}`),
        git('show', `HEAD:${path}`),
      );
    })
    .map(({ path }) => path);

const checkSameCode = (commit) => {
  const files = changedCode(commit);
  return files.length
    ? {
        ok: false,
        text: `Ha cambiado el código desde ${commit}: hay que pasar todos los flujos.\n${files.map((file) => `  ${file}`).join('\n')}`,
      }
    : { ok: true, text: `Es el mismo código que ${commit}.` };
};

const checkRelease = (history) => {
  const status = describeStatus(history);
  if (!status.ok)
    return {
      ok: false,
      text: `${status.text}\nLa última pasada no es buena: hay que pasar todos los flujos.`,
    };
  const { ok, text } = checkSameCode(history.last.sha);
  return { ok, text: `${status.text}\n${text}` };
};

// --- Commands --------------------------------------------------------------

const append = (file, text) => file && fs.appendFileSync(file, `${text}\n`);

const main = ([command, ...args], env) => {
  const branch = env.NIGHTLY_BRANCH || 'master';
  const print = ({ ok, text }) => {
    console.log(text);
    process.exitCode = ok ? 0 : 1;
  };
  switch (command) {
    case 'decide': {
      const history = readHistory(gh, branch);
      const run = shouldRun(
        {
          event: env.GITHUB_EVENT_NAME,
          attempt: env.GITHUB_RUN_ATTEMPT,
          sha: env.GITHUB_SHA,
        },
        history,
      );
      const text = `${run ? 'Se pasan todos los flujos.' : 'SIN PASADA esta noche: la rama no ha cambiado desde la última completa.'}\n\n${describeStatus(history).text}`;
      console.log(text);
      append(env.GITHUB_STEP_SUMMARY, text);
      append(env.GITHUB_OUTPUT, `run=${run}`);
      return;
    }
    // result <exit code of e2e.sh> <file with its output>
    case 'result': {
      const [code, file] = args;
      const { failed, missing, complete } = readResult(
        code,
        fs.readFileSync(file, 'utf8'),
        listFlows(),
      );
      append(
        env.GITHUB_OUTPUT,
        `failed=${failed.join(' ')}\ncomplete=${complete}`,
      );
      // The step is green if they all ran: another one looks at the failures.
      return print({
        ok: complete,
        text: complete
          ? `Pasada completa, con ${failed.length} fallos.`
          : `La pasada no ha terminado bien: código ${code}, sin resultado: ${missing.join(', ') || 'ninguno'}.`,
      });
    }
    case 'notify':
      // The button also works on other branches: those say nothing of this one.
      if (env.GITHUB_REF !== `refs/heads/${branch}`) {
        console.log('otra rama: no se avisa');
        return;
      }
      console.log(
        notify(gh, branch, {
          decide: env.DECIDE,
          run: env.RUN,
          battery: env.BATTERY,
          failed: env.FAILED,
          complete: env.COMPLETE === 'true',
          artifact: env.ARTIFACT,
          number: Number(env.GITHUB_RUN_NUMBER),
          sha: env.GITHUB_SHA,
          runUrl: `${env.GITHUB_SERVER_URL}/${env.GITHUB_REPOSITORY}/actions/runs/${env.GITHUB_RUN_ID}`,
        }),
      );
      return;
    case 'status':
      return print(describeStatus(readHistory(gh, branch)));
    case 'release':
      return print(checkRelease(readHistory(gh, branch)));
    case 'same-code':
      if (args[0]) return print(checkSameCode(args[0]));
    // falls through
    default:
      console.error(
        'uso: nightly.js status | release | same-code <commit> | decide | result <código> <salida> | notify',
      );
      process.exitCode = 2;
  }
};

if (require.main === module) main(process.argv.slice(2), process.env);

module.exports = {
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
};

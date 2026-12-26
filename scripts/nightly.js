#!/usr/bin/env node
// The nightly run of all the Android flows (.github/workflows/nightly.yml).
// Its history is the one that GitHub Actions keeps, so nothing is stored apart.
//
//   npm run e2e:status                       last good run, and whether it is red
//   node scripts/nightly.js release          does it count to publish HEAD?
//   node scripts/nightly.js same-code <c>    is HEAD the code tested in <c>?
//
// The workflow uses `decide` and `notify`. Every command needs `gh`, except
// same-code.
const { execFileSync } = require('child_process');
const fs = require('fs');

// These three must match the workflow file.
const WORKFLOW = 'nightly.yml';
const BATTERY_JOB = 'battery';
const COMPLETE_STEP = 'Run all the flows';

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

// What each attempt of a run says about the commit it tested. A run can be
// green with the battery skipped, so only that job counts, never the run.
const readBatteries = (run, jobs) =>
  jobs
    .filter(
      ({ name, conclusion }) =>
        name === BATTERY_JOB && conclusion !== 'skipped',
    )
    .sort((a, b) => b.run_attempt - a.run_attempt)
    .map((job) => {
      const complete = (job.steps ?? []).some(
        ({ name, conclusion }) =>
          name === COMPLETE_STEP && conclusion === 'success',
      );
      return {
        number: run.run_number,
        sha: run.head_sha,
        url: run.html_url,
        date: job.completed_at,
        finished: job.status === 'completed',
        // All the flows ran to the end, whatever their result.
        complete,
        good: complete && job.conclusion === 'success',
      };
    });

// The batteries of the branch from the newest to the oldest, until a good one.
// Repeating an old run keeps its number and its commit, so it stays in its
// place: that is why the order is never the date. Nor does it erase what the
// earlier attempts proved.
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
    lastComplete: finished.find((battery) => battery.complete),
    lastGood: finished.find((battery) => battery.good),
  };
};

// --- decide ----------------------------------------------------------------

// Each night, only if the branch has changed since the last complete run. One
// that could not finish is tried again. A person who asks for it gets it.
const shouldRun = ({ event, attempt, sha }, { lastComplete }) =>
  event !== 'schedule' ||
  Number(attempt) > 1 ||
  !lastComplete ||
  lastComplete.sha !== sha;

// --- notify ----------------------------------------------------------------

const readOutcome = ({ decide, run, battery }) => {
  if (decide !== 'success') return 'bad';
  if (run !== 'true') return 'skipped';
  return battery === 'success' ? 'good' : 'bad';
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

const failureBody = (api, lastGood, { sha, failed, artifact, runUrl }) =>
  [
    MARK,
    `Commit: ${sha}`,
    failed
      ? `**Flujos que fallan:** ${failed.trim().split(/\s+/).map(asCode).join(', ')}`
      : '**La pasada no ha podido terminar:** la causa está en la ejecución.',
    `- [Ejecución](${runUrl})`,
    artifact
      ? `- [Capturas y registros](${artifact}): caducan a los 90 días y hay que iniciar sesión.`
      : '- No hay capturas.',
    '## Qué ha entrado',
    describeChanges(api, lastGood, sha),
    'Mientras siga en rojo no se fusionan más PR que toquen algo común, salvo el que lo arregla. No se abre otro aviso hasta que una pasada salga bien, y entonces este se cierra solo.',
  ].join('\n\n');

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

  const { batteries, lastGood } = readHistory(api, branch);
  // An old run that somebody repeats says nothing about the branch today.
  if (batteries[0]?.number > input.number)
    return 'hay una pasada más nueva: no se avisa de esta';

  const open = findOwnIssues(api);
  if (outcome === 'bad') {
    if (open.length) return `ya hay un aviso abierto: #${open[0].number}`;
    const { number } = api('issues', {
      title: TITLE,
      body: failureBody(api, lastGood, input),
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

const main = ([command, commit], env) => {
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
      if (commit) return print(checkSameCode(commit));
    // falls through
    default:
      console.error(
        'uso: nightly.js status | release | same-code <commit> | decide | notify',
      );
      process.exitCode = 2;
  }
};

if (require.main === module) main(process.argv.slice(2), process.env);

module.exports = {
  BATTERY_JOB,
  COMPLETE_STEP,
  checkRelease,
  checkSameCode,
  describeStatus,
  notify,
  readHistory,
  shouldRun,
};

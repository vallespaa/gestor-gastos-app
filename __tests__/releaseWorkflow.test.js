import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

// What publishing a version must never do. The steps are the real ones of the
// workflows, run with a false GitHub, EAS and apksigner.

const read = (name) => fs.readFileSync(path.resolve('.github', name), 'utf8');
const RELEASE = read('workflows/release.yml');
const FLOWS = read('workflows/apk-flows.yml');
const TEST_APK = read('workflows/test-apk.yml');
const NIGHTLY = read('workflows/nightly.yml');
const ACTION = read('actions/android-emulator/action.yml');

const withoutComments = (text) => text.replace(/^ *#.*$/gm, '');
const getJob = (workflow, name) =>
  workflow.match(new RegExp(`^ {2}${name}:\n(?:(?: {4}.*)?\n)+`, 'm'))[0];
const getSteps = (job) => job.split(/^ {6}- /m).slice(1);
const getStep = (job, name) => {
  const step = getSteps(job).find((text) => text.includes(`name: ${name}\n`));
  if (!step) throw new Error(`no step ${name}`);
  return step;
};
const getScript = (step) =>
  step.match(/^ {8}run: \|\n((?:(?: {10}.*)?\n)+)/m)[1].replace(/^ {10}/gm, '');
const release = getJob(RELEASE, 'release');
const indexOf = (name) =>
  getSteps(release).findIndex((text) => text.includes(`name: ${name}\n`));

let dir;
let env;
const inLab = (name) => path.join(dir, name);
const write = (name, text = '') => {
  fs.mkdirSync(path.dirname(inLab(name)), { recursive: true });
  fs.writeFileSync(inLab(name), text, { mode: 0o755 });
};
const readLab = (name) =>
  fs.existsSync(inLab(name)) ? fs.readFileSync(inLab(name), 'utf8') : '';
// From a file, as GitHub does: with -c, Bash could load the user's own settings
// and find the real commands before the false ones.
const runStep = (step) => {
  write('step.sh', getScript(step));
  return spawnSync('bash', ['--noprofile', '--norc', '-e', 'step.sh'], {
    cwd: dir,
    env,
    encoding: 'utf8',
  });
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'release-'));
  env = {
    PATH: `${inLab('bin')}:${process.env.PATH}`,
    LAB: dir,
    RUNNER_TEMP: dir,
    ANDROID_HOME: inLab('sdk'),
    GITHUB_ENV: inLab('env'),
    GITHUB_OUTPUT: inLab('output'),
    GITHUB_SERVER_URL: 'https://github.com',
    GITHUB_REPOSITORY: 'me/app',
    GITHUB_REF_NAME: 'v1.2.0',
    VERSION: '1.2.0',
    APK: 'gestor-gastos-1.2.0.apk',
  };
  // Answers `release list` with the file `releases`, and notes the rest.
  write(
    'bin/gh',
    `#!/bin/bash
echo "gh $*" >> "$LAB/calls"
if [ "$2" = list ]; then
  while [ "$1" != --jq ]; do shift; done
  jq -r "$2" "$LAB/releases"
fi
`,
  );
});
afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('the release', () => {
  it('is created as a draft with the APK, and nothing publishes it', () => {
    const uses = [...withoutComments(RELEASE + FLOWS).matchAll(/gh .*/g)]
      .map(([call]) => call)
      .filter((call) => !/^gh release (list|download) /.test(call));
    expect(uses).toHaveLength(1);
    expect(uses[0]).toMatch(
      /^gh release create "\$GITHUB_REF_NAME" "apk\/\$APK" --draft --verify-tag /,
    );
    expect(withoutComments(RELEASE + FLOWS)).not.toMatch(/draft=|curl.*api\./);
  });

  it('links to the attached file by its tag, and not to EAS', () => {
    write(
      'docs/CHANGELOG.md',
      '## [1.1.0] - 1\n\n- Old\n\n---\n\n## [1.2.0] - 2\n\n- New\n',
    );
    expect(
      runStep(getStep(release, 'Extract release notes from CHANGELOG')).status,
    ).toBe(0);
    const notes = readLab('notes.md');
    expect(notes).toContain(
      '(https://github.com/me/app/releases/download/v1.2.0/gestor-gastos-1.2.0.apk)',
    );
    expect(notes).toContain('- New');
    expect(notes).not.toMatch(/Old|expo\.dev/);
  });

  it('gives the file the name that the link has', () => {
    write('package.json', '{"version":"1.2.0"}');
    runStep(getStep(release, 'Check the tag matches package.json'));
    expect(readLab('env')).toContain('APK=gestor-gastos-1.2.0.apk\n');
  });

  it.each([
    ['is built if there is none', [], 'false', false],
    [
      'is not built again if an earlier attempt left it',
      [{ tagName: 'v1.2.0' }],
      'true',
      true,
    ],
  ])('%s', (_case, releases, exists, downloads) => {
    write('releases', JSON.stringify(releases));
    const step = getStep(
      release,
      'Take the APK of the release, if an earlier attempt built it',
    );
    expect(step).toMatch(/^id: earlier$/m);
    expect(runStep(step).status).toBe(0);
    expect(readLab('output')).toBe(`exists=${exists}\n`);
    expect(readLab('calls').includes('gh release download')).toBe(downloads);
  });

  it.each([
    'Build Android APK on EAS',
    'Create the draft release with the APK',
  ])('skips "%s" if the APK is there', (name) =>
    expect(getStep(release, name)).toMatch(
      /^ {8}if: steps\.earlier\.outputs\.exists != 'true'$/m,
    ),
  );
});

describe('the test key', () => {
  const CHECK = 'Check that it does not have the test key';
  const signWith = (name) =>
    write(
      'sdk/build-tools/35.0.0/apksigner',
      `#!/bin/sh\necho "Signer #1 certificate DN: CN=${name}, O=X"\n`,
    );
  beforeEach(() => write('apk/gestor-gastos-1.2.0.apk', 'x'));

  it('stops the release', () => {
    signWith('Android Debug');
    expect(runStep(getStep(release, CHECK)).status).toBe(1);
    expect(readLab('output')).toBe('');
  });

  it('is not the one of EAS', () => {
    signWith('Somebody');
    expect(runStep(getStep(release, CHECK)).status).toBe(0);
    expect(readLab('output')).toMatch(/^sha256=[0-9a-f]{64}\n$/);
  });

  it('is looked for always, before creating the draft', () => {
    expect(getStep(release, CHECK)).not.toMatch(
      /^ {8}(if|continue-on-error):/m,
    );
    expect(indexOf(CHECK)).toBeLessThan(
      indexOf('Create the draft release with the APK'),
    );
  });

  it.each([
    ['Android Debug', 0],
    ['Somebody', 1],
  ])('is the only one of the test APK: with %s it gives %i', (name, status) => {
    signWith(name);
    fs.rmSync(inLab('apk'), { recursive: true });
    write('android/app/build/outputs/apk/release/app-release.apk', 'x');
    env.GITHUB_SHA = 'abcdef0123';
    const step = getStep(
      getJob(TEST_APK, 'build'),
      'Check that it has the test key and name it',
    );
    expect(runStep(step).status).toBe(status);
    expect(fs.readdirSync(inLab('apk'))).toEqual([
      'gestor-gastos-PRUEBA-abcdef0.apk',
    ]);
  });

  it('never comes from the test workflow: only from EAS or the draft', () => {
    expect(withoutComments(RELEASE)).not.toMatch(
      /test-apk|apk-prueba|PRUEBA|download-artifact|gradlew|prebuild/,
    );
    expect(TEST_APK).toContain('gestor-gastos-PRUEBA-');
    expect(withoutComments(TEST_APK)).not.toMatch(/gh |secrets|eas /);
  });
});

describe('permissions', () => {
  it('only the job that creates the draft can write or has a secret', () => {
    expect(RELEASE.match(/: write/g)).toHaveLength(1);
    expect(RELEASE.match(/secrets/g)).toHaveLength(1);
    expect(release).toMatch(/contents: write/);
    expect(release).toMatch(/secrets\.EXPO_TOKEN/);
    [FLOWS, TEST_APK, ACTION].forEach((text) =>
      expect(withoutComments(text)).not.toMatch(/: write|secrets/),
    );
  });

  it('start from none, and the tests of the APK only read', () => {
    [RELEASE, FLOWS, TEST_APK].forEach((text) =>
      expect(text).toMatch(/^permissions: \{\}$/m),
    );
    expect(getJob(RELEASE, 'test')).toMatch(
      /^ {4}permissions:\n {6}contents: read\n {4}uses: \.\/\.github\/workflows\/apk-flows\.yml$/m,
    );
  });

  it('only a tag or a person start them, never a pull request', () => {
    const getTriggers = (text) =>
      withoutComments(text)
        .match(/^on:\n((?: .*\n|\n)+)/m)[1]
        .trim();
    expect(getTriggers(RELEASE)).toBe("push:\n    tags: ['v*']");
    expect(getTriggers(TEST_APK)).toBe('workflow_dispatch:');
    expect(getTriggers(FLOWS)).toMatch(/^workflow_call:/);
  });

  it('every action is pinned to a commit', () => {
    const uses = [RELEASE, FLOWS, TEST_APK, NIGHTLY, ACTION].flatMap((text) =>
      [...text.matchAll(/uses: (\S+)/g)].map(([, name]) => name),
    );
    expect(uses.length).toBeGreaterThan(10);
    uses.forEach((name) => expect(name).toMatch(/^\.\/|@[0-9a-f]{40}$/));
  });
});

describe('the tests of the APK', () => {
  const job = getJob(FLOWS, 'flows');
  const FILE = 'Check that it is the same file';
  const UPDATE = 'Update from the last published version';

  it('are on the file of the release, with the update', () => {
    expect(getJob(RELEASE, 'test')).toMatch(
      /sha256: \$\{\{ needs\.release\.outputs\.sha256 \}\}\n {6}update: true/,
    );
    write('apk/new/a.apk', 'x');
    env.SHA256 = '0'.repeat(64);
    expect(runStep(getStep(job, FILE)).status).not.toBe(0);
  });

  it.each(['Run all the flows', UPDATE])('are red if "%s" fails', (name) => {
    write('scripts/e2e.sh', '#!/bin/sh\necho "  FALLA  gasto (1 s)"\nexit 1\n');
    write('releases', '[{"tagName":"v1.1.0"}]');
    expect(getStep(job, name)).not.toContain('continue-on-error');
    expect(runStep(getStep(job, name)).status).toBe(1);
    expect(readLab('output.txt')).toContain('FALLA  gasto');
  });

  describe('of the update', () => {
    beforeEach(() => {
      write('scripts/e2e.sh', '#!/bin/sh\necho "e2e $*" >> "$LAB/calls"\n');
      env.TAG = 'v1.2.0';
    });

    it('start from the last published version that is not this one', () => {
      write(
        'releases',
        '[{"tagName":"v1.2.0"},{"tagName":"v1.1.0"},{"tagName":"v1.0.0"}]',
      );
      expect(runStep(getStep(job, UPDATE)).status).toBe(0);
      const calls = readLab('calls');
      expect(calls).toContain('list --exclude-drafts --exclude-pre-releases');
      expect(calls).toContain(
        'download v1.1.0 --pattern gestor-gastos-[0-9]*.apk',
      );
      expect(calls).toContain(
        'e2e --apk apk/new.apk --update-from apk/old.apk',
      );
    });

    it('fail without an earlier version', () => {
      write('releases', '[{"tagName":"v1.2.0"}]');
      expect(runStep(getStep(job, UPDATE)).status).toBe(1);
      expect(readLab('calls')).not.toContain('e2e');
    });
  });

  it('say what failed and where the screenshots are', () => {
    write(
      'output.txt',
      '  OK     filtro (1 s)\n  FALLA  gasto (2 s)\n           Assertion is false\n',
    );
    Object.assign(env, {
      ARTIFACT: 'https://artifact',
      GITHUB_STEP_SUMMARY: inLab('summary'),
    });
    const step = getStep(job, 'Say what failed');
    expect(step).toMatch(/^ {8}if: failure\(\)$/m);
    expect(runStep(step).stdout).toContain('Fallan: gasto');
    expect(readLab('summary')).toMatch(
      /FALLA {2}gasto[^]*Assertion[^]*\(https:\/\/artifact\)/,
    );
  });
});

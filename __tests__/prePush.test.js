import { execFileSync, spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';
import packageJson from '../package.json';

// Real pushes from a temporary repository to another one. npm and pgrep are
// replaced: the first notes that it ran, the second reads a list of processes.

const HOOK = require.resolve('../.githooks/pre-push');
const EMULATOR =
  '/home/me/Android/sdk/emulator/qemu/linux-x86_64/qemu-system-x86_64-headless -avd gestor';
const OTHER_MACHINE = '/usr/bin/qemu-system-x86_64 -name debian';

let dir;
let repo;
let env;

const file = (name) => path.join(dir, name);
const read = (name) =>
  fs.existsSync(file(name)) ? fs.readFileSync(file(name), 'utf8') : null;
const git = (...args) =>
  execFileSync('git', args, { cwd: repo, env, encoding: 'utf8' }).trim();
const commit = (message) => git('commit', '-q', '--allow-empty', '-m', message);
const push = (...args) => {
  const { status, stdout, stderr } = spawnSync(
    'git',
    ['push', 'origin', ...args],
    { cwd: repo, env, encoding: 'utf8' },
  );
  return { ok: status === 0, output: stdout + stderr };
};
const remoteRef = (ref) =>
  git('ls-remote', 'origin', ref).split('\t')[0] || null;
const checksRun = () => read('npm-calls');

const writeCommand = (name, script) =>
  fs.writeFileSync(file(`bin/${name}`), `#!/bin/sh\n${script}\n`, {
    mode: 0o755,
  });
const addHook = () => {
  fs.mkdirSync(path.join(repo, '.githooks'));
  fs.copyFileSync(HOOK, path.join(repo, '.githooks', 'pre-push'));
  git('add', '.');
  commit('hook');
};
const prepare = (cwd) =>
  spawnSync('sh', ['-c', packageJson.scripts.prepare], { cwd, env });

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'pre-push-'));
  repo = file('repo');
  // Without the GIT_* of a push that runs these tests: they would make every
  // command here act on the real repository.
  env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !name.startsWith('GIT_')),
  );
  Object.assign(env, {
    HOME: dir,
    XDG_CONFIG_HOME: dir,
    GIT_CONFIG_NOSYSTEM: '1',
    PATH: `${file('bin')}:${env.PATH}`,
    LAB: dir,
  });

  fs.mkdirSync(file('bin'));
  fs.writeFileSync(file('processes'), `${OTHER_MACHINE}\n`);
  writeCommand(
    'npm',
    'echo "$@" >> "$LAB/npm-calls"; env | grep ^GIT_ > "$LAB/npm-git-env"; echo "output of the check"; exit "${CHECK_EXIT:-0}"',
  );
  writeCommand('pgrep', '[ "$1" = -f ] && grep -E -- "$2" "$LAB/processes"');

  execFileSync('git', ['init', '-q', '--bare', file('remote')], { env });
  execFileSync('git', ['init', '-q', '-b', 'main', repo], { env });
  git('config', 'user.name', 'Test');
  git('config', 'user.email', 'test@example.com');
  git('remote', 'add', 'origin', file('remote'));
  commit('first');
  prepare(repo);
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('pre-push hook', () => {
  describe('pushes', () => {
    beforeEach(addHook);

    it('after running the check once', () => {
      const { ok, output } = push('main');
      expect(output).toContain('output of the check');
      expect(ok).toBe(true);
      expect(checksRun()).toBe('run check\n');
      expect(remoteRef('refs/heads/main')).toBe(git('rev-parse', 'HEAD'));
    });

    it('from another worktree', () => {
      git('worktree', 'add', '-q', file('other'), '-b', 'other');
      repo = file('other');
      expect(push('other').ok).toBe(true);
      expect(checksRun()).toBe('run check\n');
    });

    it('an annotated tag of the current commit', () => {
      git('tag', '-a', 'v1', '-m', 'v1');
      expect(push('v1').ok).toBe(true);
      expect(checksRun()).toBe('run check\n');
      expect(remoteRef('refs/tags/v1')).toBe(git('rev-parse', 'v1'));
    });

    it('without giving the check any GIT_ variable', () => {
      env.GIT_AUTHOR_NAME = 'Someone';
      git('worktree', 'add', '-q', file('other'), '-b', 'other');
      repo = file('other');
      expect(push('other').ok).toBe(true);
      expect(read('npm-git-env')).toBe('');
    });
  });

  describe('stops without pushing', () => {
    beforeEach(addHook);

    const expectStopped = ({ ok, output }, reason) => {
      expect(output).toMatch(reason);
      expect(ok).toBe(false);
      expect(git('ls-remote', 'origin')).toBe('');
    };

    it('if the check fails, and shows its output', () => {
      env.CHECK_EXIT = '1';
      const result = push('main');
      expect(result.output).toContain('output of the check');
      expectStopped(result, /no se ha subido nada/);
    });

    it('if a file has changes', () => {
      fs.appendFileSync(path.join(repo, '.githooks', 'pre-push'), '\n');
      expectStopped(push('main'), /cambios sin commit/);
      expect(checksRun()).toBeNull();
    });

    it('if there is a new file, even when git status hides them', () => {
      git('config', 'status.showUntrackedFiles', 'no');
      fs.writeFileSync(path.join(repo, 'new.js'), '');
      expectStopped(push('main'), /cambios sin commit/);
      expect(checksRun()).toBeNull();
    });

    it('if git cannot tell whether there are changes', () => {
      fs.writeFileSync(path.join(repo, '.git', 'index'), 'broken');
      expectStopped(push('main'), /no se puede leer el estado/);
      expect(checksRun()).toBeNull();
    });

    it('if one of the branches is not at the current commit', () => {
      git('branch', 'old', 'HEAD~1');
      expectStopped(push('main', 'old'), /old.*no es el commit actual/);
      expectStopped(push('old', 'main'), /old.*no es el commit actual/);
      expect(checksRun()).toBeNull();
    });

    it('if the tag is of another commit', () => {
      git('tag', '-a', 'v1', '-m', 'v1', 'HEAD~1');
      expectStopped(push('v1'), /v1.*no es el commit actual/);
      expect(checksRun()).toBeNull();
    });

    it('if an Android emulator is running', () => {
      fs.appendFileSync(file('processes'), `${EMULATOR}\n`);
      expectStopped(push('main'), /emulador.*\n.*[Aa]págalo/);
      expect(checksRun()).toBeNull();
    });
  });

  describe('when deleting a branch', () => {
    beforeEach(() => {
      addHook();
      push('main:gone');
      fs.rmSync(file('npm-calls'));
    });

    it('does not run the check, whatever the state of the machine', () => {
      fs.writeFileSync(path.join(repo, 'new.js'), '');
      fs.appendFileSync(file('processes'), `${EMULATOR}\n`);
      expect(push(':gone').ok).toBe(true);
      expect(checksRun()).toBeNull();
      expect(remoteRef('refs/heads/gone')).toBeNull();
    });

    it('runs it if something else is pushed too', () => {
      expect(push(':gone', 'main').ok).toBe(true);
      expect(checksRun()).toBe('run check\n');
    });
  });

  describe('set up by npm ci', () => {
    it('leaves branches without the hook pushing as before', () => {
      expect(git('config', 'core.hooksPath')).toBe('.githooks');
      expect(push('main').ok).toBe(true);
      expect(checksRun()).toBeNull();
    });

    it('does not fail outside a repository', () => {
      expect(prepare(dir).status).toBe(0);
    });
  });
});

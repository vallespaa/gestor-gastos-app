import { spawnSync } from 'child_process';
import fs from 'fs';
import os from 'os';
import path from 'path';

// The real scripts/e2e.sh in a temporary folder, with a phone made of files:
// `installed` is the APK that it has and `data`, what the app has saved. The
// commands of Android and Maestro note each call.

const PACKAGE = 'com.vallespaa.gestorgastosapp';
const ROOT = path.resolve('.');
const EXPECTED_FLOWS = fs
  .readdirSync(path.join(ROOT, '.maestro'))
  .filter((name) => name.endsWith('.yaml'))
  .map((name) => name.replace('.yaml', ''));

const ADB = `
echo "adb $*" >> "$LAB/calls"
installed="$LAB/installed"
# As the real one: -s, or else the variable, if the script exports it.
target=\${ANDROID_SERIAL:-none}
[ "$1" = -s ] && { target=$2; shift 2; }
echo "$target $*" >> "$LAB/targets"
case "$*" in
  devices) cat "$LAB/devices" ;;
  'emu avd name') cat "$LAB/avd" ;;
  'shell getprop sys.boot_completed') echo 1 ;;
  'shell id -u') echo 2000 ;;
  'shell settings get '*) echo null ;;
  'shell pm list packages '*)
    [ -f "$LAB/no-answer" ] && exit 1
    [ -f "$installed" ] && echo package:${PACKAGE}; true ;;
  'shell pm path ${PACKAGE}') [ -f "$installed" ] && echo package:/data/base.apk ;;
  'shell pm path host.exp.exponent') echo package:/data/expo.apk ;;
  'shell sha256sum '*) sha256sum < "$installed" ;;
  'shell pm clear '*) rm -f "$LAB/data" ;;
  'uninstall '*) rm -f "$installed" "$LAB/data" ;;
  'install '*)
    for file; do :; done
    grep -q 'other key' "$file" && [ -f "$installed" ] && { echo 'adb: failed to install x: Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]'; echo; exit 1; }
    [ -f "$LAB/lies" ] && file="$LAB/lies"
    [ "$2" = -r ] && [ -f "$LAB/ignores" ] && exit 0
    cp "$file" "$installed" ;;
  *uiautomator*) grep -q broken "$installed" || echo 'No hay datos para mostrar' ;;
esac`;

// What the flows of the update test do to the data. An APK that "forgets"
// empties it when it opens.
const MAESTRO = `
for flow; do :; done
name=$(basename "$flow" .yaml)
echo "$2 maestro" >> "$LAB/targets"
echo "maestro $name $4 $5 $6 $7 data=$([ -f "$LAB/data" ] && echo yes || echo no)" >> "$LAB/calls"
grep -q forgets "$LAB/installed" && rm -f "$LAB/data"
[ "$name" = "$(cat "$LAB/fails" 2>/dev/null)" ] && { echo 'Assertion is false: "x" is visible'; exit 1; }
[ "$name" = despues ] && [ ! -f "$LAB/data" ] && exit 1
touch "$LAB/data"`;

let dir;
let env;
const inLab = (name) => path.join(dir, name);
const write = (name, text = '') => fs.writeFileSync(inLab(name), text);
const command = (name, script) =>
  fs.writeFileSync(inLab(`bin/${name}`), `#!/bin/bash\n${script}\n`, {
    mode: 0o755,
  });
const calls = () => fs.readFileSync(inLab('calls'), 'utf8').trim().split('\n');
const callsTo = (start) => calls().filter((call) => call.startsWith(start));
const run = (...args) => {
  const { status, stdout, stderr } = spawnSync(
    inLab('repo/scripts/e2e.sh'),
    args,
    { cwd: dir, env, encoding: 'utf8', timeout: 50000 },
  );
  return { status, output: stdout + stderr };
};

beforeEach(() => {
  dir = fs.mkdtempSync(path.join(os.tmpdir(), 'e2e-script-'));
  fs.mkdirSync(inLab('bin'));
  fs.mkdirSync(inLab('repo/scripts'), { recursive: true });
  fs.mkdirSync(inLab('repo/node_modules'));
  fs.copyFileSync(
    path.join(ROOT, 'scripts/e2e.sh'),
    inLab('repo/scripts/e2e.sh'),
  );
  fs.cpSync(path.join(ROOT, '.maestro'), inLab('repo/.maestro'), {
    recursive: true,
  });
  env = {
    PATH: `${inLab('bin')}:${process.env.PATH}`,
    HOME: dir,
    TMPDIR: dir,
    ANDROID_HOME: inLab('sdk'),
    LAB: dir,
    E2E_OPEN_TIMEOUT: '0',
  };
  command('adb', ADB);
  command('maestro', MAESTRO);
  command('sleep', 'echo "sleep $*" >> "$LAB/calls"');
  ['emulator', 'curl', 'npx'].forEach((name) =>
    command(name, `echo "${name} $*" >> "$LAB/calls"; exit 1`),
  );
  write('calls');
  write('devices', 'List of devices attached\nemulator-5554\tdevice\n');
  write('avd', 'gestor\r\nOK\r\n');
  write('new.apk', 'new');
  write('old.apk', 'old');
});

afterEach(() => fs.rmSync(dir, { recursive: true, force: true }));

describe('an APK', () => {
  it('runs all the flows on it, each with the app empty', () => {
    const { status, output } = run('--apk', 'new.apk');
    expect(output).toContain('  OK     gasto (');
    expect(status).toBe(0);
    const flows = callsTo('maestro');
    expect(flows.map((call) => call.split(' ')[1]).sort()).toEqual(
      [...EXPECTED_FLOWS].sort(),
    );
    flows.forEach((call) => expect(call).toContain('data=no'));
  });

  it('gives the flows the name of the app and no link', () => {
    run('--apk', 'new.apk', 'gasto');
    expect(callsTo('maestro')).toEqual([
      `maestro gasto -e APP_ID=${PACKAGE} -e APP_URL= data=no`,
    ]);
  });

  it('needs no root, Metro or Expo Go', () => {
    run('--apk', 'new.apk', 'gasto');
    expect(callsTo('adb root')).toEqual([]);
    expect(callsTo('npx')).toEqual([]);
    expect(callsTo('curl')).toEqual([]);
    expect(calls().join('\n')).not.toContain('host.exp.exponent');
  });

  it('fails if a flow fails, and runs the rest', () => {
    write('fails', 'gasto');
    const { status, output } = run('--apk', 'new.apk', 'gasto', 'filtro');
    expect(status).toBe(1);
    expect(output).toMatch(/ {2}FALLA {2}gasto .*\n +Assertion is false/);
    expect(output).toContain('  OK     filtro');
  });

  it('fails if the app does not open, and says where to look', () => {
    write('new.apk', 'broken');
    const { status, output } = run('--apk', 'new.apk');
    expect(status).toBe(2);
    expect(output).toContain('la app no abre (mira e2e-results/no-abre.png');
    expect(callsTo('maestro')).toEqual([]);
  });

  it('fails if the device has another APK after installing', () => {
    write('lies', 'another');
    const { status, output } = run('--apk', 'new.apk');
    expect(status).toBe(2);
    expect(output).toContain('lo instalado no es');
    expect(callsTo('maestro')).toEqual([]);
  });

  it('leaves the device without the app', () => {
    run('--apk', 'new.apk', 'gasto');
    expect(fs.existsSync(inLab('installed'))).toBe(false);
  });

  it.each([
    ['a file that does not exist', ['--apk', 'none.apk']],
    ['no file', ['--apk']],
    ['an unknown option', ['--akp', 'new.apk']],
    ['the old one without the new one', ['--update-from', 'old.apk']],
    [
      'flows in the update test',
      ['--apk', 'new.apk', '--update-from', 'old.apk', 'gasto'],
    ],
  ])('stops before touching the device with %s', (_case, args) => {
    expect(run(...args).status).toBe(2);
    expect(callsTo('adb')).toEqual([]);
  });
});

describe('the device', () => {
  const isUntouched = () => {
    expect(fs.readFileSync(inLab('installed'), 'utf8')).toBe('mine');
    expect(fs.existsSync(inLab('data'))).toBe(true);
  };
  beforeEach(() => {
    write('installed', 'mine');
    write('data');
  });

  it('is never another emulator by accident', () => {
    write('avd', 'other\r\nOK\r\n');
    const { status, output } = run('--apk', 'new.apk');
    expect(status).toBe(2);
    expect(output).toContain('hay otro emulador abierto');
    isUntouched();
  });

  it('is never a phone by accident: it starts the test emulator', () => {
    write('devices', 'List of devices attached\nPIXEL\tdevice\n');
    run('--apk', 'new.apk', 'gasto');
    expect(callsTo('emulator')[0]).toContain('-avd gestor');
    expect(calls().join('\n')).not.toContain('PIXEL');
  });

  // Those of the whole computer, or that only ask which emulator it is.
  const NOT_FOR_A_DEVICE = /^\S+ (start-server|devices|emu avd name)$/;
  const FULL_RUN = ['--apk', 'new.apk', 'gasto'];
  const UPDATE = ['--apk', 'new.apk', '--update-from', 'old.apk'];
  const EMULATOR = 'emulator-5554\tdevice\n';
  const PHONE = 'PIXEL\tdevice\n';

  it.each([
    ['the emulator that is on', EMULATOR, undefined, 'emulator-5554'],
    ['the one it starts, not a phone', PHONE, undefined, 'emulator-5554'],
    [
      'the emulator, with a phone',
      PHONE + EMULATOR,
      undefined,
      'emulator-5554',
    ],
    ['the chosen one', PHONE + EMULATOR, 'PIXEL', 'PIXEL'],
  ])('is always %s', (_case, devices, chosen, expected) => {
    write('devices', `List of devices attached\n${devices}`);
    if (chosen) env.ANDROID_SERIAL = chosen;
    [FULL_RUN, UPDATE].forEach((args) => {
      write('installed', 'mine');
      write('targets');
      expect(run(...args).status).toBe(0);
      const targets = fs
        .readFileSync(inLab('targets'), 'utf8')
        .trim()
        .split('\n')
        .filter((call) => !NOT_FOR_A_DEVICE.test(call));
      // What deletes or installs is among them.
      [
        `uninstall ${PACKAGE}`,
        `shell pm clear ${PACKAGE}`,
        `install ${inLab(args === UPDATE ? 'old.apk' : 'new.apk')}`,
        ...(args === UPDATE ? [`install -r ${inLab('new.apk')}`] : []),
        'shell settings put global',
        'maestro',
      ].forEach((call) =>
        expect(
          targets.some((target) => target.startsWith(`${expected} ${call}`)),
        ).toBe(true),
      );
      expect(
        targets.filter((target) => !target.startsWith(`${expected} `)),
      ).toEqual([]);
    });
  });

  it('is left alone if it does not say whether it has the app', () => {
    write('no-answer');
    expect(run('--apk', 'new.apk').status).toBe(2);
    isUntouched();
  });

  it('loses the app and its data, and it says so', () => {
    const { output } = run('--apk', 'new.apk', 'gasto');
    expect(output).toContain(
      `AVISO: se borran la app ${PACKAGE} y todos sus datos en emulator-5554`,
    );
    expect(callsTo('sleep 10')).toEqual([]);
  });

  describe('chosen on purpose', () => {
    beforeEach(() => {
      env.ANDROID_SERIAL = 'PIXEL';
      write('avd');
    });

    it('has 10 seconds to stop before the app is deleted', () => {
      const { output } = run('--apk', 'new.apk', 'gasto');
      expect(output).toContain('en PIXEL.');
      expect(output).toContain('antes de 10 segundos');
      const all = calls();
      expect(all.indexOf('sleep 10')).toBeGreaterThan(-1);
      expect(all.indexOf('sleep 10')).toBeLessThan(
        all.indexOf(`adb uninstall ${PACKAGE}`),
      );
    });

    it('keeps everything if it is stopped then', () => {
      command('sleep', '[ "$1" = 10 ] && kill -INT $PPID');
      expect(run('--apk', 'new.apk', 'gasto').status).toBe(130);
      isUntouched();
    });

    it('does not wait if it does not have the app', () => {
      fs.rmSync(inLab('installed'));
      run('--apk', 'new.apk', 'gasto');
      expect(callsTo('sleep 10')).toEqual([]);
    });
  });
});

describe('the update test', () => {
  const update = () => run('--apk', 'new.apk', '--update-from', 'old.apk');

  it('puts the new one over the old one and deletes nothing between', () => {
    const { status, output } = update();
    expect(output).toContain('  OK     actualizar (');
    expect(status).toBe(0);
    const all = calls();
    const first = all.findIndex((call) => call.startsWith('maestro antes'));
    const last = all.findIndex((call) => call.startsWith('maestro despues'));
    const between = all.slice(first + 1, last);
    expect(between[0]).toBe(`adb install -r ${inLab('new.apk')}`);
    expect(between.join('\n')).not.toMatch(/uninstall|pm clear/);
    expect(all[last]).toContain('data=yes');
  });

  it.each([
    ['loses the data', 'forgets', ''],
    [
      'cannot be installed over it',
      'other key',
      'encima: Failure [INSTALL_FAILED_UPDATE_INCOMPATIBLE]',
    ],
  ])('fails if the new one %s', (_case, apk, reason) => {
    write('new.apk', apk);
    const { status, output } = update();
    expect(status).toBe(1);
    expect(output).toContain('  FALLA  actualizar');
    expect(output).toContain(reason);
  });

  it('fails if the old one is still there after installing', () => {
    write('ignores');
    const { status, output } = update();
    expect(status).toBe(1);
    expect(output).toContain('lo instalado no es');
  });

  it('fails if the expense could not be added', () => {
    write('fails', 'antes');
    expect(update().status).toBe(1);
    expect(callsTo('adb install -r')).toEqual([]);
  });
});

it('without an APK it still needs root, for Expo Go', () => {
  command(
    'npx',
    'echo "npx $*" >> "$LAB/calls"; touch "$LAB/metro"; exec /bin/sleep 20',
  );
  command('curl', '[ -f "$LAB/metro" ]');
  const { status, output } = run('gasto');
  expect(output).toContain('no permite root');
  expect(status).toBe(2);
  expect(callsTo('npx expo start --go')).toHaveLength(1);
  expect(callsTo('adb root')).toHaveLength(1);
});

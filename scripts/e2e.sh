#!/usr/bin/env bash
# Runs the Maestro flows (.maestro/) on Android, against this checkout in Expo
# Go or against an APK. Starts whatever is missing (emulator, Metro) and stops
# only that.
#
#   npm run e2e                       all flows
#   npm run e2e -- gasto filtro       only those flows
#   npm run e2e -- --keep             leave the app and Metro running at the end
#   npm run e2e -- --apk app.apk      the flows on that APK, without Expo Go or
#                                     Metro. It deletes the app and its data
#   npm run e2e -- --apk new.apk --update-from old.apk
#                                     only the update test: an expense saved
#                                     with the old one is still in the new one
#
# Each flow starts with the app's data empty. In Expo Go that needs root on the
# device, so it works on the emulator (google_apis image) but not on a normal
# phone. With an APK it does not.
set -uo pipefail
from=${INIT_CWD:-$PWD} # npm changes the folder: file names are relative to it
cd "$(dirname "$0")/.." || exit 1

AVD=${E2E_AVD:-gestor}
PORT=${E2E_PORT:-8090}
OPEN_TIMEOUT=${E2E_OPEN_TIMEOUT:-90} # seconds
OUT=e2e-results
APK_ID=com.vallespaa.gestorgastosapp
SDK=${ANDROID_HOME:-$HOME/Android/sdk}
export PATH="$SDK/platform-tools:$SDK/emulator:$PATH"
[ -d "${JAVA_17_HOME:-$HOME/.local/share/jdks/17}" ] &&
  export JAVA_HOME=${JAVA_17_HOME:-$HOME/.local/share/jdks/17}
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true

die() { echo "e2e: $*" >&2; exit 2; }

keep=0
apk=''
old_apk=''
flows=()
apk_file() { # apk_file <option> <file>: its full path
  [ -n "${2:-}" ] || die "falta el archivo de $1"
  local f=$2
  [[ $f = /* ]] || f=$from/$f
  [ -f "$f" ] || die "no existe el archivo $f"
  realpath "$f"
}
while [ $# -gt 0 ]; do
  case "$1" in
    --keep) keep=1 ;;
    --apk) apk=$(apk_file "$1" "${2:-}") || exit; shift ;;
    --update-from) old_apk=$(apk_file "$1" "${2:-}") || exit; shift ;;
    -*) die "opción desconocida: $1" ;;
    *) f=".maestro/$(basename "$1" .yaml).yaml"
       [ -f "$f" ] || die "no existe el flujo $f"
       flows+=("$f") ;;
  esac
  shift
done
if [ -n "$old_apk" ]; then
  [ -n "$apk" ] || die "--update-from necesita también --apk, con la versión nueva"
  [ ${#flows[@]} -eq 0 ] || die "--update-from solo pasa la prueba de actualizar: quita los flujos"
fi
[ ${#flows[@]} -eq 0 ] && flows=(.maestro/*.yaml)

# The flows get these two. Without a link, they open the app by its name.
if [ -n "$apk" ]; then
  APP_ID=$APK_ID
  APP_URL=''
  needs=(adb maestro flock)
else
  APP_ID=host.exp.exponent
  APP_URL="exp://127.0.0.1:$PORT"
  needs=(adb maestro curl flock jq npx)
fi
for c in "${needs[@]}"; do
  command -v "$c" >/dev/null || die "falta '$c'"
done
[ -n "$apk" ] || [ -d node_modules ] || die "faltan las dependencias: ejecuta npm ci"

# One run at a time: every flow wipes the app on the shared device.
exec 9>"${TMPDIR:-/tmp}/gestor-e2e.lock"
flock -n 9 || die "ya hay otra ejecución en marcha"
# The adb server outlives this script: start it without the lock (fd 9), or it
# would keep it forever.
adb start-server >/dev/null 2>&1 9>&-

# Another Metro here would be serving a different checkout.
[ -z "$apk" ] && curl -s -m 2 "http://127.0.0.1:$PORT/status" >/dev/null &&
  die "el puerto $PORT está ocupado: ciérralo o usa E2E_PORT"

mkdir -p "$OUT"
started_emulator=0
installed_apk=0
metro_pid=''
saved_settings=()
set_setting() { # set_setting <name> <value>: remembers the previous value
  saved_settings+=("$1=$(adb shell settings get global "$1" | tr -d '\r')")
  adb shell settings put global "$1" "$2"
}
restore_settings() {
  local s
  for s in "${saved_settings[@]}"; do
    case "${s#*=}" in
      null | '') timeout 10 adb shell settings delete global "${s%%=*}" ;;
      *) timeout 10 adb shell settings put global "${s%%=*}" "${s#*=}" ;;
    esac >/dev/null 2>&1
  done
}
cleanup() {
  if [ "$keep" = 1 ]; then
    echo "e2e: siguen abiertos el dispositivo ${ANDROID_SERIAL:-ninguno} y Metro (grupo de procesos ${metro_pid:-ninguno})."
    return
  fi
  [ "$installed_apk" = 1 ] && timeout 30 adb uninstall "$APK_ID" >/dev/null 2>&1
  [ -n "$metro_pid" ] && kill -- "-$metro_pid" 2>/dev/null
  restore_settings
  if [ "$started_emulator" = 1 ]; then
    adb -s "$ANDROID_SERIAL" emu kill >/dev/null 2>&1
    # It takes a few seconds: wait, or the next run would find it half closed.
    for _ in $(seq 30); do
      kill -0 "$emulator_pid" 2>/dev/null || break
      sleep 1
    done
  fi
}
trap cleanup EXIT
trap 'exit 130' INT TERM

wait_for() { # wait_for <seconds> <command...>
  local end=$((SECONDS + $1)); shift
  until "$@"; do [ $SECONDS -ge $end ] && return 1; sleep 2; done
}
booted() { [ "$(timeout 5 adb shell getprop sys.boot_completed 2>/dev/null | tr -d '\r')" = 1 ]; }
on_screen() { timeout 20 adb shell 'rm -f /sdcard/e2e.xml; uiautomator dump /sdcard/e2e.xml >/dev/null 2>&1; cat /sdcard/e2e.xml' 2>/dev/null | grep -q "$1"; }

avd_name() { timeout 5 adb -s "$1" emu avd name 2>/dev/null | head -1 | tr -d '\r'; }

# 1. Device: ANDROID_SERIAL, a running emulator, or a new one.
if [ -z "${ANDROID_SERIAL:-}" ]; then
  # Only the test emulator: the flows wipe data, so never pick another one.
  for serial in $(adb devices | awk '/^emulator-/ { print $1 }'); do
    name=$(avd_name "$serial")
    [ "$name" = "$AVD" ] ||
      die "hay otro emulador abierto ($serial, ${name:-sin nombre}): ciérralo o elígelo con ANDROID_SERIAL"
    ANDROID_SERIAL=$serial
  done
fi
if [ -z "${ANDROID_SERIAL:-}" ]; then
  ANDROID_SERIAL=emulator-5554
  echo "e2e: arrancando el emulador $AVD…"
  setsid emulator -avd "$AVD" -no-window -no-snapshot -port 5554 \
    >"$OUT/emulator.log" 2>&1 </dev/null 9>&- &
  emulator_pid=$!
  started_emulator=1
fi
export ANDROID_SERIAL
wait_for 180 booted || die "el dispositivo $ANDROID_SERIAL no arranca (mira $OUT/emulator.log)"
quiet_device() { # No system error windows or animations: restored at the end
  local k
  set_setting hide_error_dialogs 1
  for k in window_animation_scale transition_animation_scale animator_duration_scale; do
    set_setting "$k" 0
  done
}

# Empties the app's own storage: with an APK, all of it; in Expo Go, only that
# of this app.
reset_app() {
  if [ -n "$apk" ]; then
    adb shell pm clear "$APK_ID" >/dev/null || die "no se pueden borrar los datos de la app"
    return
  fi
  adb shell am force-stop host.exp.exponent
  adb shell 'rm -f /data/data/host.exp.exponent/databases/RKStorage-scoped-experience-*gestor-gastos-app*'
}

in_device() { adb shell pm path "$APK_ID" 2>/dev/null | tr -d '\r' | sed -n 's/^package://p' | head -1; }
is_installed() { # is_installed <file>: the device has exactly that APK
  local path
  path=$(in_device)
  [ -n "$path" ] &&
    [ "$(adb shell sha256sum "$path" | cut -d' ' -f1)" = "$(sha256sum <"$1" | cut -d' ' -f1)" ]
}

install_error() { grep . "$OUT/instalar.txt" | tail -1 | sed 's/^.*Failure/Failure/'; }
# Installs an APK from nothing. An earlier one can have another signature.
install_clean() {
  local found
  # Without an answer it could be there, with data: do not go on.
  found=$(adb shell pm list packages "$APK_ID") || die "$ANDROID_SERIAL no dice si ya tiene la app"
  found=$(tr -d '\r' <<<"$found" | grep -x "package:$APK_ID")
  echo "e2e: AVISO: se borran la app $APK_ID y todos sus datos en $ANDROID_SERIAL."
  # A real phone can have the only copy of somebody's records.
  if [ -n "$found" ] && [ "$(avd_name "$ANDROID_SERIAL")" != "$AVD" ]; then
    echo "e2e: no es el emulador de pruebas y ya tiene la app. Pulsa Ctrl+C antes de 10 segundos para no borrar nada."
    sleep 10
  fi
  if [ -n "$found" ]; then
    adb uninstall "$APK_ID" >/dev/null || die "no se puede quitar la app que había"
  fi
  installed_apk=1
  adb install "$1" >"$OUT/instalar.txt" 2>&1 || die "no se instala $1: $(install_error)"
  is_installed "$1" || die "lo instalado no es $1, o no es esta app"
}

prepare_apk() {
  install_clean "$1"
  quiet_device
  echo "e2e: abriendo la app…"
  adb logcat -c 2>/dev/null
  adb shell am start -n "$APK_ID/.MainActivity" >/dev/null
  wait_for "$OPEN_TIMEOUT" on_screen 'No hay datos para mostrar' && return
  adb exec-out screencap -p >"$OUT/no-abre.png"
  adb logcat -d >"$OUT/no-abre.log" 2>/dev/null
  die "la app no abre (mira $OUT/no-abre.png y $OUT/no-abre.log)"
}

prepare_expo_go() {
  adb shell pm path host.exp.exponent >/dev/null ||
    die "falta Expo Go para SDK 58 en el dispositivo: https://expo.dev/go"

  # 2. Metro for this checkout. --no-dev hides Expo Go's developer menu, which
  #    covers the app on first launch. CI=1: no prompts and no reloads. Without
  #    ipv4first it would only listen on ::1, and all this asks on 127.0.0.1.
  echo "e2e: arrancando Metro en el puerto $PORT…"
  NODE_OPTIONS=--dns-result-order=ipv4first CI=1 EXPO_OFFLINE=1 \
    EXPO_NO_TELEMETRY=1 setsid npx expo start --go --localhost \
    --no-dev --port "$PORT" >"$OUT/metro.log" 2>&1 </dev/null 9>&- &
  metro_pid=$!
  wait_for 90 curl -sf -m 2 -o /dev/null "http://127.0.0.1:$PORT/status" ||
    die "Metro no arranca (mira $OUT/metro.log)"

  # 3. Expo Go: root access, and mark its first-run menu as already seen. That
  #    menu covers the app, swallows taps and is often missing from the
  #    accessibility tree, so the flows cannot dismiss it reliably. Also hide its
  #    floating button, which covers «Guardar».
  adb root >/dev/null 2>&1
  wait_for 30 booted
  [ "$(adb shell id -u | tr -d '\r')" = 0 ] ||
    die "$ANDROID_SERIAL no permite root: de momento solo funciona en el emulador"
  quiet_device
  adb shell am force-stop host.exp.exponent
  # Without developer mode, Expo Go keeps the first bundle it downloads and never
  # asks for a newer one: delete it, or the flows would test old code.
  adb shell 'cd /data/data/host.exp.exponent && rm -rf files/.expo-internal databases/updates.db*'
  adb shell sh -s <<'EOF'
data=/data/data/host.exp.exponent
owner=$(stat -c %u:%g $data)
mkdir -p $data/shared_prefs
set_flag() { # set_flag <file> <name> <value>
  prefs=$data/shared_prefs/$1.xml
  grep -q "$2\" value=\"$3\"" $prefs 2>/dev/null && return
  echo "<?xml version=\"1.0\" encoding=\"utf-8\" standalone=\"yes\" ?><map><boolean name=\"$2\" value=\"$3\" /></map>" > $prefs
  chown $owner $prefs
  chmod 660 $prefs
}
set_flag host.exp.exponent.SharedPreferences is_onboarding_finished true
set_flag expo.modules.devmenu.sharedpreferences showFab false
chown $owner $data/shared_prefs
chmod 771 $data/shared_prefs
restorecon -R $data/shared_prefs 2>/dev/null
EOF
  adb reverse "tcp:$PORT" "tcp:$PORT" >/dev/null || die "falla adb reverse"

  # 4. Build the bundle before opening the app: Expo Go gives up if it takes long.
  echo "e2e: preparando el código de la app…"
  bundle_url=$(curl -sf -m 60 -H 'expo-platform: android' -H 'accept: application/expo+json' \
    "http://127.0.0.1:$PORT/" | jq -r '.launchAsset.url // empty')
  [ -n "$bundle_url" ] || die "Metro no da el manifiesto (mira $OUT/metro.log)"
  curl -sf -m 400 -o "$OUT/bundle" "$bundle_url" ||
    die "el código no compila (mira $OUT/metro.log)"
  expected=$(sha256sum <"$OUT/bundle")
  rm -f "$OUT/bundle"

  echo "e2e: abriendo la app…"
  opened=0
  for _ in 1 2 3; do
    reset_app
    adb shell "am start -a android.intent.action.VIEW -d '$APP_URL' host.exp.exponent" >/dev/null
    wait_for "$OPEN_TIMEOUT" on_screen 'No hay datos para mostrar' && { opened=1; break; }
  done
  if [ "$opened" = 0 ]; then
    adb exec-out screencap -p >"$OUT/no-abre.png"
    die "la app no abre (mira $OUT/no-abre.png y $OUT/metro.log)"
  fi
  [ "$(adb exec-out cat /data/data/host.exp.exponent/files/.expo-internal/bundle | sha256sum)" = "$expected" ] ||
    die "el dispositivo no ejecuta el código de este checkout"
}

run_flow() { # run_flow <file> <folder for its output>
  rm -rf "${OUT:?}/$2"
  mkdir -p "$OUT/$2"
  maestro --device "$ANDROID_SERIAL" test -e APP_ID="$APP_ID" -e APP_URL="$APP_URL" \
    --test-output-dir "$OUT/$2" "$1" >"$OUT/$2/salida.txt" 2>&1 9>&- && return
  why=$(grep -E 'FAILED|^Assertion is false|^Element not found|^Unable' "$OUT/$2/salida.txt")
  return 1
}
passed() { echo "  OK     $1 ($((SECONDS - start)) s)"; }
failed() {
  status=1
  echo "  FALLA  $1 ($((SECONDS - start)) s)"
  sed 's/^/           /' <<<"${why:-sin detalles}"
}

# With the app of the old APK already open once. Nothing is deleted between the
# two versions: that is what it tests.
update_test() {
  run_flow .maestro/actualizar/antes.yaml actualizar/antes || return
  adb install -r "$apk" >"$OUT/instalar.txt" 2>&1 ||
    { why="no se instala encima: $(install_error)"; return 1; }
  is_installed "$apk" || { why="lo instalado no es $apk"; return 1; }
  run_flow .maestro/actualizar/despues.yaml actualizar/despues
}

status=0
if [ -n "$old_apk" ]; then
  prepare_apk "$old_apk"
  reset_app
  start=$SECONDS
  if update_test; then passed actualizar; else failed actualizar; fi
else
  if [ -n "$apk" ]; then prepare_apk "$apk"; else prepare_expo_go; fi
  # One by one because the reset between them needs adb.
  for f in "${flows[@]}"; do
    name=$(basename "$f" .yaml)
    reset_app
    start=$SECONDS
    if run_flow "$f" "$name"; then passed "$name"; else failed "$name"; fi
  done
fi
echo "e2e: capturas y registros en $OUT/"
exit $status

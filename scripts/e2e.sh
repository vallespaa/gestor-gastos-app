#!/usr/bin/env bash
# Runs the Maestro flows (.maestro/) against this checkout, in Expo Go on
# Android. Starts whatever is missing (emulator, Metro) and stops only that.
#
#   npm run e2e                       all flows
#   npm run e2e -- gasto filtro       only those flows
#   npm run e2e -- --keep             leave the app and Metro running at the end
#
# Each flow starts with the app's data empty. That needs root on the device,
# so it works on the emulator (google_apis image) but not on a normal phone.
set -uo pipefail
cd "$(dirname "$0")/.." || exit 1

AVD=${E2E_AVD:-gestor}
PORT=${E2E_PORT:-8090}
OUT=e2e-results
SDK=${ANDROID_HOME:-$HOME/Android/sdk}
export PATH="$SDK/platform-tools:$SDK/emulator:$PATH"
[ -d "${JAVA_17_HOME:-$HOME/.local/share/jdks/17}" ] &&
  export JAVA_HOME=${JAVA_17_HOME:-$HOME/.local/share/jdks/17}
export MAESTRO_CLI_NO_ANALYTICS=1 MAESTRO_CLI_ANALYSIS_NOTIFICATION_DISABLED=true
export APP_URL="exp://127.0.0.1:$PORT"

die() { echo "e2e: $*" >&2; exit 2; }

keep=0
flows=()
for arg in "$@"; do
  case "$arg" in
    --keep) keep=1 ;;
    *) f=".maestro/$(basename "$arg" .yaml).yaml"
       [ -f "$f" ] || die "no existe el flujo $f"
       flows+=("$f") ;;
  esac
done
[ ${#flows[@]} -eq 0 ] && flows=(.maestro/*.yaml)

for c in adb maestro curl flock jq npx; do
  command -v "$c" >/dev/null || die "falta '$c'"
done
[ -d node_modules ] || die "faltan las dependencias: ejecuta npm ci"

# One run at a time: every flow wipes the app on the shared device.
exec 9>"${TMPDIR:-/tmp}/gestor-e2e.lock"
flock -n 9 || die "ya hay otra ejecución en marcha"
# The adb server outlives this script: start it without the lock (fd 9), or it
# would keep it forever.
adb start-server >/dev/null 2>&1 9>&-

# Another Metro here would be serving a different checkout.
curl -s -m 2 "http://127.0.0.1:$PORT/status" >/dev/null &&
  die "el puerto $PORT está ocupado: ciérralo o usa E2E_PORT"

mkdir -p "$OUT"
started_emulator=0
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
    echo "e2e: siguen abiertos el dispositivo $ANDROID_SERIAL y Metro (grupo de procesos ${metro_pid:-ninguno})."
    return
  fi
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

# 1. Device: ANDROID_SERIAL, a running emulator, or a new one.
if [ -z "${ANDROID_SERIAL:-}" ]; then
  # Only the test emulator: the flows wipe data, so never pick another one.
  for serial in $(adb devices | awk '/^emulator-/ { print $1 }'); do
    name=$(timeout 5 adb -s "$serial" emu avd name 2>/dev/null | head -1 | tr -d '\r')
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
adb shell pm path host.exp.exponent >/dev/null ||
  die "falta Expo Go para SDK 53 en el dispositivo: https://expo.dev/go"

# 2. Metro for this checkout. --no-dev hides Expo Go's developer menu, which
#    covers the app on first launch. CI=1: no prompts and no reloads.
echo "e2e: arrancando Metro en el puerto $PORT…"
CI=1 EXPO_OFFLINE=1 EXPO_NO_TELEMETRY=1 setsid npx expo start --go --localhost \
  --no-dev --port "$PORT" >"$OUT/metro.log" 2>&1 </dev/null 9>&- &
metro_pid=$!
wait_for 90 curl -sf -m 2 -o /dev/null "http://127.0.0.1:$PORT/status" ||
  die "Metro no arranca (mira $OUT/metro.log)"

# 3. Expo Go: root access, and mark its first-run menu as already seen. That
#    menu covers the app, swallows taps and is often missing from the
#    accessibility tree, so the flows cannot dismiss it reliably.
adb root >/dev/null 2>&1
wait_for 30 booted
[ "$(adb shell id -u | tr -d '\r')" = 0 ] ||
  die "$ANDROID_SERIAL no permite root: de momento solo funciona en el emulador"
set_setting hide_error_dialogs 1
for k in window_animation_scale transition_animation_scale animator_duration_scale; do
  set_setting "$k" 0
done
adb shell am force-stop host.exp.exponent
# Without developer mode, Expo Go keeps the first bundle it downloads and never
# asks for a newer one: delete it, or the flows would test old code.
adb shell 'cd /data/data/host.exp.exponent && rm -rf files/.expo-internal databases/updates.db*'
adb shell sh -s <<'EOF'
data=/data/data/host.exp.exponent
prefs=$data/shared_prefs/host.exp.exponent.SharedPreferences.xml
grep -q 'is_onboarding_finished" value="true"' $prefs 2>/dev/null && exit 0
owner=$(stat -c %u:%g $data)
mkdir -p $data/shared_prefs
echo '<?xml version="1.0" encoding="utf-8" standalone="yes" ?><map><boolean name="is_onboarding_finished" value="true" /></map>' > $prefs
chown $owner $data/shared_prefs $prefs
chmod 771 $data/shared_prefs
chmod 660 $prefs
restorecon -R $data/shared_prefs 2>/dev/null
EOF
adb reverse "tcp:$PORT" "tcp:$PORT" >/dev/null || die "falla adb reverse"

# Empties the app's own storage, not the rest of Expo Go.
reset_app() {
  adb shell am force-stop host.exp.exponent
  adb shell 'rm -f /data/data/host.exp.exponent/databases/RKStorage-scoped-experience-*gestor-gastos-app*'
}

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
  wait_for 90 on_screen 'No hay datos para mostrar' && { opened=1; break; }
done
if [ "$opened" = 0 ]; then
  adb exec-out screencap -p >"$OUT/no-abre.png"
  die "la app no abre (mira $OUT/no-abre.png y $OUT/metro.log)"
fi
[ "$(adb exec-out cat /data/data/host.exp.exponent/files/.expo-internal/bundle | sha256sum)" = "$expected" ] ||
  die "el dispositivo no ejecuta el código de este checkout"

# 5. Flows, one by one because the reset between them needs adb.
status=0
for f in "${flows[@]}"; do
  name=$(basename "$f" .yaml)
  rm -rf "${OUT:?}/$name"
  mkdir -p "$OUT/$name"
  reset_app
  start=$SECONDS
  if maestro --device "$ANDROID_SERIAL" test -e APP_URL="$APP_URL" \
    --test-output-dir "$OUT/$name" "$f" >"$OUT/$name/salida.txt" 2>&1 9>&-; then
    echo "  OK     $name ($((SECONDS - start)) s)"
  else
    status=1
    echo "  FALLA  $name ($((SECONDS - start)) s)"
    grep -E 'FAILED|^Assertion is false|^Element not found|^Unable' "$OUT/$name/salida.txt" | sed 's/^/           /'
  fi
done
echo "e2e: capturas y registros en $OUT/"
exit $status

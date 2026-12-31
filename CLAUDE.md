# Gestor de Gastos

Personal expense/income tracker for mobile (Expo 58 / React Native 0.88, plain JavaScript, no TypeScript). The UI is in Spanish. Data lives on-device in AsyncStorage; there is no backend.

## Commands
- `npm start` / `npm run android|ios|web` — dev server (`web` serves on `http://localhost:8081`)
- `npm run check` — **must pass before declaring any work done**: ESLint (Prettier enforced as an error) + Jest. `git push` and the CI run the same command. **Never run it, or Jest, with the Android emulator on**: the tests time out.
- `npm test` — Jest only (`jest-expo`, AsyncStorage mocked in `jest.setup.js`, time zone fixed to Madrid in `jest.globalSetup.js`, or another one per file with `helpers/timeZoneEnvironment.js`; tests live in `__tests__/`, in-memory repositories for use-case tests in `__tests__/helpers/`)
- `npm run e2e` — Maestro flows (`.maestro/`) in Expo Go on the Android emulator; all of them take about 35 minutes. Most PRs need none: GitHub runs all on `master` each night, and `/release` needs all. Use the `probar-app` skill. `npm run e2e -- --apk <file>` runs them on an APK instead, and deletes the app and its data from that device.
- `npm run lint` / `npm run lint:fix` — ESLint alone
- No build script. Builds go through EAS (`eas.json`); never run `eas` commands without asking.

## Workflow
- Work on a branch (`feature/…`, `enhancement/…`, `refactor/…`, `chore/…`), commit as you go, and open a PR instead of committing to `master`. Don't push or open PRs without asking.
- While you code, each edited `.js` file is linted, and you run the tests you need. `git push` runs `npm run check` (`.githooks/pre-push`, turned on by `npm ci`), so it can take more than a minute: give the command a longer timeout or run it in the background. It stops if there are uncommitted changes, if you push another commit than the current one, or if the emulator is on. After changing a layer of a `gh stack`, run `gh stack rebase --upstack` from it, then `gh stack top` and `gh stack push`: the hook does not notice an upper PR left behind if you push only a lower layer.
- Never skip that hook: no `git push --no-verify`, no other `core.hooksPath` (with `-c`, `git config` or `GIT_CONFIG_*`). If it stops you, fix the cause. The CI is the guarantee.
- For logic in `app/` (entities, use cases, repositories) write or update a Jest test; reproduce a bug with a failing test before fixing it.
- For UI changes, run `npm run web` and check the flow in the browser (Playwright MCP, Firefox). Web is not native: the document picker, sharing, file system, gestures and safe areas can differ or not work. State in the PR what still needs a device/beta check.
- **Android flows:** by default a PR needs none, and the nightly run tests it on `master`. A change to Expo, `dependencies`, `app.config.js` or the Babel or Metro configuration needs all: start `nightly.yml` on the pushed branch, without asking, once the code is closed. A new or changed flow needs that flow, on the emulator. State in the PR which rule applies and the result, or which flows will check the change at night and what none checks. The full rule is in the `probar-app` skill.
- While the nightly run is red (`npm run e2e:status`), fixing it comes before starting other tasks, and PRs that touch something common are not merged, except the one that fixes it. Those PRs include the output of that command.
- Ask before changing the shape of stored data (there are no migrations), adding a dependency, or touching `eas.json`/`app.config.js`.
- When you finish a feature or fix, re-read this file and `docs/ARCHITECTURE.md`; correct anything that became stale or add what a newcomer would trip over. Keep this file short.

## MCP servers (`.mcp.json`)
- `playwright` — drives Firefox to check the web build.
- `context7` — up-to-date docs for React Navigation 7, Reanimated 4, date-fns 4, etc. Use it before relying on memory of a library API.

## Architecture
Layers: `ui/` → `app/application` (one use case per file) → `app/domain` ← `app/data` (AsyncStorage repositories). Details and a "how to add a feature" checklist: @docs/ARCHITECTURE.md

Non-obvious bits:
- Contexts in `shared/context/` hold module-level repository singletons, pass them into use cases (`createX(repo, data)`), then reload the whole list. Provider nesting order in `App.js` matters.
- Each repository stores one JSON array under one key and rewrites it on every change. There are no migrations, so keep reads of old stored shapes working when changing an entity.
- Form screens pair `useXForm` with `useXFormHeader` hooks.

`docs/behavior/` says, in Spanish, what the app does and why, one file per area; the PR that changes that behavior updates it.

## Gotchas
- **Excel import/export was removed on purpose** (`xlsx` vulnerability). Don't reinstall `xlsx`; `__tests__/dependencies.test.js` fails if it comes back.
- Spanish everywhere user-facing, including domain enums (`'INGRESOS'`/`'GASTOS'`). There is no i18n layer; keep new strings in Spanish.
- Use the tokens in `shared/styles/global.js` (`SPACING`, `FONT_SIZES`, …) rather than literals. Colors come from `createThemedStyles` and `useColors`, never from that file directly: see "Colors" in `docs/ARCHITECTURE.md`.
- `FEEDBACK_EMAIL` comes from `.env` (see `.env.example`) via `app.config.js`.
- Known bugs and inconsistencies are tracked in @docs/KNOWN_ISSUES.md. Check there before "fixing" something odd, and update it when you fix an entry.

## Git
English, short, imperative commit messages, optionally with a Conventional Commits prefix (`fix:`, `chore:`, `docs:`). `docs/ROADMAP.md` holds planned work.

## Releases
- Don't edit `docs/CHANGELOG.md` or the version in feature PRs. For user-visible changes, add a Spanish `Changelog:` line to the PR description (see `.github/pull_request_template.md`).
- `/release` drafts the changelog from those lines, bumps the version and opens a release PR. After it is merged, pushing the `vX.Y.Z` tag runs `.github/workflows/release.yml`: checks, an Android APK on EAS (profile `preview`), a **draft** GitHub release with that APK attached, and all the flows and the update test on it. The owner opens the APK on their phone and publishes the draft; nothing else does. It needs the `EXPO_TOKEN` repository secret.
- The version lives only in `package.json`; `app.config.js` reads it. EAS manages the Android build number remotely.

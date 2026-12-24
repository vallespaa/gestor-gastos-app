# Gestor de Gastos

Personal expense/income tracker for mobile (Expo 53 / React Native 0.79, plain JavaScript, no TypeScript). The UI is in Spanish. Data lives on-device in AsyncStorage; there is no backend.

## Commands
- `npm start` / `npm run android|ios|web` — dev server (`web` serves on `http://localhost:8081`)
- `npm run check` — **run before declaring any work done**: ESLint (Prettier enforced as an error) + Jest. CI runs the same command.
- `npm test` — Jest only (`jest-expo`, AsyncStorage mocked in `jest.setup.js`, time zone fixed to Madrid in `jest.globalSetup.js`; tests live in `__tests__/`, in-memory repositories for use-case tests in `__tests__/helpers/`)
- `npm run e2e` — Maestro flows (`.maestro/`) in Expo Go on the Android emulator; about 10 minutes, not in CI. Use the `probar-app` skill.
- `npm run lint` / `npm run lint:fix` — ESLint alone
- No build script. Builds go through EAS (`eas.json`); never run `eas` commands without asking.

## Workflow
- Work on a branch (`feature/…`, `enhancement/…`, `refactor/…`, `chore/…`), commit as you go, and open a PR instead of committing to `master`. Don't push or open PRs without asking.
- For logic in `app/` (entities, use cases, repositories) write or update a Jest test; reproduce a bug with a failing test before fixing it.
- For UI changes, run `npm run web` and check the flow in the browser (Playwright MCP, Firefox). Web is not native: the date picker (`@react-native-community/datetimepicker`), document picker, sharing, file system, gestures and safe areas can differ or not work. Check native behavior with `npm run e2e` (skill `probar-app`), and state in the PR what still needs a device/beta check.
- Ask before changing the shape of stored data (there are no migrations), adding a dependency, or touching `eas.json`/`app.config.js`.
- When you finish a feature or fix, re-read this file and `docs/ARCHITECTURE.md`; correct anything that became stale or add what a newcomer would trip over. Keep this file short.

## MCP servers (`.mcp.json`)
- `playwright` — drives Firefox to check the web build.
- `context7` — up-to-date docs for React Navigation 7, Reanimated 3, date-fns 4, etc. Use it before relying on memory of a library API.

## Architecture
Layers: `ui/` → `app/application` (one use case per file) → `app/domain` ← `app/data` (AsyncStorage repositories). Details and a "how to add a feature" checklist: @docs/ARCHITECTURE.md

Non-obvious bits:
- Contexts in `shared/context/` hold module-level repository singletons, pass them into use cases (`createX(repo, data)`), then reload the whole list. Provider nesting order in `App.js` matters.
- Each repository stores one JSON array under one key and rewrites it on every change. There are no migrations, so keep reads of old stored shapes working when changing an entity.
- Form screens pair `useXForm` with `useXFormHeader` hooks.

`docs/behavior/` says, in Spanish, what the app does and why, one file per area; the PR that changes that behavior updates it.

## Gotchas
- **Excel import/export was removed on purpose** (`xlsx` vulnerability). Don't reinstall `xlsx`; `__tests__/dependencies.test.js` fails if it comes back. `expo-document-picker`, `expo-sharing` and `expo-file-system` remain in `package.json` but are currently unused.
- Spanish everywhere user-facing, including domain enums (`'INGRESOS'`/`'GASTOS'`). There is no i18n layer; keep new strings in Spanish.
- Use the tokens in `shared/styles/global.js` (`COLORS`, `SPACING`, …) rather than literals.
- `FEEDBACK_EMAIL` comes from `.env` (see `.env.example`) via `app.config.js`.
- Known bugs and inconsistencies are tracked in @docs/KNOWN_ISSUES.md. Check there before "fixing" something odd, and update it when you fix an entry.

## Git
English, short, imperative commit messages, optionally with a Conventional Commits prefix (`fix:`, `chore:`, `docs:`). `docs/ROADMAP.md` holds planned work.

## Releases
- Don't edit `docs/CHANGELOG.md` or the version in feature PRs. For user-visible changes, add a Spanish `Changelog:` line to the PR description (see `.github/pull_request_template.md`).
- `/release` drafts the changelog from those lines, bumps the version and opens a release PR. After it is merged, pushing the `vX.Y.Z` tag runs `.github/workflows/release.yml`: checks, an Android APK on EAS (profile `preview`) and a GitHub release. It needs the `EXPO_TOKEN` repository secret.
- The version lives only in `package.json`; `app.config.js` reads it. EAS manages the Android build number remotely.

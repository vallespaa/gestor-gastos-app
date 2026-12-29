---
name: probar-app
description: Test the app on a real Android (emulator + Expo Go) with Maestro - run the existing flows, write new ones and read their results. Use before opening any PR, to know which Android flows it needs (most need none), after changing a dependency, Expo or a flow, to investigate native behavior (Alert, gestures, native pickers), or when asked to test the app, run the e2e tests or check something on a device.
---

# Probar la app en Android

`npm run e2e` runs the flows in `.maestro/` against this checkout. It starts the emulator and Metro if needed, empties the app's data before each flow, and at the end stops only what it started.

```bash
npm run e2e                    # all flows, about 35 minutes
npm run e2e:status             # last good nightly run, and whether it is red
npm run e2e -- gasto filtro    # only these
npm run e2e -- --keep gasto    # leave the emulator and Metro running, to explore
npm run e2e -- --apk app.apk   # the flows on that APK (all, or add their names)
npm run e2e -- --apk new.apk --update-from old.apk    # only the update test
```

Run it in the background: it takes longer than a normal command timeout. Exit code 0 means everything passed, 1 that a flow failed, 2 that the setup failed (the message says why).

## On an APK

`--apk` runs the same flows on an APK, without Expo Go, Metro or root. **It uninstalls the app from the device and deletes its data**, before and after, and says it first. Like every run, it only uses the `gestor` emulator unless `ANDROID_SERIAL` chooses another device; on one of those that already has the app, it waits 10 seconds so that you can stop it.

**The update test** (`--update-from`) installs the old APK, adds an expense, installs the new one over it, and checks that it opens and the expense is still there. Both need the same signature. If a version does not keep the earlier data on purpose, its PR changes what `.maestro/actualizar/despues.yaml` expects.

To build and test an APK of a branch on GitHub, without EAS:

```bash
gh workflow run test-apk.yml --ref <branch>
```

It leaves the file in the `apk-prueba` artifact. It only works on an emulator (`x86_64`), and it is signed with a public test key, so it cannot replace the published app. When a version is published, `release.yml` runs the flows and the update test on the APK of the draft (see the `release` skill).

## Never with the tests

Do not run Jest, `npm run check` or `git push` (which runs it) while the emulator is on: they compete for the machine and the tests time out. `git push` stops if it finds one.

1. While coding: the tests of what you change, with the emulator off.
2. If you run a flow on the emulator, wait for it to end.
3. To deliver: commit and `git push`, with the emulator off. It runs the whole check and can take more than a minute. After `--keep`, turn the emulator off first with `adb emu kill`.

## Flows

| Flow | Checks |
|---|---|
| `gasto` | An expense of 12,50 reaches the balance and the account, and survives a restart. In the list and in the summary it only checks what a screen reader gets from its row, which is built apart from the amount shown |
| `gasto-invalido` | Saving with no amount shows the native alert and stores nothing |
| `transferencia` | A transfer of 10,25 moves money and keeps the total |
| `detalle` | A touch outside the detail of a transaction closes it without saving. A transaction edited and deleted from its detail, after cancelling once, closes it, and both changes survive a restart |
| `detalle-transferencia` | A transfer edited (amount and accounts) and deleted from its detail; back closes it without saving. With the keyboard open, one tap deletes or updates, and cancelling the deletion keeps what was typed |
| `detalle-ajuste` | An adjustment changed to a negative amount and deleted from its detail; 0 shows the native alert |
| `borrar-cuenta` | An account is deleted with its movements, keeping the balance of the others, or after moving them; back cancels, and both survive a restart |
| `doble-pulsacion` | A color and an icon chosen by their names. Double taps on save and delete in an account and a category do it once, and cancelling the question unlocks the form. The second tap arrives after the button is disabled, so the instant lock is only proved in `pressTwice.test.js` |
| `importes` | A balance typed as `1.234,56` is saved as such, and `1.234` shows the native alert and stores nothing |
| `fecha` | An expense added with the day 15 of last year, and moved to another day from its detail: back or a touch outside closes only the calendar and keeps what was typed, and both days survive a restart |
| `tema` | «Oscuro» stays chosen in Ajustes after a restart, whatever the theme of the emulator. It does not check any color |
| `filtro` | Swiping the chips does not open the drawer; the filter resets on restart |

## Which flows a PR needs

**By default, none.** A screen, a common component, a calculation or a change to the stored data is merged with Jest, the CI and the review, and the nightly run tests it on `master`. There are two exceptions, and if both apply, both count:

1. **What the app is built with: all the flows.** This is Expo, the `dependencies` of `package.json` and what they bring to `package-lock.json`, `app.config.js`, and the configuration of Babel or Metro. Adding, updating and removing count the same. Development tools (`devDependencies`) and the version number need none.
2. **A new or changed flow: only that flow.** For a file in `.maestro/comun/`, one flow that uses it; for `scripts/e2e.sh`, `gasto`. The nightly run checks the rest, except `.maestro/actualizar/`: that one needs the update test.

You can still run any flow to investigate, or because the spec asks for it.

### All the flows: on GitHub

Once, when the code is closed (if someone reviews it first, after that review) and the branch is pushed. For exception 1, start it without asking; for any other reason, ask first. Pushing follows the rule in `CLAUDE.md`.

```bash
gh workflow run nightly.yml --ref <branch>
gh run list --workflow nightly.yml --branch <branch> --limit 1   # its number
gh run view <number> --json headSha,conclusion,url               # when it ends
```

It takes about 25 minutes and leaves the PC free. It tests the last pushed commit: check that `headSha` is the one you mean. If the run is green, every flow passed. On a branch it opens and closes no notice. `npm run e2e:status` only looks at `master`. If it is red, see "When a flow fails": the screenshots are in the `resultados` artifact.

It also covers exception 2 on that commit.

### One flow: on the emulator

`npm run e2e -- <flow>`, on committed code.

### If something changes afterwards

Repeat them only if a later commit changes something that reaches the app or a flow, not for tests or documents: see `git diff --no-renames --name-only <tested commit> HEAD`.

These never reach the app: `docs/` and other `.md`, `__tests__/`, `evals/`, `.claude/`, `.github/`, `.githooks/`, `.mcp.json`, `.gitignore`, `.env.example`, `jest.*`, `eslint.config.js`, `scripts/nightly.js`, and scripts, Jest and ESLint in `package.json` or the lock. `.maestro/` and `scripts/e2e.sh` are not in this list.

## What each flow covers

To know what the nightly run will check of a change, and what nobody will. It does not say what to run before merging.

| Changed file | Flows that cover it | Not in any flow |
|---|---|---|
| `ui/features/overview/`, except `FloatingAddButton.js` | `gasto`, `gasto-invalido` | Any period but `Mes`, changing the date, income, the chart, and the visible amount and the percentage bar of each category |
| `ui/features/add/` | `gasto`, `gasto-invalido`, `fecha` | Income, note, operations on the keypad |
| `ui/features/transactions/` | `gasto`, `detalle`, `detalle-transferencia`, `detalle-ajuste`, `filtro`, `borrar-cuenta`, `fecha` | Visible amount in the row of a transaction, date in the detail of a transfer or an adjustment, note in any detail, category of a transaction, account of a transaction or an adjustment, adding from `Lista`, movements without an account or category |
| `ui/features/accounts/` | `borrar-cuenta`, `doble-pulsacion`, `importes`, `transferencia` | A `TOTAL:` other than 0, renaming an account, repeated or empty name, movements without an account |
| `ui/features/transfers/` | `transferencia` | Date, note, warnings |
| `ui/features/categories/` | `doble-pulsacion` | Editing, saving the color and the icon, income, deleting one in use |
| `ui/features/settings/` | `doble-pulsacion`, `tema` | Sending feedback, version |
| The theme: `shared/context/ThemeContext.js`, `app/domain/theme.js`, `app/application/getTheme.js` and `updateTheme.js` | `tema`, and those of the common files | Every color, following the phone, a failed save |
| Stored data: `app/data/`, and any change elsewhere to what is written | All | Notice of a failed load |
| The calendar: `ui/components/CalendarModal.js`, `ui/components/DateSelector.js`, `shared/utils/calendar.js` | `fecha`, and those of the common files | «Hoy», the font size and the language of the phone |
| Common files: `App.js`, `index.js`, the rest of `app/`, `shared/`, `ui/components/`, `ui/hooks/`, `ui/utils/`, `ui/navigation/`, `ui/features/overview/components/FloatingAddButton.js` | `gasto`, `detalle`, `transferencia` and those of the screens that use it | Notice of a failed load |
| Dependencies in `package.json` and `package-lock.json`, `app.config.js` | All | Icon, splash and, until a version is published, the real build |
| `eas.json`, `assets/` | None at night: Expo Go does not use them. All of them on the APK of a version, before it is published | Icon and splash |
| `.maestro/actualizar/` | None: the update test, when a version is published | |

- A flow is listed for a zone if it checks something that the zone computes or shows, even if its aim is another, unless the flows already listed check the same. `transferencia` is the only one that checks the number of `TOTAL:`, and `borrar-cuenta` the only one that proves the amount in the row of an adjustment.
- A PR that adds a flow or a folder updates this table.

### What counts as common

It matters while the nightly run is red. Common is the row "Common files", the rows of the theme and the calendar, and `app/data/`.

**Exception:** a common file outside `app/data/` and `app/domain/` counts as the zones that use the new code if it only adds whole functions, constants or exports (and their imports) that no existing common code runs. A line added inside an existing function does not qualify. If anything common uses the new code, or in doubt, it counts as common.

## The nightly run

`.github/workflows/nightly.yml` runs all the flows on `master` each night, on GitHub's machines (about 25 minutes), if it has changed since the last complete run. If a flow fails, or the run cannot be done, it opens an issue with the flows, the screenshots and the PRs since the last good run. It opens no other until a run is good, and that one closes it.

- `npm run e2e:status` gives the last good run and its commit, and exits with 1 if the last one is red (it says `EN ROJO`) or there is no run yet. Look there and not at the list of runs in GitHub: a night with nothing to test is green too. If GitHub skips a night there is no notice, only an older date.
- **While it is red, fixing it comes before starting other tasks, and no PR that touches something common is merged**, except the one that fixes it. Before opening a PR that touches something common, run the command and put its output in the description.
- To try again on `master`, use the button (`workflow_dispatch`). "Re-run" repeats the commit of that run, not the current one.

## Before opening the PR

1. If the change adds behavior a user can see, add or extend a flow.
2. Run the flows it needs, if any (see "Which flows a PR needs").
3. In the PR, say which rule applies: none, or which exception.
   - **Flows needed:** the result. For all of them, the link to the run and the tested commit; for a single one, its output and the commit. If something changed since, list the files.
   - **None needed:** which flows of the table will check the change at night, and what no flow checks (last column). A change that does not reach the app only says so.
4. Tick "Dispositivo / build de prueba" only for what a flow or a device really checked.

`/release` needs all the flows to pass on the code that is published. If one finds a bug that the table did not lead to, correct the table.

## When a flow fails

1. Read `e2e-results/<flow>/salida.txt`, then **look at the screenshot** of the failed step in the same folder. The accessibility tree can say something is visible while another layer covers it.
2. Decide which it is: a bug in the app, a flow that is out of date, or the environment (slow machine, Expo Go).
3. Fix the cause. Do not delete an assertion, make it `optional` or raise a timeout just to get a pass. If the app is wrong, report it as a bug.

## Writing a flow

- Copy a short one, such as `gasto-invalido.yaml`. Start with `runFlow: comun/abrir-limpia.yaml` and reuse the rest of `comun/`.
- Find elements by visible text or `accessibilityLabel`. Use `testID` only when the text is repeated or changes. Never use coordinates: if a button has no name, give it one in Spanish.
- Texts are regular expressions that must match the whole text: escape `.`, `(` and `)`. Amounts use a dot in balances (`-12\.50€`) and a comma in the keypad.
- Check the result (balance, list, stored data after `comun/reabrir.yaml`), not only that a screen opened.
- Prove that a new flow can fail: break the code on purpose, see it fail, and restore it.

## Limits

- By default, and each night, it runs in Expo Go without developer mode, not in the APK that is released.
- On the APK, the flows check that the release build installs, opens and does the same as in Expo Go, with its own native libraries, and that it keeps the data of the earlier version. Only for `x86_64`: a phone runs the `arm64-v8a` part of the same file. The icon, the splash screen, how the start-up looks, permissions, and how it goes on a real phone are still only seen on one.
- In Expo Go, emptying the data needs root, so it only works on the `gestor` emulator, not on a phone. An APK does not need it.
- Without developer mode, Expo Go caches the app code. The script clears that cache once per run, so run it again after every code change; with `--keep`, the app that stays open does not pick up edits.
- One run at a time per machine, and memory is tight: do not start a second emulator.
- During a run, animations and system error dialogs are off, so the flows do not check them. They are restored at the end, except with `--keep`.

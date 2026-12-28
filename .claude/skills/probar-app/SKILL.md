---
name: probar-app
description: Test the app on a real Android (emulator + Expo Go) with Maestro - run the existing flows, write new ones and read their results. Use after changing anything in ui/, when a change depends on native behavior (Alert, gestures, native pickers), or when asked to test the app, run the e2e tests or check something on a device.
---

# Probar la app en Android

`npm run e2e` runs the flows in `.maestro/` against this checkout. It starts the emulator and Metro if needed, empties the app's data before each flow, and at the end stops only what it started.

```bash
npm run e2e                    # all flows, about 35 minutes
npm run e2e:status             # last good nightly run, and whether it is red
npm run e2e -- gasto filtro    # only these
npm run e2e -- --keep gasto    # leave the emulator and Metro running, to explore
```

Run it in the background: it takes longer than a normal command timeout. Exit code 0 means everything passed, 1 that a flow failed, 2 that the setup failed (the message says why).

## Never with the tests

Do not run Jest, `npm run check` or `git push` (which runs it) while the emulator is on: they compete for the machine and the tests time out. `git push` stops if it finds one.

1. While coding: the tests of what you change, with the emulator off.
2. After changing the app: the flows it needs (see below), and wait for them to end.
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

## Which flows to run

Commit first: the command below does not see uncommitted or new files, and the flows should test what is delivered. Then look up every file the PR changes (`git diff --name-only origin/master...`) and run all the flows that come out, together.

| Changed file | Flows | Not in any flow |
|---|---|---|
| `ui/features/overview/`, except `FloatingAddButton.js` | `gasto`, `gasto-invalido` | Any period but `Mes`, changing the date, income, the chart, and the visible amount and the percentage bar of each category |
| `ui/features/add/` | `gasto`, `gasto-invalido`, `fecha` | Income, note, operations on the keypad |
| `ui/features/transactions/` | `gasto`, `detalle`, `detalle-transferencia`, `detalle-ajuste`, `filtro`, `borrar-cuenta`, `fecha` | Visible amount in the row of a transaction, date in the detail of a transfer or an adjustment, note in any detail, category of a transaction, account of a transaction or an adjustment, adding from `Lista`, movements without an account or category |
| `ui/features/accounts/` | `borrar-cuenta`, `doble-pulsacion`, `importes`, `transferencia` | A `TOTAL:` other than 0, renaming an account, repeated or empty name, movements without an account |
| `ui/features/transfers/` | `transferencia` | Date, note, warnings |
| `ui/features/categories/` | `doble-pulsacion` | Editing, saving the color and the icon, income, deleting one in use |
| `ui/features/settings/` | `doble-pulsacion`, `tema` | Sending feedback, version |
| The theme: `shared/context/ThemeContext.js`, `app/domain/theme.js`, `app/application/getTheme.js` and `updateTheme.js` | `tema`, and those of the common row | Every color, following the phone, a failed save |
| `.maestro/<flow>.yaml`, new or changed | That flow | |
| `.maestro/comun/` | The flows that use the changed file | |
| Stored data: `app/data/` | All | Notice of a failed load |
| The calendar: `ui/components/CalendarModal.js`, `ui/components/DateSelector.js`, `shared/utils/calendar.js` | `fecha`, and those of the common row | «Hoy», the font size and the language of the phone |
| Common: `App.js`, `index.js`, the rest of `app/`, `shared/`, `ui/components/`, `ui/hooks/`, `ui/utils/`, `ui/navigation/`, `ui/features/overview/components/FloatingAddButton.js` | `gasto`, `detalle`, `transferencia` and those of the screens that the PR means to change | Notice of a failed load |
| Setup: `app.config.js`, `eas.json`, `assets/`, dependencies in `package.json` or `package-lock.json`, `scripts/e2e.sh` | All | Icon, splash and the real build |
| Never in the app: `docs/` and other `.md`, `__tests__/`, `evals/`, `.claude/`, `.github/`, `.githooks/`, `.mcp.json`, `.gitignore`, `.env.example`, `jest.*`, `eslint.config.js`, `scripts/nightly.js`, and scripts, Jest and ESLint in `package.json` or the lock | None | |
| Anything else | All | |

- **Exception:** a common file outside `app/data/` and `app/domain/` counts as the zones that use the new code if it only adds whole functions, constants or exports (and their imports) that no existing common code runs. A line added inside an existing function does not qualify. If anything common uses the new code, or in doubt, it counts as common.
- A flow is listed for a zone if it checks something that the zone computes or shows, even if its aim is another, unless the flows already listed check the same. `transferencia` is the only one that checks the number of `TOTAL:`, and `borrar-cuenta` the only one that proves the amount in the row of an adjustment.
- **How the data is stored:** a change outside `app/data/` that alters what is written, such as the fields of an entity in `app/domain/entities/`, also needs all.
- For a common change, the PR names the screens it means to change. The nightly run covers the rest.
- A PR that adds a flow or a folder updates this table.

## The nightly run

`.github/workflows/nightly.yml` runs all the flows on `master` each night, on GitHub's machines (about 25 minutes), if it has changed since the last complete run. If a flow fails, or the run cannot be done, it opens an issue with the flows, the screenshots and the PRs since the last good run. It opens no other until a run is good, and that one closes it.

- `npm run e2e:status` gives the last good run and its commit, and exits with 1 if the last one is red (it says `EN ROJO`) or there is no run yet. Look there and not at the list of runs in GitHub: a night with nothing to test is green too. If GitHub skips a night there is no notice, only an older date.
- **While it is red, no PR that touches something common is merged**, except the one that fixes it. Before opening one of those PRs, run the command and put its output in the description.
- To try again, use the button (`workflow_dispatch`) on `master`. "Re-run" repeats the commit of that run, not the current one.

## Before opening the PR

1. If the change adds behavior a user can see, add or extend a flow.
2. Run the flows of the table once, when the code is closed: if someone reviews it first, after that review. If something changes afterwards, apply the table and the rules under it only to the files changed since the tested commit (`git diff --no-renames --name-only <commit> HEAD`, which gives both paths of a moved file) and run those flows again. The other results still count.
3. In the PR, say which flows ran and their result, which did not and why. If some ran on an earlier commit, name it and list the files changed since. If the PR changes something in the last column, say how it was checked or that it is unchecked on Android. Tick "Dispositivo / build de prueba" only for what a flow really checked.

`/release` needs all the flows to pass on the code that is published. If one finds a bug that a PR missed, correct the table.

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

- It runs in Expo Go without developer mode, not in the APK that is released. Icon, splash, permissions and the real build still need a device.
- Emptying the data needs root, so for now it only works on the `gestor` emulator, not on a phone.
- Without developer mode, Expo Go caches the app code. The script clears that cache once per run, so run it again after every code change; with `--keep`, the app that stays open does not pick up edits.
- One run at a time per machine, and memory is tight: do not start a second emulator.
- During a run, animations and system error dialogs are off, so the flows do not check them. They are restored at the end, except with `--keep`.

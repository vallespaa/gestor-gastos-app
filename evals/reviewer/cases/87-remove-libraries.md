chore: remove the libraries the app no longer uses

## What changes

Removes five libraries that no file of the app or its tests imports: `expo-document-picker`, `expo-sharing`, `expo-file-system`, `uuid` and `@react-native-masked-view/masked-view`. There will be less to update in #75. Nothing changes for the user.

`CLAUDE.md` no longer says that three of them remain unused.

Closes #82

Changelog: —

### An extra step in the lockfile

`npm uninstall` alone does not give this `package-lock.json`. `@react-navigation/elements` accepts `masked-view` as an optional peer, so npm keeps its entry, marked `optional` and `peer`, and `npm ci` would still install it. I deleted that entry by hand and ran `npm install --package-lock-only`, which did not add it back. `npm audit fix` was not run.

Comparison of every package in the two locks, before and after:

```
REMOVED node_modules/@react-native-masked-view/masked-view 0.3.2
REMOVED node_modules/expo-document-picker 13.1.6
REMOVED node_modules/expo-sharing 13.1.5
REMOVED node_modules/uuid 11.1.0
```

Nothing was added and no version changed. `expo-file-system` 18.1.11 stays in the lock because `expo` needs it, and `uuid` 7.0.3 because `xcode` does.

## How it was tested

- [x] `npm run check`
- [x] Web (`npm run web`)
- [ ] Dispositivo / build de prueba

| Criterion | Evidence | Result |
|---|---|---|
| The five libraries are not in `package.json`, and the lock is updated | The diff, and `npm ci` accepts the lock | Met |
| No other library is added, removed or changes version | Comparison of the two locks, above | Met |
| `CLAUDE.md` no longer mentions the three unused libraries | The diff | Met |
| `npm run check` passes, and `expo-doctor` reports nothing new | Output below | Met |
| The web version opens | Manual check in Firefox: `Mes` and `Añadir`, no console errors | Met |

`npm run check`:

```
Test Suites: 57 passed, 57 total
Tests:       1462 passed, 1462 total
```

`npx expo-doctor` fails 2 of 18 checks, and `master` fails 3. The two that remain are the same as on `master`: the versions of `@expo/metro-config`, `expo` and `react-native`, which belong to #75. The one that is gone named `masked-view` and `uuid`.

`npm run e2e:status`:

```
Última pasada buena: 6edb04d, 2026-12-28T08:46:09Z, https://github.com/vallespaa/gestor-gastos-app/actions/runs/52255928589
```

Android flows: none ran. All of them are left for the nightly run on `master`.

### Not checked

- **iOS.** React Navigation uses `masked-view` there for the label of the back button. Without the library it draws the label without a mask. I read this in its code and did not see it on a device.
- **The APK.** It should no longer include the native code of `expo-document-picker`, `expo-sharing` and `masked-view`. #36 will test it.

### Decided on my own

- No new test: there is no logic to test, and a list of removed names would only repeat `package.json`.
- `docs/behavior/` does not change, because the behavior does not.

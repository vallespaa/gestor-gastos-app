# Architecture

Clean-architecture layout in plain JavaScript.

```
ui/ (screens, components, hooks)
 └─ shared/context/ (React Context providers)
     └─ app/application/ (use cases)
         ├─ app/domain/entities, repositories (abstract)
         └─ app/data/ (AsyncStorage implementations)
```

## Directory map
- `App.js`, `index.js` — entry; providers nest `ThemeProvider` → `FinancialProvider` → `AccountsProvider` → `CategoriesProvider` → `NavigationContainer`.
- `app/domain/entities/` — `Account`, `Adjustment`, `Category`, `Transaction`, `Transfer` (classes with `isValid()` for what each one knows by itself, and `isIncome()`/`isExpense()` on transactions).
- `app/domain/validation/` — rules for accounts and categories, including the unique name, which needs the stored list.
- `app/domain/movements/` — the balance of an account, and what happens to its movements when it is deleted (`moveMovements`, `removeMovements`). `orphanMovements.js` applies the same rules to the movements without an account, as if they all belonged to one deleted account. Its inner id is a `Symbol` and is never stored.
- `app/domain/errors/` — `ValidationError` and `DeletionBlockedError`, whose Spanish message the forms show as is, and `DeletionOutdatedError`, which makes the form ask again; any other error gets a generic warning.
- `app/domain/repositories/` — abstract classes that throw "not implemented".
- `app/domain/theme.js` — the three options of «Apariencia». `ThemeAsyncStorageRepository` keeps the chosen one as plain text, not JSON.
- `app/data/<entity>/` — `*AsyncStorageRepository.js`; accounts and categories also have `Default*`/`Static*` seed data.
- `app/application/` — `createX`, `getAllX`, `updateX`, `deleteX`, one per file. Transfers are grouped in `TransferUseCases.js`.
- `shared/context/` — `FinancialContext` (transactions, transfers, adjustments, balances), `AccountsContext`, `CategoriesContext`. `useStoredList` is the list and load status they share.
- `shared/styles/global.js` — design tokens, with the colors in `LIGHT_COLORS` and `DARK_COLORS` (see [Colors](#colors)). `shared/styles/category.js` — the icon and the border on the color of a category. `shared/constants/constants.js` — category icons (Ionicons) and color palette.
- `shared/utils/calendar.js` — the weeks of a month, and changing the day of a date without its time. Tested in three time zones (`__tests__/helpers/calendarCases.js`).
- `ui/navigation/` — `RootNavigator` (native stack) containing `DrawerNavigator` (initial route `Mes`, settings at the bottom).
- `ui/features/<feature>/` — screens plus their own `components/`, `hooks/`, `utils/`.
- `ui/components/`, `ui/hooks/` — shared UI pieces. `useSaveMovement` saves transactions, transfers and adjustments: optional question first, warnings and no double save. `DateSelector` opens `CalendarModal`, also over a detail. Every window uses `AppModal`, never the `Modal` of React Native: on Android that one goes under both bars and does not shrink for the keyboard. `AppModal` draws its `background` over the bars, starts the content below the top one and moves it above the keyboard; each window adds `useBottomSpace()` to its own padding, not the `bottom` of `useSafeAreaInsets`, which in Expo Go 58 includes the open keyboard. `useFormLock` is the lock that saving and deleting share in the account and category forms.
- `ui/features/transactions/` — the list and one detail per type of movement. `MovementDetailModal` is their window and buttons, and `useMovementDetail` saves, deletes and closes. The three stay mounted: the lock that stops saving another movement while one is saved lives in them. The rows carry an extra `source`; the use cases drop it by building the entity.
- `ui/features/overview/` — `useOverviewDate` is the date of each summary, and moves it when the day changes: on focus, on `AppState` changes and with a timer for midnight.
- `ui/features/accounts/` — `MovementsPanel` and `useMovementsQuestion` ask whether to move or delete some movements, and ask again if the data changed. Deleting an account and resolving the movements without one share them.
- `ui/features/transactions/utils/movementNames.js` — what a screen reader says for each row of the list.
- `ui/utils/askToDelete.js` — the native question before deleting; resolves with the first answer only.
- `docs/behavior/` — what the app does and why, in Spanish, one file per area.
- `.githooks/pre-push` — runs `npm run check` before each push. `npm ci` sets `core.hooksPath` for the whole repository, worktrees included; a branch without the file pushes with no check.
- `.maestro/`, `scripts/e2e.sh` — end-to-end flows on Android and the script that runs them (`npm run e2e`), in Expo Go or on an APK. The flows are the same: the script gives them `APP_ID` and `APP_URL`, and `comun/abrir.yaml` opens one or the other. `.maestro/actualizar/` is the update test, apart from the flows because the script installs the new APK in the middle.
- `.github/workflows/apk-flows.yml` — those flows, and the update test, on an APK built by another workflow: `release.yml` (on EAS, for each version tag) or `test-apk.yml` (on GitHub, from a branch, started by hand, with a public test key). `.github/actions/android-emulator` is the emulator that they share with the nightly run.
- `.github/workflows/nightly.yml`, `scripts/nightly.js` — all those flows on `master` each night, or on another branch when started by hand. The script decides whether to run, opens and closes the notice, and says whether a run counts to publish. The history is the one GitHub Actions keeps; the script finds the job and the step by name.

## Data flow of a mutation
1. A screen calls a context function, e.g. `addTransaction(data)`.
2. The context calls the use case with its repository singleton: `createTransaction(repo, data)`.
3. The use case builds the entity, validates it (`isValid()`, or `validateX` for accounts and categories, which also reads the stored list), then calls the repository.
4. The repository reads the JSON array from its AsyncStorage key, modifies it and writes it back.
5. The context reloads the full list and updates state.

Steps 1 to 4 are the write and step 5 is a read: `saveAndReload(write, ...reloads)` keeps them apart. If the write fails, the context function throws and nothing is read again: it is not saved. If it resolves, the change is saved, even when reading it back fails: that list goes to the error status and the function returns `{ reloaded: false }`. If a newer read of the list starts meanwhile, such as a retry, its result is the one that counts. Never catch the error of a write in a context, or lost data would look saved. A change to several lists passes all their reloads, with movements before accounts.

When the lists that change add up to a balance, use `saveAndReloadTogether`: it reads them at once and shows them in a single render, together with any other read that starts meanwhile. One by one, the screens would mix new and old lists.

Storage keys are one per entity, such as `'transactions'`, `'transfers'` and `'categories'`.

## Load status
Lists start empty and load later, and a load can fail. An empty list does not mean there is no data:
- Each context exposes `status` (`LOAD_STATUS`: loading, ready, error) and `retry`. Join the contexts a screen needs with `combineLoads(...)` and show `LoadNotice` until it is ready.
- `totalBalance` and `getAccountBalance()` are `null` until transactions, transfers and adjustments have all loaded.
- Never decide a write on a context list. `deleteAccount` and `deleteCategory` get the repositories they must check and read them at that moment.
- `getAccountDeletion` says what deleting an account would change, and gives the `version` of what it read. `deleteAccount` refuses to write if that version is no longer the stored one.
- `getOrphanMovements` and `resolveOrphanMovements` do the same for the movements without an account. `orphans` in `AccountsContext` is only for the notice, and is `null` until everything has loaded.
- `deleteAndReplaceMovements` writes accounts, transactions, transfers and adjustments in a single write, and `replaceMovements` the last three. On Android a failure cannot leave some changed and others not; on iOS and web it could (see [KNOWN_ISSUES.md](KNOWN_ISSUES.md)).

## Colors
A component gets its colors from `shared/context/ThemeContext.js`, so that they can change while it is open. Without a provider they are the light ones. What the user sees: [behavior/apariencia.md](behavior/apariencia.md).
- `ThemeProvider` reads the chosen theme, draws nothing until then (one second at most), and asks Android to follow it with `Appearance.setColorScheme`, for alerts and lists. `useTheme` gives the option, `isDark` and `chooseTheme`; only Ajustes and the navigation need it.
- `ui/navigation/navigationTheme.js` gives React Navigation its colors: headers and drawer.
- A new color goes in both palettes, and its pair with each background in `__tests__/contrast.test.js`.
- Styles with colors: `const useStyles = createThemedStyles((COLORS) => ({ … }))` at the end of the file, and `const styles = useStyles();` in the component. They are created once per theme. Without colors, use `StyleSheet.create`.
- A color outside the styles, such as in an icon: `const COLORS = useColors();`.
- Pick the name by use, not by how it looks: `background` and `surface` are both white, but one is a screen and the other a window over it. A mistake does not show in the light theme.
- Use `ThemedText` and `ThemedTextInput` from `ui/components/` instead of `Text` and `TextInput`: they always have a color. A `ThemedText` inside another does not inherit its color: say it again in its style.
- On the color of a category use `getOnCategoryColor` for the icon and `getCategoryBorder`: white cannot be read on some of them.
- A `Picker` needs `color`, `dropdownIconColor`, and a color and background in each `Picker.Item`.
- A header set with `navigation.setOptions` needs `COLORS` or `styles` in the dependencies of its effect, or it keeps the old colors.

ESLint rejects loose colors, the palettes in `ui/`, the `Text` of React Native and icons without a color. It misses a color name outside a `…color` property, such as `const c = 'white'`, or inside more than three conditions. `__tests__/screenColors.test.js` changes the colors of each screen and window while open: add new ones to `__tests__/helpers/scenes.js`. `__tests__/navigationColors.test.js` does the same with the real headers and drawer.

## Accessible names
What a screen reader says, in Spanish: [behavior/accesibilidad.md](behavior/accesibilidad.md). For a new control:
- Everything that can be pressed needs an `accessibilityRole`: `button`, `tab` (with `aria-selected`) or `radio` (with `aria-checked`). `Pressable` already says when it is disabled.
- Give it an `accessibilityLabel` if it has an icon, a symbol or several texts. With only a text, that text is its name.
- `ThemedTextInput` needs a `name`. TalkBack does not read the label of a field that has text or an example, so the component adds a hint, which it does read.
- The label of a `Picker` includes what is chosen (`Cuenta: Tarjeta`): with a label, TalkBack does not read what is inside.
- A row is one piece: `accessible`, or a `Pressable`, with a label. Maestro still finds the texts inside.
- Write amounts with `sayAmount` (`ui/utils/sayAmount.js`): a reader can skip the minus sign.
- `aria-hidden` is for what repeats something else, such as an icon beside a text, a chart or a preview. Never for a control.
- A new category color or icon needs its name in `shared/constants/constants.js`. The names are not stored.
- React Navigation names its buttons in English: see `DrawerNavigator`. Android names the back arrow, in the language of the phone.

`__tests__/accessibleNames.test.js` opens every screen and window and fails if a control has no name or role, or is hidden. Add new ones to `__tests__/helpers/scenes.js`, which `screenColors.test.js` uses too. `__tests__/navigationColors.test.js` checks the real headers and menu.

## Adding an entity or feature
1. Entity in `app/domain/entities/` and abstract repository in `app/domain/repositories/`.
2. AsyncStorage repository in `app/data/<entity>/`.
3. One use case per operation in `app/application/`.
4. Expose it through the matching context, or a new one added in `App.js`.
5. Screen under `ui/features/<feature>/`, with its [accessible names](#accessible-names) and with `useXForm` and `useXFormHeader` hooks, then register it in `RootNavigator`.
6. Style with the tokens in `shared/styles/global.js` and take the colors from the theme ([Colors](#colors)); user-facing strings in Spanish.
7. Run `npm run lint:fix`, and add a `Changelog:` line to the PR description.

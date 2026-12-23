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
- `App.js`, `index.js` — entry; providers nest `FinancialProvider` → `AccountsProvider` → `CategoriesProvider` → `NavigationContainer`.
- `app/domain/entities/` — `Account`, `Adjustment`, `Category`, `Transaction`, `Transfer` (classes with `isValid()` for what each one knows by itself, and `isIncome()`/`isExpense()` on transactions).
- `app/domain/validation/` — rules for accounts and categories, including the unique name, which needs the stored list. They throw `ValidationError` (`app/domain/errors/`), whose Spanish message the forms show as is; any other error gets a generic warning.
- `app/domain/repositories/` — abstract classes that throw "not implemented".
- `app/data/<entity>/` — `*AsyncStorageRepository.js`; accounts and categories also have `Default*`/`Static*` seed data.
- `app/application/` — `createX`, `getAllX`, `updateX`, `deleteX`, one per file. Transfers are grouped in `TransferUseCases.js`.
- `shared/context/` — `FinancialContext` (transactions, transfers, adjustments, balances), `AccountsContext`, `CategoriesContext`.
- `shared/styles/global.js` — design tokens. `shared/constants/constants.js` — category icons (Ionicons) and color palette.
- `ui/navigation/` — `RootNavigator` (native stack) containing `DrawerNavigator` (initial route `Mes`, settings at the bottom).
- `ui/features/<feature>/` — screens plus their own `components/`, `hooks/`, `utils/`.
- `ui/components/`, `ui/hooks/` — shared UI pieces.
- `.maestro/`, `scripts/e2e.sh` — end-to-end flows on Android and the script that runs them (`npm run e2e`).

## Data flow of a mutation
1. A screen calls a context function, e.g. `addTransaction(data)`.
2. The context calls the use case with its repository singleton: `createTransaction(repo, data)`.
3. The use case builds the entity, validates it (`isValid()`, or `validateX` for accounts and categories, which also reads the stored list), then calls the repository.
4. The repository reads the JSON array from its AsyncStorage key, modifies it and writes it back.
5. The context reloads the full list and updates state.

Storage keys are one per entity, such as `'transactions'`, `'transfers'` and `'categories'`.

## Adding an entity or feature
1. Entity in `app/domain/entities/` and abstract repository in `app/domain/repositories/`.
2. AsyncStorage repository in `app/data/<entity>/`.
3. One use case per operation in `app/application/`.
4. Expose it through the matching context, or a new one added in `App.js`.
5. Screen under `ui/features/<feature>/` with `useXForm` and `useXFormHeader` hooks, then register it in `RootNavigator`.
6. Style with the tokens in `shared/styles/global.js`; user-facing strings in Spanish.
7. Run `npm run lint:fix`, and add a `Changelog:` line to the PR description.

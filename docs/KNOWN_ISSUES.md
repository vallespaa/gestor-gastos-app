# Known issues

Found by reading the code (not by running the app). Remove an entry when it is fixed.

| Issue | Where | Notes |
|---|---|---|
| Repositories rewrite a whole array on each change | `app/data/*` | Concurrent writes could race. SQLite is on the roadmap. |
| Test coverage is partial | `__tests__/` | Covered: every use case in `app/application/` except `getAllTransfers` and `deleteTransfer` (accounts, categories, adjustments and transactions run on the in-memory repositories in `__tests__/helpers/`), the `Transaction` and `Transfer` entities, the transaction repository, the calculator (`shared/utils/calculator.js`), the transactions list (`buildSections`), saving in the account and category forms, and reading old data with the account, category and adjustment AsyncStorage repositories. With the real contexts over a slow or broken storage (`loadStates.test.js`, `deleteAccountAndCategory.test.js`): the load states of every screen, editing a balance, and deleting accounts and categories. Not covered: the rest of the UI, and editing and deleting transactions and transfers from it. Add tests alongside each fix or feature. |
| No `updateAdjustment` use case | `app/application/` | Adjustments can only be created, listed and deleted. Editing them is on the roadmap (0.7.0). |
| `AdjustmentRepository` does not declare `getAll()` | `app/domain/repositories/AdjustmentRepository.js` | `getAllAdjustments` calls it; the implementations add it on their own. |
| Updating an adjustment throws | `app/data/adjustments/AdjustmentAsyncStorageRepository.js` | `update()` reads `updatedAdjustments.id` instead of `updatedAdjustment.id`: `ReferenceError` when any adjustment is stored. Nothing calls it yet. |
| Pasting a balance with thousands separators gives a wrong number | `ui/features/accounts/components/BalanceInput.js` | `1.234,56` becomes `1.23456`: every comma turns into a dot and only the first dot is kept. |
| `Alert.alert` does nothing on web | `react-native-web`; `ui/features/{accounts,categories,add}/` | No warning or confirmation is shown, so the trash button of accounts and categories has no effect on web. Check those flows on a device, or replace `Alert.alert` from the browser while testing. |
| Deleting an account is not atomic on iOS or web | `app/data/accounts/AccountAsyncStorageRepository.js` | The account and its adjustments are saved with one `multiSet`. On Android that is one SQLite transaction. On iOS values over 1024 characters go to their own files, and on web they are two `localStorage` writes: stopping halfway could keep the account without its balance. Only the Android APK is released. |
| Unmounting `react-native-modal` crashes on Android | `ui/features/transactions/components/TransactionsList.js` | Version 13 calls `BackHandler.removeEventListener`, which React Native 0.79 no longer has. Keep `TransactionDetailModal` mounted until the package is updated. |
| A failed read after saving looks like a failed save | `shared/context/*` | The screens change to the load error, but the form still says it could not save, and repeating can duplicate the data (#31). |
| Movements without an account or category break the list | `TransactionsList.js` and its rows | Only data that was already orphaned; a list that has not loaded no longer causes it (#32). |

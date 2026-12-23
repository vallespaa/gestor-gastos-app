# Known issues

Found by reading the code (not by running the app). Remove an entry when it is fixed.

| Issue | Where | Notes |
|---|---|---|
| Repositories rewrite a whole array on each change | `app/data/*` | Concurrent writes could race. SQLite is on the roadmap. |
| Test coverage is partial | `__tests__/` | Covered: every use case in `app/application/` except `getAllTransfers` and `deleteTransfer` (accounts, categories, adjustments and transactions run on the in-memory repositories in `__tests__/helpers/`), the `Transaction` and `Transfer` entities, the transaction repository, the calculator (`shared/utils/calculator.js`), the transactions list (`buildSections`) and saving and deleting in the account form, saving in the category form, and reading old data with the account, category and adjustment AsyncStorage repositories. Not covered: writing with those three repositories, the rest of the UI and most of the contexts. Add tests alongside each fix or feature. |
| No `updateAdjustment` use case | `app/application/` | Adjustments can only be created, listed and deleted. Editing them is on the roadmap (0.7.0). |
| `AdjustmentRepository` does not declare `getAll()` | `app/domain/repositories/AdjustmentRepository.js` | `getAllAdjustments` calls it; the implementations add it on their own. |
| Updating an adjustment throws | `app/data/adjustments/AdjustmentAsyncStorageRepository.js` | `update()` reads `updatedAdjustments.id` instead of `updatedAdjustment.id`: `ReferenceError` when any adjustment is stored. Nothing calls it yet. |
| Pasting a balance with thousands separators gives a wrong number | `ui/features/accounts/components/BalanceInput.js` | `1.234,56` becomes `1.23456`: every comma turns into a dot and only the first dot is kept. |
| `Alert.alert` does nothing on web | `react-native-web`; `ui/features/{accounts,categories,add}/` | No warning or confirmation is shown, so the trash button of accounts and categories has no effect on web. Check those flows on a device, or replace `Alert.alert` from the browser while testing. |

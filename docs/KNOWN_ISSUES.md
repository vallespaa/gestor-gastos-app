# Known issues

Found by reading the code (not by running the app). Remove an entry when it is fixed.

| Issue | Where | Notes |
|---|---|---|
| Repositories rewrite a whole array on each change | `app/data/*` | Concurrent writes could race. SQLite is on the roadmap. |
| Test coverage is partial | `__tests__/` | Covered: every use case in `app/application/` except `getAllTransfers` and `deleteTransfer` (accounts, categories, adjustments and transactions run on the in-memory repositories in `__tests__/helpers/`), the `Transaction` and `Transfer` entities, the transaction repository, the calculator (`shared/utils/calculator.js`), the transactions list (`buildSections`) and deleting an account (`getAccountUsage` and `handleDelete` in `useAccountForm`). Not covered: the account, category and adjustment AsyncStorage repositories, the rest of the UI and most of the contexts. Add tests alongside each fix or feature. |
| Accounts, categories and adjustments are not validated | `app/domain/entities/{Account,Category,Adjustment}.js` and their create/update use cases | No `isValid()`, so an empty name, an unknown category type or a non-numeric adjustment amount is stored. Only the forms check the name. Expected behavior is in the skipped tests of `__tests__/{Account,Category,Adjustment}UseCases.test.js`; enable them with the fix. |
| No `updateAdjustment` use case | `app/application/` | Adjustments can only be created, listed and deleted. Editing them is on the roadmap (0.7.0). |
| `AdjustmentRepository` does not declare `getAll()` | `app/domain/repositories/AdjustmentRepository.js` | `getAllAdjustments` calls it; the implementations add it on their own. |
| Updating an adjustment throws | `app/data/adjustments/AdjustmentAsyncStorageRepository.js` | `update()` reads `updatedAdjustments.id` instead of `updatedAdjustment.id`: `ReferenceError` when any adjustment is stored. Nothing calls it yet. |
| `Alert.alert` does nothing on web | `react-native-web`; `ui/features/{accounts,categories,add}/` | No warning or confirmation is shown, so the trash button of accounts and categories has no effect on web. Check those flows on a device, or replace `Alert.alert` from the browser while testing. |

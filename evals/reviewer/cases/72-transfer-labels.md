fix: label the two accounts of a transfer

## What changes

In a transfer, «Cuenta de origen» and «Cuenta de destino» are now visible above each picker, when it is created and in its detail. Before, only a screen reader got those names, and the two pickers looked the same.

Changelog: Las transferencias indican cuál es la cuenta de origen y cuál la de destino.

### How

- `AccountPicker` already accepts `label`: it draws the text above the picker and uses it as its accessible name too, so the two cannot differ. The visible text is hidden from the screen reader, which already reads the name in the picker.
- The two screens pass `label` instead of `accessibilityLabel`. The `testID` of each picker does not change.
- Stored data, validation and dependencies do not change.

## How it was tested

- [x] `npm run check`
- [x] Web (`npm run web`): the texts, the accessible names, and a transfer saved with the right origin and destination
- [ ] Dispositivo / build de prueba

| Criterion | Evidence | Result |
|---|---|---|
| «Cuenta de origen» and «Cuenta de destino» are visible, also with the account chosen | `transferAccountLabels.test.js`, «each account has its label above, also once chosen» | Met |
| The screen reader does not read the name twice | «a screen reader finds each name only in its picker» | Met in the test; not heard with TalkBack |
| Each picker still shows and changes its own account | «each picker shows and changes its own account» | Met |

`npm run check`:

```
Test Suites: 39 passed, 39 total
Tests:       1170 passed, 1170 total
```

`npm run e2e:status`:

```
Última pasada buena: 71c1626, 2026-12-27T00:54:42Z, https://github.com/vallespaa/gestor-gastos-app/actions/runs/52032156698
```

Android flows: none ran. `transferencia` and `detalle-transferencia` are left for the nightly run on `master`. No flow checks that the labels can be seen: Maestro finds the accessible name even if the text is not visible.

### Not checked

- TalkBack, by listening to it.
- iOS.

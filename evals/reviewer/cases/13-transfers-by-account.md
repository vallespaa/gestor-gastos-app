fix: pass repository to getTransfersByAccount

## Qué cambia

`getTransfersByAccount` en `FinancialContext` llamaba al caso de uso sin el repositorio (`getTransfersByAccountUseCase(accountId)`), pero el caso de uso espera `(repository, accountId)`. Cualquier llamada fallaba con `TypeError: repository.getByAccount is not a function`. Ahora se le pasa `tfRepo`, igual que al resto de funciones de transferencias.

- Nuevo test `__tests__/TransfersByAccount.test.js`: cubre el caso de uso con el repositorio de AsyncStorage y la función del contexto (se llama al provider como función con `useState`/`useEffect` simulados, para no añadir dependencias de testing). El test se añadió primero en un commit aparte y fallaba antes del arreglo.
- Se elimina la entrada de `docs/KNOWN_ISSUES.md` y se actualiza la nota de cobertura de tests.

Hoy ninguna pantalla usa `getTransfersByAccount`, así que el fallo no era visible para el usuario.

Changelog: —

## Cómo se ha probado

- [x] `npm run check`
- [x] Web (`npm run web`): no aplica, no hay cambios de UI ni pantallas que usen la función
- [x] Dispositivo / build de prueba: no comprobado en dispositivo

fix: keep accounts that have transactions

## Qué cambia

Una cuenta con transacciones ya no se puede borrar: sale el aviso que ya existía y no se toca nada. Antes, `handleDelete` buscaba `tx.accountId`, pero las transacciones guardan la cuenta en `account`, así que la cuenta se borraba y los movimientos se quedaban sin ella.

La comprobación pasa a una función pura, `getAccountUsage`. No cambian los textos, el bloqueo por transferencias, el borrado de los ajustes ni la forma de los datos.

Changelog: Ya no se puede borrar una cuenta que tiene transacciones.

## Cómo se ha probado

- [x] `npm run check`
- [x] Web (`npx expo start --web --port 8082`, Playwright con Firefox, 360×740, con `Alert` sustituido)
- [ ] Dispositivo / build de prueba

**Test que reproduce el bug:** el commit 9df0fcb contiene solo el test. Sin el arreglo falla el caso de la transacción y pasan los otros cuatro.

**En web**, pulsando la papelera y mirando el almacenamiento antes y después:

| Cuenta | Resultado |
|---|---|
| Con una transacción | No se borra nada; aviso de transacciones |
| Con una transferencia (origen y destino) | No se borra nada; aviso de transferencias |
| Solo con ajustes | Se borran la cuenta y sus dos ajustes; el ajuste de otra cuenta sigue |

**Falta en dispositivo:** la confirmación y los avisos nativos, y la vuelta a Cuentas al pulsar OK tras borrar.

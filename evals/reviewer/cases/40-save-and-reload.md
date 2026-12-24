fix: tell a failed save from a failed read after saving

Closes #31

## Qué cambia

Guardar y volver a leer ya no son lo mismo. Si un cambio se guarda pero falla la lectura posterior, la app lo da por guardado y ofrece «Reintentar»; si falla la escritura, avisa siempre y deja la pantalla abierta. Además, «Añadir» y «Nueva transferencia» muestran el estado de carga, dos toques en «Agregar» guardan una sola transferencia y el resumen conserva el periodo al reintentar.

Changelog: La app ya no dice que un cambio no se ha guardado cuando solo ha fallado al volver a cargar los datos, y avisa si no se guarda una transferencia o la edición o el borrado de una transacción.

**Riesgo alto** según `REVIEW.md`: afecta a los ajustes, de los que salen los saldos.

## Plan

- **Escritura o lectura, según el paso.** `saveAndReload(write, ...reloads)` espera a `write()` sin capturar su error y solo después relee. Si lanza, no se ha guardado; si termina, está guardado, y `{ reloaded: false }` indica que falta verlo. `reload()` ya no lanza.
- **Test del error más grave** (dar por guardado algo perdido): `saveAndReload.test.js`, «… is never taken as saved». Con pantallas y contextos reales, hace fallar cada escritura de cada operación y exige que lo guardado no cambie, que salga el error y que se pueda repetir.
- **Paso más arriesgado:** los contextos.
- **Descartado:** un `ReloadError` (cada formulario tendría que acordarse de no tratarlo como fallo), actualizar la lista en memoria (enseñaría saldos no leídos) y reintentar la escritura (podría duplicar).
- **#32:** su escritura de varias claves irá en `write`, con todas las listas afectadas detrás y los movimientos antes que las cuentas.

## Criterios de aceptación

SR = `saveAndReload.test.js`, SW = `selectorsWithoutData.test.js`, LS = `loadStates.test.js`, OP = `overviewPeriod.test.js`.

| Criterio | Prueba | Resultado |
|---|---|---|
| **Se guarda y falla la relectura** | | |
| Ninguna operación dice que no se ha guardado | SR «… does not look like a failure» (11 operaciones) | Pasa |
| Termina como un guardado correcto | El mismo test: aviso de éxito o cierre | Pasa |
| Error con «Reintentar», y el cambio una sola vez | El mismo test. En web, a mano: gasto de 7 € con la lectura rota | Pasa |
| Aviso de «guardado, pero no cargado» en transacciones y transferencias | El mismo test, con el texto exacto | Pasa en Jest. En Android, sin comprobar: no se puede provocar el fallo |
| «Ahorro» con 20 €, en los tres casos | SR «creating saves both when the … cannot be read back» | Pasa |
| Nombre nuevo y de 100 a 150 €, en los tres casos | SR «editing saves both when the … cannot be read back» | Pasa |
| Borrar una cuenta con la lista detrás no la rompe | SR «does not break the list when reading back fails: …» | Pasa |
| Ningún saldo visible ni editable hasta releer | SR «editing saves both…», LS «are never partial…» e «is not possible when the … fail» | Pasa |
| **Falla la escritura** | | |
| Todas las operaciones avisan | SR «… is never taken as saved», «… is not taken as saved if the list cannot be read either» y, para el saldo, «… says that only the balance is missing…» | Pasa en Jest. En Android, sin comprobar: no se puede provocar el fallo |
| Sigue abierto con lo escrito, y al repetir se guarda una vez | Los dos primeros tests. Excepción aprobada: si solo falla el saldo, se vuelve atrás | Pasa |
| «…pero no su saldo…» solo si falla el ajuste | SR «… says that only the balance is missing when its write fails» y «… saves both when…» | Pasa |
| **Pantallas** | | |
| «Añadir» y «Nueva transferencia» indican carga o error | SW «adding … says that the … are loading», «… offers to retry when the … fail», «the account selector does not say there are none…». En web, el error, a mano | Pasa |
| Al cargar se puede elegir y se conserva lo escrito | Los mismos tests, con cantidad, fecha y nota | Pasa |
| Un fallo de los movimientos no impide añadir | SW «adding to … works when the … failed to load» | Pasa |
| El resumen conserva el periodo | OP «keeps the … that was open after retrying» (Día, Semana, Mes, Año). En web, Mes, a mano | Pasa |
| Dos pulsaciones guardan una transferencia | SR «saves a single transfer», «disables the button while the transfer is being saved», «creating a transfer cannot be repeated once it is saved». Doble clic en web, a mano | Pasa en Jest y web. En Android, sin comprobar: el doble toque de Maestro pasaba también sin el bloqueo |
| **En general** | | |
| Si todo va bien, todo sigue igual | SR «… ends as always»; los 6 flujos de Android | Pasa |
| Misma forma de los datos; se leen transacciones sin cuenta | LS «still reads transactions saved without an account»; `app/data` y las entidades no cambian | Pasa |
| Cada fallo tiene un test que falla sin el arreglo | Commit `test: reproduce saves…`: 42 tests fallan sobre el código anterior | Hecho |
| `ARCHITECTURE.md` y `KNOWN_ISSUES.md` | Revisión del diff | Hecho |

## Qué test falla al quitar cada protección

Quité cada una en una copia del repo y ejecuté los tests relacionados. Se muestra un test por protección.

| Protección | Test que falla |
|---|---|
| El error de escritura se propaga | `saveAndReload.test.js`: when writing fails creating a transaction is never taken as saved |
| No se relee hasta que termina la escritura | `saveAndReload.test.js`: when it is saved but reading it back fails creating a transaction does not look like a failure |
| Se releen todas las listas aunque falle una | `saveAndReload.test.js`: reads the accounts again even if reading the adjustments fails |
| Se indica que no se ha podido releer | `saveAndReload.test.js`: when it is saved but reading it back fails creating a transaction does not look like a failure |
| La relectura no lanza | `saveAndReload.test.js`: when it is saved but reading it back fails creating a transaction does not look like a failure |
| Una lectura fallida deja la lista en error | `saveAndReload.test.js`: when it is saved but reading it back fails creating a transaction does not look like a failure |
| Bloqueo inmediato al guardar | `saveAndReload.test.js`: pressing twice saves a single transfer |
| Botón desactivado al guardar una transferencia | `saveAndReload.test.js`: pressing twice creating a transfer cannot be repeated once it is saved |
| Un formulario guardado sigue bloqueado | `saveAndReload.test.js`: pressing twice creating a transaction cannot be repeated once it is saved |
| Aviso si falla la escritura | `saveAndReload.test.js`: when writing fails creating a transaction is never taken as saved |
| Si no se guarda, no se cierra | `saveAndReload.test.js`: when writing fails creating a transaction is never taken as saved |
| No se cierra otra transacción | `saveAndReload.test.js`: does not close another transaction opened while saving the first |
| Detalle cerrándose: no edita | `saveAndReload.test.js`: pressing twice does nothing in the detail once it is closing |
| Detalle cerrándose: no borra | `saveAndReload.test.js`: pressing twice does nothing in the detail once it is closing |
| Se releen los ajustes antes que las cuentas | `deleteAccountAndCategory.test.js`: does not break the movements list when an account is deleted |
| Al borrar una cuenta se releen los ajustes | `saveAndReload.test.js`: when everything works deleting an account ends as always |
| Se ignora una lectura antigua que va bien | `loadStates.test.js`: reading again ignores an old read that ends after a newer one |
| Se ignora una lectura antigua que falla | `loadStates.test.js`: reading again ignores an old read that fails after a newer one went well |
| Saldo de cuenta nulo si faltan datos | `loadStates.test.js`: screens before their data loads accounts waits for the transfers |
| Saldo total nulo si faltan datos | `loadStates.test.js`: balances are null in the context when the transactions fail |
| Sin saldo real no se crea ajuste | `loadStates.test.js`: editing the balance drops a typed balance if the data is no longer available |
| Saldo oculto en el formulario si faltan datos | `loadStates.test.js`: editing the balance drops a typed balance if the data is no longer available |
| Se rechaza un saldo no válido | `useAccountFormSave.test.js`: useAccountForm handleSave: warnings warns about a wrong balance in a new account and writes nothing |
| Aviso de cuenta guardada sin su saldo | `useAccountFormSave.test.js`: useAccountForm handleSave: warnings keeps a new account when only its adjustment fails |
| No se crean ajustes de 0 | `loadStates.test.js`: editing the balance still lets rename when the movements are loading |
| Saldo no editable si faltan datos | `loadStates.test.js`: editing the balance waits for the transactions |
| No se borra una cuenta en uso | `AccountUseCases.test.js`: Account use cases refuses to delete an account with transactions |
| No se borra una cuenta sin poder comprobarla | `AccountUseCases.test.js`: Account use cases deletes nothing when the transactions cannot be read |
| No se borra una categoría en uso | `CategoryUseCases.test.js`: Category use cases refuses to delete a category with transactions |
| No se borra una categoría sin poder comprobarla | `CategoryUseCases.test.js`: Category use cases deletes nothing when the transactions cannot be read |
| La cuenta y sus ajustes, en una escritura | `deleteAccountAndCategory.test.js`: deleting an account that only has adjustments changes nothing when any of its writes fails |
| Validación al crear una transacción | `TransactionUseCases.test.js`: Transaction use cases rejects creating a transaction with a zero amount without writing |
| Validación al editar una transacción | `TransactionUseCases.test.js`: Transaction use cases rejects updating a transaction with a zero amount without writing |
| Validación al crear una transferencia | `Transfer.test.js`: Transfer use cases rejects an invalid transfer without writing |
| Validación al editar una transferencia | `Transfer.test.js`: Transfer use cases rejects an invalid transfer without writing |
| Validación al crear un ajuste | `AdjustmentUseCases.test.js`: Adjustment use cases rejects creating an adjustment with a string amount |
| Validación al crear una cuenta | `AccountUseCases.test.js`: Account use cases rejects creating an account with an empty name |
| Validación al editar una cuenta | `AccountUseCases.test.js`: Account use cases rejects updating an account to an empty name |
| Validación al crear una categoría | `CategoryUseCases.test.js`: Category use cases rejects creating a category with an empty name |
| Validación al editar una categoría | `CategoryUseCases.test.js`: Category use cases rejects updating a category with an empty name |
| `Transaction`: importe finito | `Transaction.test.js`: Transaction is invalid with a non-finite amount |
| `Transaction`: importe numero y finito | `TransactionUseCases.test.js`: Transaction use cases rejects creating a transaction with a string amount without writing |
| `Transaction`: importe > 0 | `TransactionUseCases.test.js`: Transaction use cases rejects creating a transaction with a zero amount without writing |
| `Transaction`: tipo | `Transaction.test.js`: Transaction is invalid with an unknown type |
| `Transaction`: categoria | `TransactionUseCases.test.js`: Transaction use cases rejects creating a transaction with no category without writing |
| `Transaction`: cuenta | `TransactionUseCases.test.js`: Transaction use cases rejects creating a transaction with no account without writing |
| `Transaction`: fecha | `TransactionUseCases.test.js`: Transaction use cases rejects creating a transaction with no date without writing |
| `Transfer`: importe finito | `Transfer.test.js`: Transfer is invalid with an infinite amount |
| `Transfer`: importe numero y finito | `Transfer.test.js`: Transfer is invalid with an infinite amount |
| `Transfer`: importe > 0 | `Transfer.test.js`: Transfer is invalid with a string or non-positive amount |
| `Transfer`: origen | `Transfer.test.js`: Transfer is invalid with no origin |
| `Transfer`: destino | `Transfer.test.js`: Transfer is invalid with no destination |
| `Transfer`: distintas | `Transfer.test.js`: Transfer is invalid when both accounts are the same |
| `Transfer`: fecha | `Transfer.test.js`: Transfer is invalid with no date |
| `Adjustment`: finito | `AdjustmentUseCases.test.js`: Adjustment use cases rejects creating an adjustment with a string amount |
| `Adjustment`: no 0 | `AdjustmentUseCases.test.js`: Adjustment use cases rejects creating an adjustment with a zero amount |
| `Adjustment`: cuenta | `AdjustmentUseCases.test.js`: Adjustment use cases rejects creating an adjustment with no account |
| `Adjustment`: fecha | `AdjustmentUseCases.test.js`: Adjustment use cases rejects creating an adjustment with no date |
| Formulario «Añadir»: importe | `formValidation.test.js`: a new transaction is refused with no amount |
| Formulario «Añadir»: categoria | `formValidation.test.js`: a new transaction is refused without a category |
| Formulario «Añadir»: cuenta | `formValidation.test.js`: a new transaction is refused without an account |
| Formulario de transferencia: importe | `formValidation.test.js`: a transfer is refused with no amount |
| Formulario de transferencia: cuentas | `formValidation.test.js`: a transfer is refused with no origin |
| Formulario de transferencia: distintas | `formValidation.test.js`: a transfer is refused with the same account twice |
| Detalle: importe | `formValidation.test.js`: updating a transaction is refused with text |
| Detalle: categoria | `formValidation.test.js`: updating a transaction is refused without its category |
| Detalle: cuenta | `formValidation.test.js`: updating a transaction is refused without its account |
| Cuenta en uso por: transacciones | `AccountUseCases.test.js`: Account use cases refuses to delete an account with transactions |
| Cuenta en uso por: transferencias | `AccountUseCases.test.js`: Account use cases refuses to delete an account with transfers from it |
| Calculadora: dividir por 0 | `calculator.test.js`: evaluateExpression returns null on division by zero |
| Calculadora: texto no numerico | `calculator.test.js`: evaluateExpression returns null for malformed input |

Sin test propio: `typeof amount === 'number'` en `Transaction` y `Transfer`. Es redundante, porque `Number.isFinite` ya rechaza todo lo que no es un número; quitando las dos sí fallan. No la he tocado.

## Decidido por mi cuenta

- Un formulario de transacción o transferencia ya guardado queda bloqueado mientras se cierra: durante la animación aún se podía pulsar.
- En el detalle, editar y borrar no pueden ir a la vez (editar podía deshacer el borrado), y al terminar no se cierra otra transacción abierta entretanto.
- En «Añadir», el aviso ocupa en una fila el hueco de las categorías, también si solo faltan las cuentas: el aviso normal tapaba la cantidad en pantallas pequeñas.
- Flujo nuevo `detalle`: editar y borrar una transacción en Android.

## Fuera de alcance: fallos anteriores que he visto y no toco

- **«Semana», aceptado por el dueño y con issue propio (#41).** Filtra los 7 días anteriores al momento en que se abrió, no la semana del título, así que un gasto recién añadido no aparece allí. Antes, «Reintentar» lo hacía aparecer al reiniciar el periodo; ahora el periodo se conserva y no. Anotado en `KNOWN_ISSUES.md`.
- A 360×640, las categorías ya tapan parte de la cantidad en «Añadir».
- En Android, el detalle no enseña el nombre de la categoría: su selector (`CategoryPicker.js`) es demasiado bajo.

## Cómo se ha probado

- [x] `npm run check`
- [x] Web (`npm run web`), en Firefox y en el puerto 8082
- [x] Dispositivo / build de prueba: `npm run e2e` en el emulador, con Expo Go

```
$ npm run e2e
  OK     borrar-cuenta (208 s)
  OK     detalle (211 s)
  OK     filtro (105 s)
  OK     gasto-invalido (43 s)
  OK     gasto (85 s)
  OK     transferencia (72 s)
exit 0

$ npm run e2e -- transferencia detalle   # repetidos sobre el último commit
  OK     transferencia (82 s)
  OK     detalle (205 s)
exit 0
```

El flujo `detalle` falla si el detalle no se cierra al guardar (comprobado rompiendo el código). Probé también un doble toque en `transferencia`, pero pasaba incluso sin el bloqueo, así que lo quité: **la doble pulsación no está demostrada en Android**, solo en Jest. En la primera ejecución el flujo aún llevaba ese doble toque.

**Sin comprobar:** los avisos de fallo en Android (los fallos de almacenamiento solo se provocan en Jest y, para leer, en web alterando `localStorage`), el APK, un móvil real e iOS. En web `Alert.alert` no muestra nada.

# Accepted spec (issue 31)
## Intención

Que un fallo al volver a leer los datos no haga creer que no se han guardado. Hoy, al repetir, se puede duplicar una transacción o perder el saldo inicial de una cuenta.

Segunda de las tres partes de #27. Se apoya en la primera (#30, hecha en el #38), que añadió el estado de error de carga.

## Situación actual

Comprobado en `1026bb1` con tests desechables: pantallas y contextos reales sobre el almacenamiento simulado de Jest, haciendo fallar una lectura o una escritura concreta. No se ha probado en Android ni en web.

**Causa común:** en los tres contextos (`shared/context/`), cada operación escribe y después relee la lista, y un fallo de cualquiera de los dos pasos llega al formulario como el mismo error. El #38 ya pone la lista en «error de carga» cuando falla la relectura; lo que sigue mal es lo que hace el formulario.

### Se guarda, pero falla la relectura

| Operación | Qué pasa hoy |
|---|---|
| Crear una transacción | «No se pudo guardar la transacción.» Al repetir hay dos |
| Crear una transferencia | Ningún aviso y el formulario sigue abierto. Al repetir hay dos |
| Editar o borrar una transacción | Ningún aviso y el detalle sigue abierto, con la lista en error detrás |
| Crear una cuenta con 20 € | «No se pudo crear la cuenta». Queda la cuenta sin su ajuste. Al repetir, «Ya existe una cuenta con ese nombre» |
| Cambiar a la vez el nombre y el saldo de una cuenta | «No se pudo actualizar la cuenta». El nombre se guarda y el saldo nuevo se pierde |
| Cambiar solo el saldo (falla la relectura de los ajustes) | «La cuenta se ha guardado, pero no su saldo…», aunque el ajuste sí está guardado |
| Borrar una cuenta | «No se pudo eliminar la cuenta», ya borrada. Pasa si falla la relectura de los ajustes o la de las cuentas |
| Crear, editar o borrar una categoría | «No se pudo crear / actualizar / eliminar la categoría», ya hecho. Al repetir la creación, «Ya existe una categoría de gastos con ese nombre» |

### Falla la escritura

- Crear una transacción, una cuenta o una categoría avisa.
- **Crear una transferencia y editar o borrar una transacción no avisan** (`TransferFormScreen.js`, `TransactionDetailModal.js`). No se pierde lo escrito.

### Otros casos

- **Resumen:** tras «Reintentar» vuelve al periodo actual. Pasa en Día, Semana, Mes y Año, no solo en Mes (`CategorySummary.js`).
- **Selectores sin datos cargados:** en «Añadir», las categorías salen en blanco y el selector de cuenta dice «No hay cuentas disponibles», que es falso. En «Nueva transferencia» no hay ninguna cuenta que elegir. Ninguna de las dos pantallas ofrece «Reintentar».
- **Doble pulsación:** pulsar «Agregar» dos veces seguidas en una transferencia guarda dos, sin que falle nada. El botón no se bloquea mientras guarda, al contrario que en los demás formularios de alta.
- **`docs/ARCHITECTURE.md`** dice sin matices que un fallo no puede dejar la cuenta sin su saldo. `docs/KNOWN_ISSUES.md` explica que en iOS y web sí podría.

### Ya no pasa

- Corregir el saldo después de un aviso falso ya no lo suma dos veces (en #27, de 100 a 200 €). Desde el #38 el saldo no se ve ni se edita hasta releer bien: queda en 150 €.
- Por lo mismo, «no calcular saldos con los datos anteriores» ya se cumple cuando falla la relectura. Se mantiene como criterio para no perderlo.

## Criterios de aceptación

### Se guarda, pero falla la relectura

- [ ] Ninguna operación de la tabla dice que no se ha guardado, creado, actualizado o eliminado.
- [ ] La operación termina como un guardado correcto: Cuentas y Categorías muestran su aviso de éxito, y los formularios de transacción y transferencia y el detalle se cierran.
- [ ] Las pantallas que usan esos datos muestran el error de carga con «Reintentar». Al reintentar bien, el cambio aparece una sola vez.
- [ ] Al crear, editar o borrar una transacción o crear una transferencia, un aviso dice que el cambio está guardado y que no se han podido cargar los datos.
- [ ] Crear «Ahorro» con 20 € deja una cuenta y un ajuste de 20 €, falle la relectura de las cuentas, la de los ajustes o las dos.
- [ ] En una cuenta con 100 €, cambiar el nombre y poner 150 € deja el nombre nuevo y 150 €, en los mismos tres casos.
- [ ] Al borrar una cuenta con la lista de movimientos abierta detrás, la lista no se rompe, falle la relectura que falle.
- [ ] Hasta que se vuelva a leer bien, no se muestra ningún saldo ni se puede editar.

### Falla la escritura

- [ ] Todas las operaciones de la tabla avisan de que no se ha guardado o borrado. Incluye crear una transferencia y editar o borrar una transacción.
- [ ] La pantalla o el detalle siguen abiertos con lo que se había escrito, y se puede repetir. Al repetir bien, el cambio queda guardado una sola vez.
- [ ] «La cuenta se ha guardado, pero no su saldo…» sale solo si falla el guardado del ajuste.

### Pantallas

- [ ] En «Añadir», mientras no hayan cargado las cuentas o las categorías se indica que están cargando; si ha fallado la carga, se dice y se ofrece «Reintentar». No sale «No hay cuentas disponibles». En «Nueva transferencia», lo mismo con las cuentas.
- [ ] Cuando cargan, se puede elegir sin salir de la pantalla y se conservan la cantidad, la fecha y la nota.
- [ ] Un fallo al cargar los movimientos no impide añadir una transacción o una transferencia.
- [ ] El resumen conserva el periodo que se estaba viendo tras «Reintentar», en Día, Semana, Mes y Año.
- [ ] Pulsar dos veces seguidas «Agregar» en una transferencia guarda una sola.

### En general

- [ ] Si todo va bien, los avisos y la navegación son los de hoy.
- [ ] No cambia la forma de los datos guardados. Las transacciones sin campo de cuenta (0.3.0 o anteriores) se siguen leyendo.
- [ ] Cada fallo que se arregla aquí tiene un test que falla sin el arreglo.
- [ ] `docs/ARCHITECTURE.md` explica qué pasa si falla la relectura, y limita a Android la garantía del borrado de una cuenta con sus ajustes, con enlace a `docs/KNOWN_ISSUES.md`.
- [ ] En `docs/KNOWN_ISSUES.md` se quita la entrada del guardado que parece fallido y se actualiza la de cobertura de tests.

## Decidido al analizar

- **Los selectores usan el mismo aviso que las demás pantallas**, «Cargando…» o error con «Reintentar», para no inventar otro.
- **La doble pulsación entra**, aunque no estaba en el borrador: también duplica una transferencia, y es la misma pantalla que hay que tocar para avisar de los fallos.
- **Se sigue esperando a que termine la relectura antes de cerrar el formulario.** Si se cerrara antes, se verían por un momento saldos antiguos como si fueran buenos.
- **Un solo PR.** Casi todo sale de la misma causa. Si crece demasiado, los selectores y el periodo del resumen se pueden separar sin afectar al resto.

## Fuera de alcance

- Mover o borrar los movimientos al eliminar una cuenta, y mostrar los que ya no tienen cuenta (#32).
- Guardar una cuenta nueva y su saldo en una sola escritura: siguen siendo dos, con su aviso si falla la segunda.
- Editar y borrar transferencias y ajustes: la app no tiene pantalla para ello (0.7.0).
- Pedir confirmación al borrar una transacción: hoy no se pide.
- Las escrituras simultáneas y SQLite (0.9.0).
- Que `Alert.alert` funcione en web.

## Riesgos y dependencias

- **Riesgo alto** según `REVIEW.md`: afecta a los ajustes, de los que salen los saldos, y no hay copia de seguridad. El error más grave sería el contrario al actual: dar por guardado algo cuya escritura ha fallado.
- **#32 depende de esto.** Al mover o borrar movimientos cambiará varias listas a la vez y tendrá que releerlas todas con la misma regla: lo guardado está guardado, aunque falle una relectura.
- **#34** probará avisos de cuentas en Android; conviene hacerlo con los textos ya definitivos. **#37** toca el selector de cuenta.
- El detalle de la transacción tiene que seguir montado aunque la lista muestre el error: desmontarlo cierra la app en Android (`docs/KNOWN_ISSUES.md`).
- `Alert.alert` no hace nada en web, así que los avisos hay que comprobarlos en Android. Los fallos de almacenamiento solo se simulan en Jest.
- No hay PR abiertos.

## Preguntas abiertas

Ninguna. Decidido por el dueño: si una transacción o una transferencia se guarda pero falla la relectura, se avisa, y solo en ese caso. Texto: «El cambio se ha guardado, pero no se han podido cargar los datos. Pulsa Reintentar para verlos».

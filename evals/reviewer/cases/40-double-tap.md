fix: tell a failed save from a failed read after saving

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

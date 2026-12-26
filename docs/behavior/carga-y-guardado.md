# Carga y guardado

Qué hace la app al cargar, guardar, fallar y reintentar, y por qué. Lo actualiza el PR que cambie este comportamiento. Cómo está hecho: [ARCHITECTURE.md](../ARCHITECTURE.md). Fallos y límites conocidos: [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).

## Cargar

- Cada pantalla distingue tres casos: los datos están cargando («Cargando…»), no se han podido leer (error con «Reintentar») o han cargado, aunque no haya ninguno («No hay…»).
  **Por qué:** una lista vacía por un fallo parece una pérdida de datos, y lleva a decidir sobre datos que no están.
- Un saldo o un total solo aparece cuando han cargado las transacciones, las transferencias y los ajustes. Si falta algo, se ve «—» o «Saldo no disponible»; Cuentas sigue mostrando los nombres.
  **Por qué:** un saldo parcial parece bueno y es falso. La regla es la misma para todos los saldos, aunque alguno no use las tres listas.
- El saldo de una cuenta no se puede editar hasta que se conoce el real. El nombre sí.
  **Por qué:** lo que se guarda es la diferencia con el saldo real; sin él, saldría un importe equivocado.
- Al añadir una transacción o una transferencia, el aviso de carga ocupa el sitio de los selectores que aún no tienen datos. Cuando cargan se puede elegir sin salir, y se conserva lo escrito.
  **Por qué:** decir «No hay cuentas» sería falso, y salir obligaría a escribirlo todo otra vez.
- Que no carguen los movimientos no impide añadir uno nuevo ni crear una cuenta con su saldo inicial.
  **Por qué:** para guardarlos no hace falta conocer los anteriores.

## Movimientos sin cuenta o sin categoría

- En la lista, un movimiento cuya cuenta falta o ya no existe pone «Sin cuenta» donde iría su nombre. Las transacciones, que no muestran la cuenta, lo añaden solo en ese caso.
  **Por qué:** ese dinero no está en el saldo de ninguna cuenta, y ocultarlo o no decirlo impediría encontrarlo.
- Una transacción sin categoría pone «Sin categoría», como en los resúmenes. Se puede abrir y asignarle una. Igual con un movimiento sin cuenta.
- Estos textos solo salen cuando han cargado las cuentas y las categorías.
  **Por qué:** antes no se sabe si faltan.
- Mostrarlos no cambia lo guardado.

### Resolverlos

Si hay movimientos sin cuenta, «Cuentas» dice cuántos son y cuánto suman, con un botón para moverlos todos a una cuenta o borrarlos. Esa suma es la diferencia entre el balance de la pantalla principal y el total de «Cuentas», y al resolverlos los dos coinciden.

- El aviso no se suma al total de «Cuentas», y solo sale cuando han cargado los datos.
  **Por qué:** ese dinero no está en ninguna cuenta, y sin las cuentas cargadas todos los movimientos parecerían no tenerla.
- Se resuelven todos juntos, aunque vengan de cuentas distintas.
  **Por qué:** el nombre de esas cuentas ya no existe. Para repartirlos, se puede elegir antes la cuenta de cada movimiento en [su detalle](movimientos.md).
- Siguen las reglas de [una cuenta con movimientos](#una-cuenta-con-movimientos), como si todos fueran de una misma cuenta borrada. Al mover, el balance de la pantalla principal no cambia y el total de «Cuentas» lo iguala; al borrar, es al revés.
- Una transferencia entre dos cuentas que ya no existen cuenta como un movimiento y suma 0 €. Al mover se quita, y se avisa antes de confirmar.
  **Por qué:** con un solo destino sería de una cuenta a sí misma. Se pierde su nota, pero no cambia ningún saldo.

## Guardar

Guardar tiene dos pasos: escribir el cambio y volver a leer los datos para mostrarlos. **Solo el primero decide si está guardado.**

| Qué ocurre | Qué ve el usuario |
|---|---|
| Todo va bien | Cuentas y categorías lo confirman; las transacciones, las transferencias y los ajustes se cierran sin aviso |
| Se guarda, pero no se puede volver a leer | Lo mismo que si todo va bien, y las pantallas con esos datos muestran el error con «Reintentar». En estos tres, además, un aviso dice que el cambio está guardado |
| No se guarda | Un aviso lo dice, y la pantalla sigue abierta con lo escrito para repetir |

- **Por qué no se avisa de un fallo si solo falla la lectura:** al repetir se duplicaría el movimiento o se perdería el saldo inicial de la cuenta.
- **Por qué avisan de más los movimientos:** se cierran sin confirmar nada; sin el aviso, el error de carga parecería un fallo al guardar.
- **Por qué se espera a la lectura antes de cerrar:** si no, se verían por un momento los saldos antiguos.
- Si mientras tanto empieza otra lectura, por ejemplo al pulsar «Reintentar», se espera a la más reciente y el aviso depende solo de ella.
  **Por qué:** es la que decide lo que se ve en pantalla.
- Una cuenta y su saldo se guardan por separado. Si solo falla el saldo, el aviso lo dice, no se puede volver a guardar y se vuelve atrás; se corrige abriendo la cuenta.
  **Por qué:** la cuenta ya existe, y repetir el alta diría que el nombre está repetido.
- Mientras se guarda, y mientras se cierra el formulario, no se puede volver a guardar. Vale para transacciones, transferencias, ajustes, cuentas y categorías.
  **Por qué:** dos toques seguidos guardarían dos movimientos, o sumarían dos veces el cambio de saldo de una cuenta.
- En el formulario de una cuenta o de una categoría, y en el detalle de un movimiento, guardar y eliminar se excluyen: mientras se guarda no se puede eliminar, y desde que se pregunta si eliminar no se puede guardar. Si se cancela o algo falla, se puede volver a usar.
  **Por qué:** se guardaría algo que se está borrando, como el saldo de una cuenta que ya no existe.

## Borrar

- Al borrar una cuenta o una categoría se mira lo que hay guardado en ese momento, no lo que hay en pantalla. Si no se puede leer, no se borra y se explica.
  **Por qué:** la pantalla puede no haber cargado, o estar desfasada, y un movimiento sin cuenta descuadra los saldos.
- Una categoría en uso no se borra.
- Borrar un movimiento también pregunta antes: [movimientos.md](movimientos.md).
- Cada pregunta admite una sola respuesta: confirmar dos veces borra una, y con el borrado en marcha ya no se puede cancelar.

### Una cuenta con movimientos

Sus movimientos son las transacciones, las transferencias y los ajustes. La app pregunta si moverlos a otra cuenta o borrarlos, y antes de confirmar dice cuántos son y cómo quedan los saldos. El total es el de «Cuentas»: la suma de sus saldos.

- **Mover:** solo cambia la cuenta de cada movimiento; el total queda igual. Las transferencias entre las dos cuentas se quitan.
  **Por qué:** serían de una cuenta a sí misma, y entre las dos suman 0.
- **Borrar:** cada transferencia con otra cuenta deja en ella un ajuste con el mismo efecto y la misma fecha. Se pierde su nota.
  **Por qué:** sin él, borrar una cuenta cambiaría el saldo de las demás. Es uno por transferencia para que la lista siga diciendo cuándo cambió.
- Los ajustes de 0 € no cuentan como movimientos, y se van con la cuenta. Si no hay otros, basta con confirmar.
  **Por qué:** los guardaban versiones anteriores en cuentas sin usar, y no cambian ningún saldo.
- Si algo de lo guardado cambia entre la pregunta y la confirmación, aunque sea de otra cuenta, no se borra nada y se vuelve a preguntar.
  **Por qué:** se habría confirmado con otros números.
- O se guarda todo o no cambia nada. En iOS y en web hay una excepción, descrita en [KNOWN_ISSUES.md](../KNOWN_ISSUES.md).
- Los saldos nuevos aparecen todos a la vez, cuando se han leído todas las listas.
  **Por qué:** con unas listas nuevas y otras viejas, el saldo sería falso.

## Reintentar

- «Reintentar» vuelve a leer solo lo que ha fallado. No repite ningún guardado.
  **Por qué:** lo guardado ya está guardado.
- El resumen conserva el periodo que se estaba viendo.
  **Por qué:** reintentar es para ver lo que se estaba mirando, no para volver a buscarlo.

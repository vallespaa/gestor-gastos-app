# Corregir y borrar movimientos

Qué se puede hacer con una transacción, una transferencia o un ajuste ya guardados, y por qué. Lo actualiza el PR que cambie este comportamiento. Cómo se lee el importe: [importes.md](importes.md). Qué pasa al guardar, si algo falla o si se pulsa dos veces: [carga-y-guardado.md](carga-y-guardado.md).

## El detalle

- Al tocar un movimiento en la Lista se abre su detalle, y ahí se puede cambiar todo menos el tipo.
- Los selectores de cuenta y de categoría crecen con el tamaño de letra del móvil. Un nombre que no cabe a lo ancho acaba en «…», sin tapar la flecha.
- En una transferencia, «Cuenta de origen» y «Cuenta de destino» se ven encima de cada selector, también con la cuenta ya elegida. Es igual al crearla.
  **Por qué:** los dos selectores son iguales, y sin el texto es fácil hacerla al revés.
- Un ajuste se corrige por su importe, que es lo que suma o resta a la cuenta, no por el saldo que dejó. El detalle lo dice.
  **Por qué:** ese saldo depende de los demás movimientos, y solo se guarda la diferencia.
- Un ajuste no tiene nota.
- Cerrar el detalle sin guardar, también con el botón «atrás» de Android, descarta lo escrito. Al volver a abrirlo se ve lo guardado.
- Abrir un movimiento no cambia lo guardado. Uno antiguo que hoy no sería válido, o con una cuenta que ya no existe, se puede abrir y borrar, y también guardar una vez corregido.
  **Por qué:** si no, un error antiguo se quedaría para siempre en la Lista.
- Guardar una transferencia o un ajuste sin tocar la fecha la deja como estaba, con su hora.
- Si se cierra el detalle mientras se guarda y se abre otro movimiento del mismo tipo, ese no se puede guardar ni borrar hasta que termine el primero.
  **Por qué:** los dos cambios escriben la misma lista, y uno podría borrar el otro.

## Borrar

- Borrar cualquier movimiento pide confirmación. Al cancelar, el detalle sigue abierto con lo escrito.
  **Por qué:** no se puede deshacer, y el botón está al lado del de actualizar.
- Se borra el movimiento por el que se pregunta, aunque haya otro con los mismos datos.

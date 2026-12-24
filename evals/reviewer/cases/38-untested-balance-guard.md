feat: tell apart no data, not loaded and failed to load

# Accepted spec
## Intención

Que la app distinga entre «no hay datos», «aún no han cargado» y «ha fallado la carga», para no borrar cuentas en uso ni calcular saldos con datos incompletos.

Primera de las tres partes de #27. La situación actual, con los fallos reproducidos, está allí.

## Criterios de aceptación

### Datos sin cargar o con error

- [ ] Mientras cargan los datos, la cabecera, el resumen, la lista, Cuentas y Categorías indican que están cargando. No muestran 0,00 € ni «No hay…».
- [ ] Si falla la carga, esas pantallas lo dicen y ofrecen «Reintentar». Si el reintento va bien, muestran los datos sin reiniciar la app.
- [ ] Un saldo o un total solo se muestra si han cargado todos los datos de los que sale. Si solo falla la carga de transferencias, no aparece un saldo parcial.
- [ ] Con los datos cargados y vacíos se ve lo mismo que hoy.

### Borrar cuentas y categorías

- [ ] Al confirmar el borrado se comprueba lo que hay guardado en ese momento, no lo que hay en pantalla. Con una transacción o transferencia guardada, la cuenta no se borra y sale el aviso actual, aunque los datos no hayan cargado, haya fallado la carga o la confirmación se abriera antes de cargar.
- [ ] Si no se puede hacer esa comprobación, no se borra nada y el aviso lo explica.
- [ ] Lo mismo vale para una categoría con transacciones.
- [ ] Al borrar una cuenta sin transacciones ni transferencias se borran todos sus ajustes guardados, aunque no hubieran cargado. Los de otras cuentas no cambian.
- [ ] Si falla cualquier escritura del borrado, la cuenta sigue ahí con el mismo saldo que tenía.
- [ ] La protección no depende del formulario: también se cumple al llamar al caso de uso.

### Editar el saldo

- [ ] El saldo de una cuenta que ya existe no se puede editar hasta que hayan cargado transacciones, transferencias y ajustes. Si ha fallado la carga, el formulario lo dice.
- [ ] En ese estado sí se puede cambiar el nombre, y no se crea ningún ajuste.
- [ ] En una cuenta con 100 €, escribir 150 y guardar la deja en 150 €, sea cual sea el orden en que carguen los datos.
- [ ] Crear una cuenta con saldo inicial no depende de que hayan cargado los movimientos.

### En general

- [ ] No cambia la forma de los datos guardados. Las transacciones sin campo de cuenta (0.3.0 o anteriores) se siguen leyendo.
- [ ] Cada fallo que se arregla aquí tiene un test que falla sin el arreglo.
- [ ] `docs/KNOWN_ISSUES.md` y `docs/ARCHITECTURE.md` quedan al día.

## Decisiones al revisar el plan (2026-12-23)

- Si solo falla la carga de transferencias, el total de la cabecera también se oculta, aunque no las use.
- Si fallan solo los movimientos, Cuentas muestra los nombres con «—» en lugar del saldo.
- El borrado de una cuenta y sus ajustes es una sola escritura. En iOS no hay garantía si se corta a la mitad; se anota en `docs/KNOWN_ISSUES.md`.
- Los selectores vacíos al añadir un movimiento sin datos cargados pasan a #31.

## Fuera de alcance

- Elegir entre mover o borrar los movimientos al eliminar una cuenta: es la tercera parte. Aquí se mantiene el aviso actual, que impide el borrado.
- Separar el guardado de la lectura posterior: es la segunda parte.
- SQLite y las escrituras simultáneas (0.9.0).

## Riesgos y dependencias

- **Riesgo alto** según `REVIEW.md`: toca saldos y borrados, sin copia de seguridad.
- Una cuenta y sus ajustes se guardan en claves distintas. El plan tiene que explicar cómo se cumple «el mismo saldo» si falla la segunda escritura, y qué pasa si el sistema cierra la app entre las dos.
- Empieza después de fusionar las pruebas de extremo a extremo con Maestro, que tocan algunos de los mismos archivos y sirven para comprobar los avisos en Android.

## Preguntas abiertas

Ninguna por ahora.

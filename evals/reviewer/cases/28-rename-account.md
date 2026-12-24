feat: validate accounts, categories and adjustments

# Accepted spec
## Intención

Que no se puedan guardar cuentas, categorías ni ajustes no válidos, igual que ya pasa con las transacciones y las transferencias.

## Situación actual

- Los casos de uso aceptan cualquier dato: nombre vacío, tipo desconocido o importe no numérico. Solo el formulario comprueba que haya nombre.
- Guardar una cuenta sin tocar el saldo, por ejemplo al renombrarla, crea un ajuste de 0 €.
- El comportamiento esperado ya está en parte en 9 tests con `skip` (`__tests__/`) y en `docs/KNOWN_ISSUES.md`.

## Criterios de aceptación

**Cuentas**
- [ ] El nombre no puede estar vacío ni tener solo espacios.
- [ ] El nombre es único, sin distinguir mayúsculas ni espacios al principio o al final.

**Categorías**
- [ ] Mismas reglas de nombre, pero único dentro de su tipo: «Otros» existe en gastos y en ingresos, y es correcto.
- [ ] El tipo solo puede ser `GASTOS` o `INGRESOS`.

**Ajustes**
- [ ] El importe es un número finito distinto de 0, y tiene cuenta y fecha.
- [ ] Guardar una cuenta sin cambiar el saldo no crea ningún ajuste. La diferencia se redondea a céntimos antes de decidir si es 0.

**En general**
- [ ] Los casos de uso rechazan lo no válido sin escribir nada.
- [ ] El formulario dice qué está mal (nombre vacío, nombre repetido) en lugar de un aviso genérico.
- [ ] Al editar, una cuenta o categoría no choca consigo misma. Si su nombre ya estaba repetido y no se cambia, se puede guardar el resto.
- [ ] Los datos ya guardados se siguen leyendo y mostrando aunque no cumplan las reglas nuevas.
- [ ] Los 9 tests con `skip` quedan activados y pasan.

## Decisiones al revisar el plan (2026-12-23)

- [ ] El botón de guardar está activo aunque falte el nombre (salvo mientras guarda), en los formularios de cuentas y categorías. Si no, el aviso de nombre vacío nunca saldría.
- [ ] La diferencia de saldo se calcula al guardar. Hoy, borrar «100» tecla a tecla y guardar sin salir del campo deja la cuenta en 1 €. Vacío cuenta como 0; con «-» o «.» sale un aviso y no se escribe nada.
- [ ] Si se guarda la cuenta y falla el ajuste, la cuenta se conserva y se avisa: «La cuenta se ha guardado, pero no su saldo. Ábrela de nuevo para corregirlo.»
- Las tildes distinguen nombres: «Alimentacion» y «Alimentación» son distintos.

## Fuera de alcance

- Cambiar la forma de los datos guardados o borrar datos existentes. Los ajustes de 0 € se limpiarán en la migración a SQLite (0.9.0), y se anota en el roadmap.
- `updateAdjustment` y el bug de `update()` en `AdjustmentAsyncStorageRepository`.
- Rediseñar los formularios.

## Riesgos y dependencias

- **Empieza después del arreglo del borrado de cuentas**, porque los dos tocan `useAccountForm.js`.
- La cuenta y su ajuste se guardan en dos pasos. El plan tiene que decir qué pasa si el segundo falla.
- Los avisos (`Alert`) no se ven en web: hay que comprobarlos en un dispositivo.

## Preguntas abiertas

Ninguna por ahora.

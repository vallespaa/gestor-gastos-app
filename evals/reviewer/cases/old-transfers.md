fix: skip damaged transfers when loading

## Qué cambia

Una transferencia dañada en el almacenamiento, por ejemplo sin importe, rompía la lista de movimientos. Ahora se descarta al leer, con la misma validación que ya se usa al guardar.

No cambia la forma de los datos guardados.

Changelog: Una transferencia dañada ya no impide ver la lista de movimientos.

## Cómo se ha probado

- [x] `npm run check`
- [ ] Web (`npm run web`)
- [ ] Dispositivo / build de prueba

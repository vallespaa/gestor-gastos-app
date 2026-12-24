feat: tell apart no data, not loaded and failed to load

Closes #30

## Qué cambia

- La app distingue entre sin datos, sin cargar y carga fallida. Resumen, Lista, Cuentas, Categorías y el formulario de cuenta dicen «Cargando…» o muestran el error con «Reintentar».
- Los saldos no se muestran hasta que han cargado transacciones, transferencias y ajustes. El saldo de una cuenta no se puede editar antes de eso; el nombre sí.
- Borrar una cuenta o una categoría comprueba lo que hay guardado en ese momento, dentro del caso de uso. Si no puede leerlo, no borra y lo explica.
- La cuenta y sus ajustes se borran en una sola escritura.

Changelog: La app avisa si los datos no han cargado y permite reintentarlo, y ya no borra cuentas o categorías en uso ni calcula saldos con datos incompletos.

## Cómo se ha probado

- [x] `npm run check`
- [x] Web (`npm run web`), puerto 8082
- [x] Dispositivo / build de prueba: solo lo que cubren los cinco flujos de Maestro, en el emulador con Expo Go

```
npm run check → exit 0
✖ 7 problems (0 errors, 7 warnings)
Test Suites: 19 passed, 19 total
Tests:       252 passed, 252 total
```

**Tests.** Los nuevos usan los contextos y formularios reales sobre un almacenamiento simulado lento o roto. Fallaban antes del arreglo: 15 de 21 en `1395b2b` (borrado) y 43 de 47 en `94ea416` (carga). También rompí el código a propósito (dos escrituras, lectura antigua que gana, transferencias fuera del estado, relectura en otro orden, saldo parcial, modal desmontado) y cada rotura hizo fallar algún test. Tras la revisión se añade el caso que faltaba: se escribe un saldo y los datos dejan de estar disponibles antes de guardar. Sin la protección de `handleSave` se crea un ajuste de 150 € de más y el test falla.

**Web.** Con JSON dañado a propósito en `localStorage`: error, reintento y datos correctos en Resumen, Lista, Cuentas, Categorías y formulario. Cambiar el nombre sin ajustes cargados no crea ninguno, y pasar de 100 a 150 crea uno de 50.

**Android.**

```
OK  gasto (84 s)
OK  gasto-invalido (42 s)
OK  transferencia (72 s)
OK  filtro (101 s)
OK  borrar-cuenta (195 s)
```

`borrar-cuenta` necesitó tres ejecuciones:
1. Falló: la app siguió en el formulario tras pulsar «atrás». Los registros apuntan a que la pulsación se perdió mientras se cerraba el aviso.
2. No llegó a empezar: el emulador mostró «System UI isn't responding».
3. Pasó, tras cambiar `back` por la flecha de la cabecera y comprobar que se está en Cuentas.

Los otros cuatro flujos pasaron en la primera ejecución y no los repetí: después solo cambió ese archivo de flujo.

## Si la app se cierra o falla una escritura al borrar

Antes había una escritura por ajuste y otra por la cuenta: un corte dejaba la cuenta a 0 €. Ahora es un solo `AsyncStorage.multiSet`. Según su código nativo (2.1.2):

- **Antes de escribir:** no cambia nada.
- **Android, a mitad:** es una transacción de SQLite y se deshace entera. La cuenta sigue con su saldo.
- **Android, después:** cuenta y ajustes ya no están, aunque no se viera el aviso.
- **iOS y web:** no hay esa garantía. Está en `docs/KNOWN_ISSUES.md`; solo se publica el APK.

## Plan seguido

1. Tests del borrado en rojo.
2. Borrado en `app/`: `deleteAccount` y `deleteCategory` leen los movimientos; `DeletionBlockedError`; `deleteWithAdjustments` sustituye a `delete` en el repositorio de cuentas; `getAccountUsage` pasa a `app/domain/validation/`.
3. Tests de carga y saldo en rojo.
4. `useStoredList` en los tres contextos: estado, reintento, y se ignora una lectura antigua que termina tarde.
5. Pantallas, con `LoadNotice` y `useBalanceHeader`.
6. Flujo `borrar-cuenta` ampliado y documentación.

**Paso más arriesgado:** el 2, porque reescribe dos claves y no hay copia de seguridad.

**Alternativas descartadas:** desactivar la papelera hasta cargar (no cubre una confirmación ya abierta), borrar en dos pasos o deshacer a mano (un cierre lo deja a medias), marcar la cuenta como «borrándose» (cambia los datos), `Suspense` (oculta la pantalla entera) y TanStack Query (dependencia nueva).

## Decidido por mi cuenta

- **Cambio respecto al plan:** el modal de detalle se queda montado cuando la Lista muestra el error. `react-native-modal` 13 llama al desmontarse a `BackHandler.removeEventListener`, que React Native 0.79 ya no tiene. Anotado en `KNOWN_ISSUES.md`.
- Si falla la relectura tras un cambio, la pantalla pasa a error en vez de seguir con los datos anteriores. El aviso engañoso del formulario sigue siendo cosa de #31.
- Si se había escrito un saldo y la carga falla después, guardar solo cambia el nombre. El campo sale vacío y desactivado.
- Los tests usan `react-test-renderer`, que ya instala `jest-expo`; no se añade a `package.json`.

## Falta por comprobar

- Los avisos de carga y error en Android: solo en Jest y web.
- Un cierre o fallo real de escritura en un dispositivo: Jest simula el fallo; el comportamiento de Android sale de leer el código nativo.
- El APK publicado, un móvil real e iOS.
- Las confirmaciones de borrado en la web: allí `Alert.alert` no hace nada.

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

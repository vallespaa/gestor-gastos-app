fix: read typed and pasted amounts with one rule, or warn

## Qué cambia

El balance de una cuenta, la transferencia y el detalle de una transacción leen el importe con la misma regla. Si el texto solo se puede leer de una forma (`1.234,56`), se guarda ese importe. Si no (`1.234`, `12-5`), se avisa y no se guarda nada. No cambia la forma de los datos guardados.

Changelog: Al escribir o pegar un importe con separador de miles se guarda el importe correcto, y si no está claro se avisa en vez de guardar otro.

Closes #46

## Plan

1. Tests que fallan, en su propio commit.
2. `parseAmount` devuelve el importe o el aviso, y solo admite signo si se pide.
3. Balance: el campo deja de corregir el texto y pierde `maxLength`. Se lee al guardar, y la vista previa usa la misma lectura.
4. Transferencia y detalle: la regla y los avisos nuevos. El detalle se abre redondeado a céntimos.
5. Documentos y un flujo de Maestro.

**Lo más delicado:** el paso 3, porque un error ahí crea un ajuste equivocado.

**Descartado:** limpiar el texto mientras se escribe (es la causa del fallo) y usar `Intl` (da formato, pero no lee) o una librería.

## Criterios de aceptación

Los tests sin archivo indicado están en `__tests__/amountFields.test.js`, que guarda desde las pantallas reales sobre el almacenamiento simulado.

| Criterio | Evidencia | Resultado |
|---|---|---|
| Los tres campos leen igual el mismo texto, según la tabla | `calculator.test.js`, `parseAmount`: todas las filas. `the amount of the balance / transfer / detail`: 9 textos en cada pantalla | Cumplido |
| Signo en el balance; `-`, `+` y `.` avisan | `calculator.test.js`, `with a sign`. `the balance is saved from` / `is not saved from` | Cumplido |
| Transferencias y transacciones rechazan vacío, 0 y signo | `the amount of the transfer / detail is refused when it is` | Cumplido |
| Balance vacío o con espacios cuenta como 0 | `the balance is saved from ""` y `"  "` | Cumplido |
| El campo conserva lo escrito; tecla a tecla da lo mismo que pegar | `is the same typed key by key`. A mano en Android y web | Cumplido |
| Ningún texto se corta | `is saved from "-1.234.567.890,12"` y `does not limit the length of the text`. En web, escrito y visto en la vista previa, sin guardarlo | Cumplido; no probado en Android |
| El aviso sale al guardar, no se guarda nada (tampoco el nombre) y sigue lo escrito | `is not saved from "…", and says why` y `nor is the name` | Cumplido |
| Con `1.234`, el aviso dice cómo escribirlo | Los mismos tests. Flujo `importes` (balance) y a mano en Android (transferencia) | Cumplido |
| La vista previa muestra lo que se va a guardar o «—» | `is previewed as it will be saved` y `nor is the name`. A mano en web | Cumplido |
| El balance se abre a céntimos | `of [0.1,0.2,-0.3] opens as "0"` | Cumplido |
| Una transacción de 3,333333 se abre como `3,33` y se cambia su nota sin aviso | `the detail of an old transaction` | Cumplido |
| Guardar sin tocar el balance no crea ajuste | `of … opens as … and stays as it was`, cinco saldos | Cumplido |
| Sin saldo conocido, el balance no se edita | `loadStates.test.js`, `editing the balance` | Cumplido |
| La tabla es un test, y cada fallo tiene uno que falla sin el arreglo | En `a85680f` fallan 40 de los 60 tests de pantallas, con casos de las tres | Cumplido |
| Los tests antiguos de `parseAmount` siguen la regla nueva | `calculator.test.js`: `0,333` avisa por los decimales y `1,005` por ambiguo; `1.234,5` pasa a ser válido, con `1.234,56` como caso | Cumplido |
| Documentos | `docs/behavior/importes.md`; entrada quitada de `KNOWN_ISSUES.md` | Cumplido |
| Decir si se ha probado a pegar en Android | Sí, en el emulador (abajo) | Cumplido |

## Cómo se ha probado

- [x] `npm run check`
- [x] Web (servidor de Expo en el puerto 8097, no con `npm run web`): solo el balance
- [ ] Dispositivo / build de prueba: emulador de Android con Expo Go, no la APK

```
npm run check → exit 0
ESLint: 0 errors, 7 warnings
Test Suites: 26 passed, 26 total
Tests:       538 passed, 538 total

npm run e2e → exit 0
  OK     borrar-cuenta (223 s)
  OK     detalle (212 s)
  OK     filtro (106 s)
  OK     gasto-invalido (46 s)
  OK     gasto (89 s)
  OK     importes (175 s)
  OK     transferencia (77 s)
```

Los flujos se ejecutaron antes de bajar el máximo de 10 billones a 1 billón. No se han repetido: después solo han cambiado ese límite, los tests y los documentos.

**Pegado en el emulador**, copiando desde «Notas» al portapapeles y pegando con la tecla de pegar de Android, no con el menú de pulsación larga:

- `1.234,56` en los tres campos: el texto queda igual y se guarda 1234,56 €.
- `1.234` en la transferencia: sale el aviso y el formulario sigue abierto con lo pegado.

**Protecciones quitadas a propósito**, de una en una. En las 22 falla algún test. Tras bajar el máximo solo se han repetido las del máximo:

- `calculator.test.js`: miles y decimales con el mismo separador, texto sin cifras, límite de decimales, aviso de ambigüedad, máximo, máximo en negativo, tabulador, signo solo si se pide, menos tipográfico.
- `amountFields.test.js`: no guardar un balance no válido, sin tocar no hay ajuste, abrir a céntimos (balance y detalle), redondear como la lista, vacío como 0, campo sin `maxLength`, y el rechazo y el 0 en transferencia y detalle.
- El valor del máximo: con 1e13 falla `typed as "9999999999999,96" does not gain a cent`, porque se guarda `…99,97`.
- `loadStates.test.js`: no guardar un balance escrito si se deja de conocer el real.

«Sin tocar no hay ajuste» no hacía fallar ningún test al principio. Se añadió el caso de un saldo de 0,125 €, que sin esa protección crearía un ajuste de 1 céntimo.

## Decidido por mi cuenta

- **Máximo de 1 billón** (1.000.000.000.000), también en negativo. Sin él, `99999999999999999,99` se guardaría como otro número. El plan decía unos 90 billones y la primera versión de este PR, 10. El dueño pidió bajarlo tras la revisión: con 10 billones, cambiar un saldo de −9999999999999,88 a 9999999999999,96 guardaba un céntimo de más.
- **Textos que la tabla no cubre:** `5,` vale 5; `1 234` vale 1234; `01.234,56` vale 1234,56, por si se pega detrás del 0 inicial. Un tabulador entre cifras avisa: serían dos celdas.
- **Una transacción antigua de 3,333333** se guarda con 3,33 al cambiar su nota, como antes. Una de menos de medio céntimo se abre como 0 y avisa.
- **El balance** se abre con punto decimal, como antes, y al salir del campo vacío sigue poniéndose `0`.
- **Flujo `importes`** nuevo en Maestro, y su fila en la skill `probar-app`.

## Sin comprobar

- La APK, iOS, un teléfono real y el menú de pegar de pulsación larga.
- El flujo `importes` no se ha visto fallar con el código roto.
- En web, la transferencia y el detalle.

## Visto y no tocado

- Si una cuenta ya tiene un saldo por encima del máximo, la vista previa muestra «—» hasta que se escribe otro. Guardar sin tocarlo no lo cambia.
- Si una transacción ya supera el máximo, cambiar solo su nota avisa por el importe y no guarda nada. El teclado de «Añadir transacción» no tiene máximo.
- Estos dos casos no se arreglan porque solo se llega a ellos con un error al teclear, y no se pierde ni cambia ningún dato.
- Si un saldo antiguo acaba en medio céntimo justo (0,125 €, se ve 0.13) y se vuelve a escribir `0,13`, se crea un ajuste de 1 céntimo. La diferencia ya se redondeaba así.

# Accepted spec (issue 46)
## Intención

Que al pegar un saldo con separador de miles se guarde el importe correcto o se avise, pero nunca otro distinto.

## Situación actual

Comprobado en `9608bdc` con tests desechables: pantallas y contextos reales sobre el almacenamiento simulado de Jest. No se ha probado en Android ni en web.

### En el balance de una cuenta

La tabla original del issue es cierta, y además el importe se guarda y sale «Cuenta actualizada correctamente». `BalanceInput.js` corrige el texto mientras se escribe, y borra lo que no entiende en vez de avisar. Partiendo de una cuenta con 100 €:

| Se pega | Se guarda |
|---|---|
| `1.234,56`, `1,234.56`, `1.234`, `1.234.567` | 1,23 € |
| `-1.234,56` | −1,23 € |
| `−1234,56` (con el signo menos tipográfico) | 1234,56 €, en positivo |
| `1234,56-` | 1234,56 €, en positivo |
| `12-5` | 125 € |
| `12abc34` | 1234 € |
| `abc` | 0 €: la cuenta pierde su saldo |
| `1234,56`, `1 234,56` | 1234,56 € (correcto) |

- **No pasa solo al pegar.** Al escribir `1.234,56` tecla a tecla también queda 1,23 €.
- **El campo puede abrirse con decimales de más,** porque muestra el saldo sin redondear. Con ajustes de 0,1, 0,2 y −0,3 €, el saldo es 0 pero el campo muestra `5.551115123125783e-17`. Si se añade un 5 al final, se guardan 5,55 €.
- **La vista previa muestra «NaN €»** si solo se ha escrito `-` o `.`.
- **El campo admite 15 caracteres** (`maxLength`). Un texto más largo, como `-1.234.567.890,12`, se cortaría sin avisar. Leído en el código, sin ejecutar: Jest no aplica ese límite.

### En transferencias y en el detalle de una transacción

Usan `parseAmount` (`shared/utils/calculator.js`), en `TransferFormScreen.js` y `TransactionDetailModal.js`. Es cierto que no aceptan `1.234,5`, pero **también guardan otro importe sin avisar**:

| Se escribe o se pega | Se guarda |
|---|---|
| `1.234` o `1,234` | 1,23 € |
| `1234,567` | 1234,57 € |
| `1.234,56` o `1234,56 €` | Nada: avisa de que la cantidad no es válida |

### Causa común

Hay dos lecturas distintas del texto de un importe, y las dos adivinan cuando no está claro. Se arregla con una sola regla para los tres campos.

## Criterios de aceptación

### La regla

- [ ] El balance, la transferencia y el detalle de una transacción interpretan igual el mismo texto positivo, según esta tabla:

| Texto | Resultado |
|---|---|
| `1234`, `1234,5`, `1234.56`, `,5` | 1234, 1234,5, 1234,56 y 0,5 |
| `1.234,56`, `1,234.56`, `1 234,56` | 1234,56 |
| `1.234.567`, `1,234,567` | 1234567 |
| `1.234.567,89` | 1234567,89 |
| `1.234,56 €`, `€ 1.234,56`, con espacios delante o detrás | 1234,56 |
| `1.234`, `1,234` | Avisa (pregunta 1) |
| `0,333`, `1234,567`, `1.234,567` | Avisa: más de dos decimales |
| `12.34,5`, `1.23.45`, `1,2,3` | Avisa: los miles no van de tres en tres |
| `abc`, `12abc34`, `1e5`, `12-5`, `50/2`, `1234,56-` | Avisa |

- [ ] En el balance se admite un signo delante: `-1.234,56` y `−1.234,56` son −1234,56, y `+5` es 5. `-`, `+` y `.` solos avisan.
- [ ] En transferencias y transacciones, los importes vacíos, 0 o con signo se siguen rechazando.
- [ ] En el balance, un campo vacío o solo con espacios sigue contando como 0.

### En los campos

- [ ] El campo conserva lo que se ha escrito o pegado: no cambia ni borra caracteres. Escribir `1.234,56` tecla a tecla da lo mismo que pegarlo.
- [ ] Ningún texto se corta sin avisar: `-1.234.567.890,12` se guarda como −1234567890,12.
- [ ] El aviso sale al guardar, no mientras se escribe. No se guarda nada, tampoco el nombre de la cuenta, y la pantalla sigue abierta con lo escrito.
- [ ] Con `1.234`, el aviso explica cómo escribirlo: `1234` o `1,23`.
- [ ] La vista previa de la cuenta muestra el importe que se va a guardar (`1.234,56` → «1234.56 €»), o «—» si el texto no es válido. Nunca «NaN €».

### Datos ya guardados

- [ ] El balance se abre redondeado a céntimos. En el ejemplo de 0,1, 0,2 y −0,3 €, muestra 0.
- [ ] Una transacción antigua con más de dos decimales, como 3,333333, se abre como `3,33`, lo mismo que dice la lista. Se puede cambiar su nota sin que avise por el importe.
- [ ] Abrir una cuenta y guardar sin tocar el balance no crea ningún ajuste, tampoco si su saldo tiene decimales de más.
- [ ] Mientras no se conoce el saldo real, el balance sigue sin poder editarse.

### En general

- [ ] La tabla de la regla es un test de Jest. Cada fallo que se arregla aquí tiene un test que falla sin el arreglo, incluido uno que guarda desde cada una de las tres pantallas.
- [ ] Los tests de `parseAmount` que hoy esperan otra cosa (`1,005` → 1,01, `0,333` → 0,33 y `1.234,5` → no válido) cambian a la regla nueva.
- [ ] Se quita la entrada de `docs/KNOWN_ISSUES.md`, y la regla y su porqué quedan en `docs/behavior/`.
- [ ] El PR dice si se ha probado a pegar en un Android real o en el emulador.

## Decidido al analizar

- **Transferencias y transacciones entran en este arreglo.** Tienen el mismo fallo con `1.234`, y arreglar solo el balance dejaría dos reglas.
- **`1.234,56` se acepta en lugar de avisar,** porque solo se puede leer de una forma. Lo mismo con `1.234.567`.
- **Con más de dos decimales se avisa, no se redondea.** Redondear guardaría un importe distinto del escrito. Es un cambio en transferencias y transacciones, que hoy redondean.
- **Se admite el símbolo `€`, pero no otras letras,** ni siquiera `EUR`. Es lo que suele acompañar al importe al copiarlo.

## Fuera de alcance

- El teclado de «Añadir transacción»: no se puede pegar, y el importe redondeado se ve antes de guardar.
- Corregir saldos o importes que ya se guardaron mal: no se distinguen de los correctos. Se arreglan a mano.
- Cambiar cómo se muestran los importes en la app (`1234.50 €`).
- Que los avisos se vean en web, donde `Alert.alert` no hace nada (`docs/KNOWN_ISSUES.md`).

## Riesgos y dependencias

- **Riesgo alto** según `REVIEW.md`: cambia cómo se leen los importes. No cambia la forma de los datos guardados.
- Cabe en un solo PR. No depende de otros issues.
- **#32** cambia el borrado en el formulario de cuentas (`useAccountForm.js`). Conviene no hacerlos a la vez.
- **#48** cambia la Lista, desde donde se abre el detalle de la transacción.
- **#34** quiere probar en Android el aviso de balance no válido, cuyo texto puede cambiar aquí.
- El flujo de Maestro `borrar-cuenta` escribe un balance de `100`, y `transferencia`, un importe de `10,25`: los dos deben seguir pasando.
- No hay PR abiertos.

## Preguntas abiertas

1. **¿Qué significa `1.234`?** Puede ser mil doscientos treinta y cuatro o 1,23. Lo mismo con `1,234`.
   Recomendación: no adivinar y avisar, en los tres campos. Leerlo como 1234 sería cómodo, porque es como se escribe en España y como lo muestra el teclado de la app, pero un error guardaría un importe mil veces mayor. Avisar solo cuesta quitar el punto.


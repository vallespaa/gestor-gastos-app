test: add Maestro end-to-end flows on Android

## Qué cambia

`npm run e2e` prueba la app en un Android real (emulador, Expo Go y Maestro), sin que nadie toque el móvil. Hasta ahora los agentes solo la probaban en web, donde `Alert` no hace nada.

- **Cinco flujos** en `.maestro/`, cada uno con la app vacía al empezar.
- **`scripts/e2e.sh`** arranca el emulador y Metro si hacen falta, ejecuta los flujos y cierra solo lo que ha abierto.
- **Skill `probar-app`**: cómo ejecutar los flujos, leer un fallo y escribir uno nuevo.
- **Nombres en los botones que solo tienen icono**, para los lectores de pantalla y para que los flujos los encuentren. No cambia nada a la vista.

No se añaden dependencias al proyecto y no se ejecuta en CI. Maestro y el emulador se instalan aparte.

Changelog: Los botones con icono tienen nombre para los lectores de pantalla.

## Cómo se ha probado

- [x] `npm run check` (180 tests)
- [ ] Web (`npm run web`)
- [ ] Dispositivo / build de prueba: solo en emulador con Expo Go, no en el APK

| Flujo | Qué comprueba | Código actual | Con un fallo a propósito |
|---|---|---|---|
| `gasto` | 12,50 € llegan al saldo y a la cuenta, y siguen al reabrir | Pasa | Falla (coma decimal truncada) |
| `transferencia` | 10,25 € cambian de cuenta y el total no varía | Pasa | Falla (coma decimal truncada) |
| `gasto-invalido` | Sin cantidad sale el aviso y no se guarda nada | Pasa | Falla (validación quitada) |
| `borrar-cuenta` | Una cuenta con transacciones no se borra; una vacía sí, tras confirmar | Pasa | Falla (el fallo del #25) |
| `filtro` | Deslizar los chips no abre el menú y el filtro vuelve a «Todos» | Pasa | Falla (otro filtro inicial) |

Esto comprueba en Android parte de lo que quedó pendiente en el #21 y el #25.

## Decisiones

- **Datos vacíos entre flujos:** se borra solo el almacenamiento de la app, no todo Expo Go. Al borrarlo todo vuelve a salir su menú inicial, que tapa la app y a veces no aparece en el árbol de accesibilidad. Necesita root, así que de momento solo funciona en el emulador.
- **Código actual:** sin modo desarrollo, Expo Go reutiliza la primera copia de la app que descarga, y los flujos pasaban aunque el código estuviera roto. El script borra esa copia y compara el sha256 de lo que ejecuta el emulador con lo que genera Metro. Si no coinciden, se detiene.
- **Descartado:** Detox, que obliga a generar una build nativa, y pulsar por coordenadas, que se rompe con cualquier cambio de diseño.

## Qué mirar

- `scripts/e2e.sh` es lo más delicado. Borra datos de Expo Go en el dispositivo elegido y se detiene si no hay root.
- Los flujos tardan unos 10 minutos, y las animaciones están desactivadas en el emulador, así que no se comprueban.

## Falta por comprobar

- [ ] La lista llega hasta el último movimiento (#21).
- [ ] El aviso al borrar una cuenta con transferencias (#25).
- [ ] Los avisos de cuentas y categorías, y guardar con el teclado abierto (#28).

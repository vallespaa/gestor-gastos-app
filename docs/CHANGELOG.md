# Changelog

Todas las modificaciones importantes de este proyecto se documentarán en este archivo.

## [0.1.0] - 2025-07-07

### Añadido

- Primera implementación
- Gestión de transacciones: crear, editar y eliminar
- Almacenamiento local con `AsyncStorage`
- Muestra de transacciones (formato lista / diaria / semanal / mensual)
- Exportación e importación básica de datos en Excel

---

## [0.2.0] - 2025-07-20

### Añadido

- Validación de categorías al crear una transacción: ahora solo se puede seleccionar una categoría válida según el tipo (ingreso o gasto).
- Nueva pantalla de ajustes accesible desde el menú de navegación.
- Botón flotante para añadir transacciones desde la vista principal.

---

## [0.3.0] - 2025-07-21

### Añadido

- Uso del encabezado estándar: consistencia en la navegación de la aplicación
- Creación de zonas seguras del dispositivo (como la muesca o la barra de estado)

---

## [0.4.0] - 2025-08-27

### Añadido

- Nueva gestión de cuentas para su creación, edición y borrado
- Nueva gestión de categorías personalizadas para su creación, edición y borrado
- Mejoras en el diseño de las pestañas superiores

---

## [0.5.0] - 2025-09-13

### Añadido

- Gestión de transferencias entre cuentas
- Lista de transacciones actualizada: Muestra de cambios en balance y transferencias

---

## [0.6.0] - 2026-10-12

### Añadido

- Nueva pantalla de añadir gasto o ingreso con calculadora integrada, selector de categorías y opciones de fecha, nota y cuenta.

### Cambiado

- Se retira la importación y exportación de datos en Excel por una vulnerabilidad de seguridad en la librería `xlsx`.

### Corregido

- Al editar un movimiento, la cantidad admite coma decimal y se rechazan valores no numéricos.
- Las transferencias aceptan importes con coma decimal (p. ej. «12,5») en lugar de truncarlos.
- Colores y orden de las categorías en el resumen.

---

## [0.7.0] - 2026-12-28

### Añadido

- Tema oscuro. La app sigue al móvil, y en Ajustes puedes elegir «Claro» u «Oscuro».
- Calendario propio para elegir la fecha, en español, con botones para cambiar de mes, de año y elegir el día de hoy.
- Las transferencias y los ajustes se pueden corregir y borrar desde la Lista.
- Filtro por tipo en la lista de movimientos: gastos, ingresos, transferencias o ajustes.
- Al eliminar una cuenta con movimientos puedes moverlos a otra cuenta o borrarlos, y ves antes cómo quedan los saldos.
- «Cuentas» avisa de los movimientos que se quedaron sin cuenta y permite moverlos a una cuenta o borrarlos.
- Con un lector de pantalla, todos los botones, campos y listas dicen en español qué son y qué está elegido.

### Cambiado

- «Semana» suma ahora los movimientos de lunes a domingo de la semana que indica el título, así que sus importes pueden cambiar, también los de semanas pasadas. Tus datos y tu saldo no cambian.
- Borrar cualquier movimiento pide confirmación.
- Los resúmenes de Día, Semana, Mes y Año pasan solos al periodo nuevo cuando cambia el día, salvo que se haya elegido otro con las flechas.
- La app avisa si los datos no han cargado y permite reintentarlo, y ya no borra cuentas o categorías en uso ni calcula saldos con datos incompletos.
- Las cuentas y categorías ya no pueden quedarse sin nombre ni repetirlo.
- Al escribir el nombre de una cuenta, el contador avisa con otro color cuando quedan pocas letras.

### Corregido

- Al escribir o pegar un importe con separador de miles se guarda el importe correcto, y si no está claro se avisa en vez de guardar otro.
- Pulsar dos veces «Guardar» o «Eliminar» en una cuenta o una categoría ya no lo repite, ni suma dos veces el cambio de saldo.
- Guardar una cuenta sin cambiar su saldo ya no crea un ajuste de 0 €.
- La app ya no dice que un cambio no se ha guardado cuando solo ha fallado al volver a cargar los datos, y avisa si no se guarda una transferencia o la edición o el borrado de una transacción.
- La lista ya no se rompe con movimientos sin cuenta o sin categoría.
- Los nombres de cuentas y categorías ya no salen cortados al elegirlos, y las transferencias indican la cuenta de origen y la de destino.

---

## [0.8.0] - 2026-12-31

### Cambiado

- En la Lista, una transferencia muestra arriba la cuenta de origen y debajo la de destino.
- El detalle de un movimiento ya no se cierra al deslizarlo hacia abajo: se cierra con «atrás» o tocando fuera, como las demás ventanas.
- Con una ventana abierta, el fondo oscuro cubre también la barra de estado.
- El icono de Wifi tiene un dibujo nuevo.
- La app usa Expo 58 (antes, Expo 53).

### Corregido

- El ejemplo del nombre en «Nueva categoría» ya no sale cortado en dos líneas.
- Si el móvil cambia entre claro y oscuro con una ventana abierta, los iconos de la barra de estado cambian a la vez.

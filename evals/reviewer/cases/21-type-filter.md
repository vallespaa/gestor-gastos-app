feat: filter transactions list by type

## Qué cambia

Añade una fila de chips (Todos · Gastos · Ingresos · Transferencias · Ajustes) encima de la lista de movimientos. Filtra por un solo tipo, manteniendo el orden por fecha y la agrupación por día. El saldo de la cabecera no cambia y el filtro no se guarda.

Changelog: Filtro por tipo en la lista de movimientos: gastos, ingresos, transferencias o ajustes.

## Cómo se ha probado

- [x] `npm run check`
- [x] Web (`npx expo start --web --port 8082`, Playwright con Firefox, 360×740)
- [ ] Dispositivo / build de prueba

**En web:** los cinco chips, el mensaje de lista vacía, el scroll hasta el último movimiento con una lista larga, el saldo fijo, la vuelta a Todos al recargar y que no se crea ninguna clave de almacenamiento para el filtro.

**Solo comprobado en web, falta en dispositivo:**
- Que el scroll horizontal de los chips no choca con el gesto que abre el menú lateral.
- Alto de la fila de chips y scroll de la lista hasta el final en Android/iOS, con la zona segura inferior.
- Que el filtro vuelve a Todos al cerrar la app del todo (en web se ha probado recargando).

<details>
<summary>Plan</summary>

### Plan: filtro por tipo en la lista de movimientos

#### Cambios, en orden
1. `__tests__/buildSections.test.js` (nuevo): primero los tests, en rojo.
2. `ui/features/transactions/utils/buildSections.js` (nuevo): función pura `buildSections({ transactions, transfers, adjustments }, filter)`. Une, filtra, ordena y agrupa por día; sale del hook sin cambiar el resultado de Todos.
3. `hooks/useTransactions.js`: recibe `filter` y solo llama a `buildSections`.
4. `components/TypeFilterChips.js` (nuevo): 5 chips con los tokens y estados activo/pulsado de `PeriodTabs`.
5. `components/TransactionsList.js`: prop `emptyMessage` y `flex: 1` en el `View` contenedor.
6. `TransactionsScreen.js`: `useState` con Todos por defecto, chips encima de la lista y mensaje vacío. El saldo no se toca.
7. Docs: quitar la línea de `ROADMAP.md` y añadir `buildSections` a la cobertura de `KNOWN_ISSUES.md`. Sin tocar CHANGELOG ni versión.

#### Tests que lo demuestran
- Todos incluye las cuatro clases; cada filtro devuelve solo la suya.
- Orden descendente por fecha, agrupado por día (Hoy/Ayer con reloj fijo) y sin días vacíos.
- Sin coincidencias devuelve `[]`; los arrays de entrada no se modifican.
- En web (8082, ventana de móvil): cada chip, lista vacía, scroll hasta el último movimiento, saldo fijo y vuelta a Todos al recargar.

#### Riesgos
- **Paso más arriesgado: el 5.** El `View` de la lista no tiene `flex`; con una fila encima, los últimos movimientos podrían quedar cortados. Lo probaré con una lista larga.
- "Transferencias" no cabe en cinco columnas iguales a 360 px: los chips irán en una fila con scroll horizontal. En dispositivo hay que comprobar que no choca con el gesto del menú lateral.
- Mover la lógica del hook podría alterar Todos; lo cubren los tests.

#### Alternativas descartadas
- Reutilizar `PeriodTabs` o `TabSelector`: reparten el ancho a partes iguales y cambiarlos afectaría a otras pantallas.
- Ampliar `useFilteredTransactions`: es del resumen, que está fuera de alcance.
- Guardar el filtro en `FinancialContext`: es estado de una sola pantalla.

#### A confirmar con tu OK
- Con Todos y sin datos se mantiene "No hay transacciones registradas."; el mensaje nuevo sale solo con un filtro activo.
- El filtro se conserva al cambiar de pantalla en el menú; vuelve a Todos al cerrar la app.

</details>

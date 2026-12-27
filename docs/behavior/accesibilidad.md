# Accesibilidad

Qué dice la app a un lector de pantalla (TalkBack), y por qué. Lo actualiza el PR que cambie este comportamiento. Cómo se pone el nombre a un control nuevo: [ARCHITECTURE.md](../ARCHITECTURE.md#accessible-names).

## Los controles

- Todo lo que se puede pulsar tiene un nombre en español y dice qué es: botón, pestaña u opción. Si está desactivado, también lo dice.
- La flecha de volver la nombra Android, en el idioma del móvil.
- Las pestañas, las cuentas, los colores y los iconos dicen cuál está elegido.
  **Por qué:** a la vista solo lo dice el color o el borde.
- Cada color y cada icono de una categoría tiene su nombre, como «Verde lima» o «Mando de juegos».
- Lo que queda fuera de una ventana y la cierra se llama «Cerrar». En el calendario es «Cerrar calendario», y en el menú lateral, «Cerrar menú», aunque en Android el lector no llega hasta ahí: se cierra con «atrás» (ver [KNOWN_ISSUES.md](../KNOWN_ISSUES.md)).

## Los campos

- Un campo dice para qué es también cuando ya tiene algo escrito: primero lo escrito y después «Campo: Balance».
  **Por qué:** TalkBack lee lo escrito en lugar del nombre, y sin eso «100» no dice de qué es.
- Un selector dice para qué es y lo elegido: «Cuenta de origen: Tarjeta», o «sin elegir». El botón de la cuenta, al añadir un movimiento, también: «Cuenta: Tarjeta».

## Las filas

- Cada fila de la Lista se lee de una vez, con el tipo de movimiento:
  - «Alimentación, gasto, 12.50 €», y «sin cuenta» al final si no la tiene.
  - «Transferencia de Tarjeta a Ahorro, 200.00 €». Si falta una cuenta, «Transferencia a Ahorro, sin cuenta de origen, 200.00 €».
  - «Ajuste de Efectivo, menos 3.50 €».
  **Por qué:** «gasto» o «ingreso» no está escrito en la pantalla, y a la vista solo los distinguen el color y un signo que el lector puede saltarse. Por eso también se dice «menos».
- Cada fila de un resumen se lee de una vez: «Casa, 420.00 €, 71 %». El porcentaje va redondeado, y una parte muy pequeña es «menos del 1 %».
  **Por qué:** «0 %» diría que no hay nada.
- El gráfico, las barras, los iconos que acompañan a un texto y las vistas previas no se leen.
  **Por qué:** repiten lo que ya se lee al lado.
- Al cambiar de periodo en un resumen, se anuncia el nuevo.
- Los importes se leen como se ven, con punto.

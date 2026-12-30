# Apariencia

Cómo se elige el tema claro u oscuro, qué cambia con él, y por qué. Lo actualiza el PR que cambie este comportamiento. Cómo se usan los colores en el código: [ARCHITECTURE.md](../ARCHITECTURE.md#colors).

## Elegir el tema

- Ajustes tiene un apartado «Apariencia» con tres opciones: «Como el móvil», «Claro» y «Oscuro». La elegida se ve por el círculo relleno, no solo por el color.
- De entrada está «Como el móvil», también en una instalación que ya tenía datos.
- Al elegir, la app cambia al momento y sin salir de Ajustes. Con «Como el móvil», cambia también cuando cambia el móvil, aunque la app esté abierta.
- Cambiar de tema no borra lo que se estaba escribiendo en un formulario o en un detalle.
- Los avisos, las listas desplegables y los iconos de la barra de estado siguen el tema de la app, no el del móvil. En Expo Go los avisos salen siempre blancos.
- El teclado sigue el tema del móvil: no es de la app. La barra de abajo de Android también. Con gestos se ve siempre; con tres botones se ven mal si los dos temas son distintos (ver [KNOWN_ISSUES.md](../KNOWN_ISSUES.md)).
- El fondo oscuro de detrás de una ventana tapa también la barra de estado, con los mismos iconos encima, y la de abajo. El contenido no: empieza debajo de una, sus botones quedan encima de la otra, y con el teclado abierto siguen a la vista.
  **Por qué:** así dibujan las ventanas las versiones nuevas de React Native, y un botón debajo de una barra o del teclado no se puede pulsar.
- Si el tema cambia con un detalle o una ventana abiertos, los iconos de la barra de estado cambian a la vez que la app.

## Guardarlo

- La opción se guarda aparte de las cuentas, las categorías y los movimientos.
  **Por qué:** así un fallo en ella no puede afectar a los datos.
- Si no se puede leer, o lo guardado no es una de las tres opciones, se usa «Como el móvil» y no se escribe nada.
- La app no pinta nada hasta que sabe el tema. Si tarda más de un segundo, abre siguiendo al móvil, y cambia si la opción llega después.
  **Por qué:** pintar antes enseñaría el otro tema un momento, y esperar sin límite podría dejar la app en blanco.
- Si no se puede guardar, sale un aviso y la app sigue con el tema elegido, y con esa opción marcada, hasta que se cierre. Pulsarla otra vez lo vuelve a intentar.
- Con dos toques seguidos queda guardado el último, aunque el primero tarde más o falle. Si falla el primero no hay aviso.
  **Por qué:** hablaría de un tema que ya no se ve.

## El tema oscuro

- El fondo es un gris muy oscuro, no negro. Las ventanas, el menú lateral y las tarjetas son algo más claros.
  **Por qué:** cansa menos, y se distingue lo que se abre encima.
- Los textos tienen un contraste de al menos 4,5:1, y los iconos y los bordes de los campos, de 3:1.
- El color de cada categoría es el mismo en los dos temas. En oscuro lleva un borde fino, igual para todas.
  **Por qué:** el azul y el violeta casi no se distinguen de un fondo oscuro.
- En oscuro, el icono de una categoría es blanco si se distingue de su color. Si no, es casi negro: pasa en el naranja, el amarillo, los verdes y el cian.

## El tema claro

- Es el de siempre. Algunos colores, como el azul y el verde de los importes, no llegan a 4,5:1 sobre blanco. Cambiarlos es otra decisión.

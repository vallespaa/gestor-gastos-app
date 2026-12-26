# Importes escritos

Cómo se lee el importe que se escribe o se pega en el balance de una cuenta, al crear una transferencia y en el detalle de cualquier movimiento, y por qué. Lo actualiza el PR que cambie este comportamiento. El teclado de «Añadir transacción» no sigue esta regla: ahí no se puede pegar. Qué pasa al guardar: [carga-y-guardado.md](carga-y-guardado.md).

## La regla

**Si el texto solo se puede leer de una forma, se guarda ese importe. Si no, se avisa y no se guarda nada.** Es la misma en todos esos campos.
**Por qué:** un importe equivocado parece bueno y descuadra los saldos sin que nadie lo note. Avisar solo cuesta corregir el texto.

| Texto | Resultado |
|---|---|
| `1234`, `1234,5`, `1234.56`, `,5` | Se lee: la coma y el punto valen como decimal |
| `1.234,56`, `1,234.56`, `1 234,56`, `1.234.567` | Se lee: los miles van de tres en tres, con punto, coma o espacio |
| `1.234,56 €`, `€ 1.234,56` | Se lee: es lo que suele venir al copiar un importe |
| `1.234`, `1,234` | Avisa: puede ser 1234 o 1,23. El aviso dice cómo escribir cada uno |
| `0,333`, `1234,567` | Avisa: más de dos decimales |
| `12.34,5`, `1,2,3`, `12abc34`, `12-5`, `5 EUR` | Avisa: no es un importe |
| Más de 1 billón (1.000.000.000.000), también en negativo | Avisa: es demasiado grande |

- **Por qué no se redondean los decimales de más:** se guardaría un importe distinto del escrito.
- **Por qué hay un máximo:** con números mayores, cambiar un saldo puede guardar un céntimo de más.

## El signo y el campo vacío

- El balance admite un signo delante, también el menos tipográfico (`−`), y vacío cuenta como 0.
  **Por qué:** una cuenta puede estar en negativo o sin dinero.
- El importe de un ajuste también admite signo, pero no vacío ni 0.
  **Por qué:** suma o resta a la cuenta, y uno de 0 € no cambia nada. Para quitarlo está el botón de eliminar.
- Una transferencia y una transacción no admiten signo, vacío ni 0.
  **Por qué:** el sentido lo dan las cuentas o el tipo, y un movimiento de 0 € no mueve nada.

## Mientras se escribe

- El campo conserva lo escrito tal cual, y el aviso sale al guardar.
  **Por qué:** a medio escribir no se sabe si un punto separa miles o decimales.
- La vista previa de la cuenta muestra el importe que se va a guardar, o «—» si el texto no es válido.

## Al abrir un importe guardado

- Se abre redondeado a céntimos, con el mismo valor que muestran las listas.
  **Por qué:** puede tener decimales de más por sumas o por datos antiguos, y añadir una cifra detrás de ellos daría otro importe.
- Guardar una cuenta sin tocar el balance no cambia su saldo. Guardar un movimiento desde su detalle guarda el importe que se ve.

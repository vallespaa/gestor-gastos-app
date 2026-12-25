# Resúmenes

Qué periodo muestran y qué suman «Día», «Semana», «Mes» y «Año», y por qué. Lo actualiza el PR que cambie este comportamiento. Qué se ve mientras cargan los datos, si fallan y al reintentar: [carga-y-guardado.md](carga-y-guardado.md).

## Qué se suma

- Los movimientos del periodo que dice el título, agrupados por categoría: los gastos en «Gastos» y los ingresos en «Ingresos». Las transferencias y los ajustes no cuentan.
- El periodo se suma completo, del primer minuto del primer día al último minuto del último, y cada movimiento sale en un solo día, semana, mes y año.
  **Por qué:** el importe tiene que ser el del título, se abra el resumen a la hora que se abra.
- Los movimientos con fecha posterior a hoy cuentan si caen en el periodo.
  **Por qué:** el título incluye esos días.
- Los días son los de la hora del teléfono, también cuando cambia la hora.
  **Por qué:** un gasto de las 23:59 es de ese día para quien lo apunta.

## Qué periodo se ve

- Cada resumen se abre en el periodo de hoy, y mientras esté en él pasa solo al nuevo cuando termina. La pestaña elegida no cambia.
  **Por qué:** quien deja la app abierta espera ver el periodo de hoy, y si no avanzara, un gasto recién añadido no aparecería.
- Si se ha ido a otro periodo con las flechas, se queda en él. Si vuelve al de hoy, avanza otra vez solo.
  **Por qué:** ese periodo se ha elegido, y cambiarlo sería perder lo que se estaba viendo.
- Lo que cuenta es el periodo, no el día exacto ni cómo se llegó a él. Un mes futuro elegido con las flechas también avanza al terminar, si el resumen se ha visto mientras era el mes de hoy. Si no se ha visto en todo ese mes, se queda en él.
  **Por qué:** para quien lo mira ya era el mes de hoy; si nunca lo vio así, sigue siendo el que eligió.
- Cada resumen lo decide por su cuenta: tener «Mes» en noviembre no impide que «Día» avance.
- Cambia a medianoche, en la hora del teléfono, si está a la vista; si no, al volver a la app o al resumen.

## La semana

- Va de lunes a domingo, sea cual sea la configuración del teléfono. Puede tener días de dos meses o de dos años, y los suma todos.
  **Por qué:** la app está en español, y la semana empieza en lunes.

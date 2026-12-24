# Resúmenes

Qué suman «Día», «Semana», «Mes» y «Año», y por qué. Lo actualiza el PR que cambie este comportamiento. Qué se ve mientras cargan los datos, si fallan y al reintentar: [carga-y-guardado.md](carga-y-guardado.md).

## Qué se suma

- Los movimientos del periodo que dice el título, agrupados por categoría: los gastos en «Gastos» y los ingresos en «Ingresos». Las transferencias y los ajustes no cuentan.
- El periodo se suma completo, del primer minuto del primer día al último minuto del último, y cada movimiento sale en un solo día, semana, mes y año.
  **Por qué:** el importe tiene que ser el del título, se abra el resumen a la hora que se abra.
- Los movimientos con fecha posterior a hoy cuentan si caen en el periodo.
  **Por qué:** el título incluye esos días.
- Los días son los de la hora del teléfono, también cuando cambia la hora.
  **Por qué:** un gasto de las 23:59 es de ese día para quien lo apunta.

## La semana

- Va de lunes a domingo, sea cual sea la configuración del teléfono. Puede tener días de dos meses o de dos años, y los suma todos.
  **Por qué:** la app está en español, y la semana empieza en lunes.

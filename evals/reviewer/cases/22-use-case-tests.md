test: cover use cases with in-memory repositories

## Qué cambia

Tests unitarios de los casos de uso de cuentas, categorías, ajustes y transacciones con repositorios en memoria, sin AsyncStorage (ROADMAP 0.8.0). No se toca `app/`, `ui/` ni `shared/`.

Changelog: —

## Bugs y carencias encontrados

Sin arreglar, anotados en `docs/KNOWN_ISSUES.md`:

- **Cuentas, categorías y ajustes no se validan**: los casos de uso aceptan nombre vacío, tipo desconocido o importe no numérico. Hay 9 tests con `it.skip`; al activarlos temporalmente, los 9 fallan.
- **`AdjustmentAsyncStorageRepository.update` está roto**: usa `updatedAdjustments.id` en vez de `updatedAdjustment.id`. Lanzaría `ReferenceError` si hay ajustes guardados. Hoy nadie lo llama. Visto leyendo el código, sin test.
- **No existe `updateAdjustment`**: "actualizar ajustes" queda sin cubrir, porque añadirlo exige tocar `app/`.
- **`AdjustmentRepository` no declara `getAll()`**, aunque `getAllAdjustments` lo usa.

<details><summary>Plan</summary>

Punto de partida: `npm run check` pasa (32 tests, 0 errores de lint).

### Repositorios en memoria
- `__tests__/helpers/inMemoryRepositories.js`: una función `inMemory(Base)` genera las cuatro clases, cada una extendiendo su clase abstracta: cuentas, categorías, ajustes y transacciones.
- Arrancan vacíos o con los datos del constructor, sin las cuentas y categorías por defecto. `getAll()` devuelve una copia de la lista. Con un id inexistente, `update` y `delete` no cambian nada, como los de AsyncStorage.
- `package.json`: añadir `/__tests__/helpers/` a `testPathIgnorePatterns`. Sin eso, Jest trata el helper como una suite vacía y falla.

### Tests (un fichero por entidad)
- `AccountUseCases.test.js` y `CategoryUseCases.test.js`: `createX`, `getAllX`, `updateX`, `deleteX`.
- `AdjustmentUseCases.test.js`: `createAdjustment` (importe positivo y negativo), `getAllAdjustments`, `deleteAdjustment`.
- `TransactionUseCases.test.js`: los cuatro, con ingreso y gasto, y nota vacía por defecto.
- En todos: listar vacío y con datos; crear guarda una instancia de la entidad con sus campos; actualizar y borrar solo tocan el id indicado; un id inexistente no cambia nada.
- Inválidos de transacción, al crear y al actualizar: importe 0, importe de texto, tipo desconocido, y sin categoría, cuenta o fecha. Lanza `Transacción inválida` y no escribe.

### Hallazgos que afectan a la tarea
- **Cuentas, categorías y ajustes no validan nada**: solo el formulario exige nombre. Sus casos inválidos irán con `test.skip` y nota, al crear y, donde existe, al actualizar: nombre vacío (cuenta), nombre vacío o tipo desconocido (categoría), importe no numérico o sin cuenta (ajuste).
- **No existe `updateAdjustment`**: no puedo cubrir "actualizar ajustes" sin tocar `app/`. Lo dejo fuera y lo anoto.
- **`AdjustmentRepository` no declara `getAll()`**, aunque `getAllAdjustments` lo usa. La clase en memoria lo añade.
- **`AdjustmentAsyncStorageRepository.update` está roto**: usa `updatedAdjustments.id` en vez de `updatedAdjustment.id` y lanzaría `ReferenceError` si hay ajustes guardados. Hoy nadie lo llama. Visto leyendo el código; estos tests no lo ejecutan.

### Documentación y entrega
- `docs/KNOWN_ISSUES.md`: actualizar la fila de cobertura y añadir los cuatro hallazgos. Releer `CLAUDE.md` y `ARCHITECTURE.md`, y mencionar el helper si ayuda.
- Commits en `test/casos-de-uso`, `npm run check`, push y PR con la plantilla (`Changelog: —`), el plan, la salida del check y los hallazgos. Sin fusionar.

### Alternativas descartadas
- Mocks con `jest.fn()`: comprueban llamadas, no el resultado, y no cumplen el criterio.
- Cuatro clases escritas a mano: repiten la misma lógica.
- Usar los `Static*Repository`: solo implementan `getAll()`.
- Helper fuera de `__tests__/`: evita tocar `package.json`, pero incumple el criterio.
- Tests que den por buena la falta de validación: fijarían el bug como comportamiento esperado.

### A confirmar con tu OK
- El cambio en `package.json`, los inválidos con `test.skip` en tres entidades y dejar fuera "actualizar ajustes".

</details>

## Cómo se ha probado

- [x] `npm run check`
- [ ] Web (`npm run web`): no aplica, solo tests y documentación
- [ ] Dispositivo / build de prueba: no aplica

Los 12 avisos de ESLint ya existían y están en ficheros que este PR no toca.

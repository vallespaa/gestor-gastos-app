chore: move lint tooling to devDependencies and declare direct imports

## Qué cambia

Resuelve dos entradas de `docs/KNOWN_ISSUES.md` sobre dependencias:

- `eslint-config-expo`, `eslint-config-prettier`, `eslint-plugin-prettier` y `prettier` pasan de `dependencies` a `devDependencies` (mismas versiones). `eslint-config-expo` estaba en las dos listas y ahora queda solo en `devDependencies`.
- Se declaran los paquetes que se importan directamente (`ui/features/settings/SettingsScreen.js`) y antes llegaban de forma transitiva a través de `expo`. Se han instalado con `npx expo install` para usar versiones compatibles con el SDK 53:
  - `expo-constants` `~17.1.8` (en el lockfile pasa de 17.1.7 a 17.1.8, un parche dentro del rango del SDK)
  - `@expo/vector-icons` `^14.1.0` (misma versión que ya estaba instalada)
  - `expo-font` `~13.3.2` (misma versión que ya estaba instalada). Es peer dependency de `@expo/vector-icons`; sin declararla, `expo-doctor` daba un aviso nuevo.
- No cambia la versión de ningún otro paquete. Se quitan las dos entradas resueltas de `docs/KNOWN_ISSUES.md`.

Changelog: —

## Cómo se ha probado

- [x] `npm run check` (0 errores; los 12 avisos de lint ya estaban en `master`; 17 tests pasan)
- [ ] Web (`npm run web`): no se ha probado, porque solo cambian las dependencias.
- [ ] Dispositivo / build de prueba: **pendiente**. Como cambian las dependencias, conviene comprobar que la build de EAS (`preview`) se genera y arranca bien.

Otras comprobaciones:
- `npx expo config --type public` se resuelve correctamente.
- `npx expo-doctor`: 16/18 checks. Los dos que fallan ya fallaban antes de este cambio y no se tocan aquí:
  - `expo@53.0.23` (se espera `~53.0.27`) y `react-native@0.79.5` (se espera `0.79.6`)
  - `@expo/metro-config@0.20.17` (se espera `~0.20.18`), que llega a través de `expo`

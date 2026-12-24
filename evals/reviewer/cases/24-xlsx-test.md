chore: replace the xlsx hook with a test

## Qué cambia

Sustituye el hook que bloqueaba la instalación de `xlsx` (vulnerabilidad conocida) por una comprobación que vale para cualquiera, no solo para Claude Code.

- **Test nuevo** (`__tests__/dependencies.test.js`): falla si `xlsx` está en `package.json` o en `package-lock.json`, también con otro nombre o a través de otro paquete. Se ejecuta con `npm run check` y en la CI.
- **Se borra `block-xlsx.sh`**: dejaba pasar `bun add xlsx` y bloqueaba comandos que solo mencionaban la librería, como un `git commit`.
- **Deny rules** para las formas habituales de instalarla con npm y Expo, como aviso temprano.

**Lo que se pierde:** una instalación hecha de otra forma ya no se bloquea al momento, sino al pasar el check.

Changelog: —

## Cómo se ha probado

- [x] `npm run check`
- [x] El test falla al añadir `xlsx` directamente, con un alias (`npm:xlsx`) y como dependencia de otro paquete
- [ ] Deny rules: sin probar en una sesión de Claude Code
- [ ] Web (`npm run web`): no aplica
- [ ] Dispositivo / build de prueba: no aplica

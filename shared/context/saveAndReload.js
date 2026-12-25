import { publishTogether } from './publishTogether';

// Escribe y después vuelve a leer las listas afectadas, en ese orden.
// - Si falla la escritura, lanza su error y no relee nada: no se ha guardado.
// - Si termina, está guardado. `reloaded` dice si además se han podido leer
//   todas las listas; las que no, quedan en error con «Reintentar».
// No captures aquí el error de `write`: se daría por guardado algo perdido.
export const saveAndReload = async (write, ...reloads) => {
  await write();

  let reloaded = true;
  for (const reload of reloads) {
    if (!(await reload())) reloaded = false;
  }
  return { reloaded };
};

// Lo mismo para un cambio en varias listas de las que salen los saldos: se leen
// a la vez y aparecen a la vez. El grupo se abre antes de escribir, para que
// ninguna otra lectura muestre antes una sola de las listas cambiadas.
export const saveAndReloadTogether = async (write, ...reloads) => {
  let results;
  await publishTogether(async () => {
    await write();
    results = reloads.map((reload) => reload());
  });
  return { reloaded: (await Promise.all(results)).every(Boolean) };
};

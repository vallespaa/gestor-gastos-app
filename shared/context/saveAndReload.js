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

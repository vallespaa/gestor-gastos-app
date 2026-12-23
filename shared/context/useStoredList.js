import { useEffect, useRef, useState } from 'react';

export const LOAD_STATUS = {
  LOADING: 'loading',
  READY: 'ready',
  ERROR: 'error',
};

// Une varias cargas ({ status, retry }) en una: solo está lista si lo están
// todas, y basta un error para poder reintentar.
export const combineLoads = (...loads) => {
  const has = (status) => loads.some((load) => load.status === status);
  let status = LOAD_STATUS.READY;
  if (has(LOAD_STATUS.LOADING)) status = LOAD_STATUS.LOADING;
  if (has(LOAD_STATUS.ERROR)) status = LOAD_STATUS.ERROR;

  return { status, retry: () => loads.forEach((load) => load.retry()) };
};

// Lista guardada en el dispositivo, con su estado de carga. `items` está vacía
// tanto si no hay datos como si no han cargado: mira `status` antes de usarla.
export const useStoredList = (readAll) => {
  const [list, setList] = useState({ items: [], status: LOAD_STATUS.LOADING });
  const lastRead = useRef(0);

  // Vuelve a leer tras un cambio. Mientras tanto se siguen viendo los datos de
  // antes. Una lectura que termina después de otra más reciente se ignora.
  const reload = async () => {
    const read = ++lastRead.current;
    const isLatest = () => read === lastRead.current;

    try {
      const items = await readAll();
      if (isLatest()) setList({ items, status: LOAD_STATUS.READY });
    } catch (error) {
      if (isLatest()) setList({ items: [], status: LOAD_STATUS.ERROR });
      throw error;
    }
  };

  // El fallo ya queda en `status`
  const load = () => reload().catch(() => {});

  const retry = () => {
    if (list.status !== LOAD_STATUS.ERROR) return;
    setList({ items: [], status: LOAD_STATUS.LOADING });
    load();
  };

  useEffect(() => {
    load();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir la app
  }, []);

  return { ...list, reload, retry };
};

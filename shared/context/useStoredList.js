import { useEffect, useRef, useState } from 'react';
import { publishRead } from './publishTogether';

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
  const latestRead = useRef(null);

  // Vuelve a leer tras un cambio. Mientras tanto se siguen viendo los datos de
  // antes. Nunca lanza: el fallo queda en `status`, y devuelve false.
  // Si entretanto empieza otra lectura, esta se ignora y devuelve el resultado
  // de la más reciente: es el que se ve en pantalla.
  const reload = () => {
    const read = readAll().then(
      (items) => ({ items, status: LOAD_STATUS.READY }),
      () => ({ items: [], status: LOAD_STATUS.ERROR }),
    );
    const result = publishRead(read, (next) => {
      if (latestRead.current !== result) return latestRead.current;
      setList(next);
      return next.status === LOAD_STATUS.READY;
    });
    latestRead.current = result;
    return result;
  };

  const retry = () => {
    if (list.status !== LOAD_STATUS.ERROR) return;
    setList({ items: [], status: LOAD_STATUS.LOADING });
    reload();
  };

  useEffect(() => {
    reload();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- solo al abrir la app
  }, []);

  return { ...list, reload, retry };
};

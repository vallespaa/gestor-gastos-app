// Mientras hay un grupo abierto, ninguna lista leída llega a las pantallas:
// salen todas a la vez, en un solo render, cuando termina. Así no se ve un saldo
// que mezcle listas ya cambiadas con otras sin cambiar.
let group = null;

// Llama a `publish` con lo leído en cuanto llega o, si hay un grupo abierto,
// cuando termine. `read` no puede fallar.
export const publishRead = (read, publish) =>
  new Promise((resolve) => {
    const arrival = read.then((value) => {
      const show = () => resolve(publish(value));
      if (group) group.waiting.push(show);
      else show();
    });
    group?.arrivals.push(arrival);
  });

// Abre un grupo, ejecuta `run` y espera a todas las lecturas que empiecen
// mientras tanto, también las de otros, como «Reintentar».
export const publishTogether = async (run) => {
  const own = { arrivals: [], waiting: [] };
  group = own;
  try {
    await run();
    while (own.arrivals.length > 0) await own.arrivals.shift();
  } finally {
    if (group === own) group = null;
    own.waiting.forEach((show) => show());
  }
};

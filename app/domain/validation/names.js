// Los datos antiguos pueden no tener nombre, por eso se tolera null.
const normalizeName = (name) =>
  String(name ?? '')
    .trim()
    .toLowerCase();

const hasSameName = (a, b) => normalizeName(a.name) === normalizeName(b.name);

export const hasName = ({ name }) =>
  typeof name === 'string' && name.trim().length > 0;

// Las tildes distinguen nombres; las mayúsculas y los espacios exteriores, no.
export const isNameTaken = (candidate, items) =>
  items.some((item) => hasSameName(item, candidate));

// De un color como los de la app ('#1A1A1A' o 'hsl(30, 70%, 50%)') a sus tres
// partes, de 0 a 1. null si está escrito de otra forma.
const parseColor = (color) => {
  const hex = /^#([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i.exec(color);
  if (hex) return hex.slice(1).map((part) => parseInt(part, 16) / 255);

  const hsl = /^hsl\((\d+), (\d+)%, (\d+)%\)$/.exec(color);
  if (!hsl) return null;
  const [hue, saturation, lightness] = [hsl[1], hsl[2] / 100, hsl[3] / 100];
  const spread = saturation * Math.min(lightness, 1 - lightness);
  return [0, 8, 4].map((offset) => {
    const k = (offset + hue / 30) % 12;
    return lightness - spread * Math.max(-1, Math.min(k - 3, 9 - k, 1));
  });
};

const luminance = (parts) => {
  const [red, green, blue] = parts.map((part) =>
    part <= 0.04045 ? part / 12.92 : ((part + 0.055) / 1.055) ** 2.4,
  );
  return 0.2126 * red + 0.7152 * green + 0.0722 * blue;
};

// Contraste entre dos colores según las WCAG, de 1 a 21. null si alguno no se
// puede leer.
export const getContrast = (a, b) => {
  const parsed = [parseColor(a), parseColor(b)];
  if (parsed.includes(null)) return null;
  const [dark, light] = parsed.map(luminance).sort((x, y) => x - y);
  return (light + 0.05) / (dark + 0.05);
};

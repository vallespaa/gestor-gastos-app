import { getContrast } from '../utils/contrast';

const MIN_ICON_CONTRAST = 3;

// El color de un icono sobre el de una categoría: el normal si se distingue, y
// si no, el de los colores vivos. En claro los dos son blancos.
export const getOnCategoryColor = (COLORS, categoryColor) => {
  const contrast = getContrast(COLORS.onCategory, categoryColor);
  return contrast !== null && contrast < MIN_ICON_CONTRAST
    ? COLORS.onBrightCategory
    : COLORS.onCategory;
};

// El borde fino que separa del fondo el color de cualquier categoría. Solo lo
// tiene el tema oscuro, donde el azul y el violeta casi no se distinguen.
export const getCategoryBorder = (COLORS) =>
  COLORS.categoryBorder && {
    borderWidth: 1,
    borderColor: COLORS.categoryBorder,
  };

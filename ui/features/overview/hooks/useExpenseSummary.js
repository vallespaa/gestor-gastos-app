import { useCategories } from '../../../../shared/context/CategoriesContext';
import { useColors } from '../../../../shared/context/ThemeContext';
import { FONT_SIZES } from '../../../../shared/styles/global';

export const useExpenseSummary = (expenses) => {
  const COLORS = useColors();
  const { getCategoryById } = useCategories();

  let total = 0;
  const categorySummary = new Map();

  expenses.forEach((item) => {
    const { amount } = item;
    total += amount;

    const categoryId = item.category;
    const category = getCategoryById(categoryId);

    const categoryKey = categoryId || 'uncategorized';

    if (categorySummary.has(categoryKey)) {
      categorySummary.get(categoryKey).amount += amount;
    } else {
      categorySummary.set(categoryKey, {
        name: category?.name || 'Sin categoría',
        amount: amount,
        color: category?.color || COLORS.neutral,
      });
    }
  });

  const categories = Array.from(categorySummary.values())
    .map((categoryData) => ({
      ...categoryData,
      legendFontColor: COLORS.textMuted,
      legendFontSize: FONT_SIZES.sm,
    }))
    .sort((a, b) => b.amount - a.amount);

  return {
    total,
    categories,
  };
};

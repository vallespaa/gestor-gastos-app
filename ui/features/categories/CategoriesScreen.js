import { useState, useLayoutEffect } from 'react';
import { useCategories } from '../../../shared/context/CategoriesContext';
import { LOAD_STATUS } from '../../../shared/context/useStoredList';
import { FlatList, Pressable } from 'react-native';
import Text from '../../components/ThemedText';
import ThemedView from '../../components/ThemedView';
import LoadNotice from '../../components/LoadNotice';
import TabSelector from '../../components/TabSelector';
import CategoryCard from './components/CategoryCard';
import { Ionicons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../../shared/styles/global';

export default function CategoriesScreen({ navigation }) {
  const COLORS = useColors();
  const styles = useStyles();
  const [tab, setTab] = useState('GASTOS');
  const load = useCategories();

  const categories = load.getCategories(tab);

  useLayoutEffect(() => {
    navigation.setOptions({
      headerRight: () => (
        <Pressable
          style={({ pressed }) => ({
            padding: 12,
            opacity: pressed ? 0.5 : 1,
          })}
          accessibilityRole="button"
          accessibilityLabel="Nueva categoría"
          onPress={() => navigation.navigate('CategoryForm')}
        >
          <Ionicons name="add" size={24} color={COLORS.text} />
        </Pressable>
      ),
    });
  }, [navigation, COLORS]);

  return (
    <ThemedView>
      <TabSelector tab={tab} setTab={setTab} />
      {load.status === LOAD_STATUS.READY ? (
        <FlatList
          data={categories}
          keyExtractor={(item) => item.id}
          numColumns={3}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => (
            <CategoryCard
              category={item}
              onPress={() =>
                navigation.navigate('CategoryForm', { category: item })
              }
            />
          )}
          ListEmptyComponent={<Text>No hay categorías</Text>}
          ListFooterComponent={
            <Text
              style={styles.footer}
            >{`${categories.length} CATEGORÍAS`}</Text>
          }
        />
      ) : (
        <LoadNotice load={load} />
      )}
    </ThemedView>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  list: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.sm,
    alignItems: 'center',
  },
  footer: {
    marginTop: SPACING.lg,
    marginBottom: SPACING.xl,
    textAlign: 'center',
    color: COLORS.textMuted,
    fontWeight: '600',
    fontSize: FONT_SIZES.sm,
  },
}));

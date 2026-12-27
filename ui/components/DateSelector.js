import { useState } from 'react';
import { Pressable, View } from 'react-native';
import Text from './ThemedText';
import { MaterialIcons } from '@expo/vector-icons';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../shared/styles/global';
import { formatRelativeDate } from '../../shared/utils/dateUtils';
import CalendarModal from './CalendarModal';

export default function DateSelector({ date, setDate }) {
  const COLORS = useColors();
  const styles = useStyles();
  const [show, setShow] = useState(false);

  const currentDate = date instanceof Date ? date : new Date();
  const label = formatRelativeDate(currentDate);

  const handleSelect = (selectedDate) => {
    setShow(false);
    setDate(selectedDate);
  };

  return (
    <View>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Fecha: ${label}`}
        style={({ pressed }) => [styles.option, pressed && styles.pressed]}
        onPress={() => setShow(true)}
      >
        <MaterialIcons name="edit-calendar" size={24} color={COLORS.text} />
        <View style={styles.textContainer}>
          <Text style={styles.text} numberOfLines={1} ellipsizeMode="tail">
            {label}
          </Text>
        </View>
      </Pressable>

      <CalendarModal
        isVisible={show}
        date={currentDate}
        onSelect={handleSelect}
        onClose={() => setShow(false)}
      />
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  option: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: {
    opacity: 0.5,
  },
  textContainer: {
    flexShrink: 1,
    flexGrow: 1,
    marginLeft: SPACING.sm,
  },
  text: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text,
  },
}));

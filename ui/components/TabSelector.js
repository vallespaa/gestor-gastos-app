import { View, Pressable, Animated } from 'react-native';
import Text from './ThemedText';
import { useState, useRef, useEffect } from 'react';
import { createThemedStyles } from '../../shared/context/ThemeContext';
import { FONT_SIZES } from '../../shared/styles/global';

export default function TabSelector({
  tab,
  tabs = ['GASTOS', 'INGRESOS'],
  setTab,
}) {
  const styles = useStyles();
  const [containerWidth, setContainerWidth] = useState(0);
  const indicatorAnim = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    if (containerWidth === 0) return;
    const activeIndex = tabs.indexOf(tab);
    const tabWidth = containerWidth / tabs.length;
    indicatorAnim.setValue(activeIndex * tabWidth);
  }, [containerWidth]);

  const handlePress = (activeTab, index) => {
    setTab(activeTab);
    const tabWidth = containerWidth / tabs.length;
    Animated.spring(indicatorAnim, {
      toValue: index * tabWidth,
      useNativeDriver: false,
    }).start();
  };

  const tabWidth = containerWidth / tabs.length;

  return (
    <View
      accessibilityRole="tablist"
      style={styles.tabContainer}
      onLayout={(e) => setContainerWidth(e.nativeEvent.layout.width)}
    >
      <View style={styles.baseIndicator} />

      {tabs.map((tabName, index) => {
        const isActive = tab === tabName;
        return (
          <Pressable
            key={tabName}
            accessibilityRole="tab"
            accessibilityState={{ selected: isActive }}
            style={[styles.tab, { width: tabWidth }]}
            onPress={() => handlePress(tabName, index)}
          >
            <Text style={isActive ? styles.tabTextActive : styles.tabText}>
              {tabName}
            </Text>
          </Pressable>
        );
      })}

      {containerWidth > 0 && (
        <Animated.View
          style={[
            styles.indicator,
            {
              width: tabWidth,
              transform: [{ translateX: indicatorAnim }],
            },
          ]}
        />
      )}
    </View>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  tabContainer: {
    flexDirection: 'row',
    overflow: 'hidden',
    position: 'relative',
    height: 40,
  },
  tab: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  tabText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.textMuted,
  },
  tabTextActive: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text,
  },
  baseIndicator: {
    position: 'absolute',
    bottom: 1,
    left: 0,
    right: 0,
    height: 2,
    backgroundColor: COLORS.border,
    zIndex: 1,
  },
  indicator: {
    position: 'absolute',
    bottom: 1,
    height: 2,
    backgroundColor: COLORS.text,
    zIndex: 2,
  },
}));

import {
  createDrawerNavigator,
  DrawerContentScrollView,
  DrawerItemList,
  DrawerItem,
  DrawerToggleButton,
} from '@react-navigation/drawer';
import { View, StyleSheet } from 'react-native';
import Text from '../components/ThemedText';
import OverviewScreen from '../features/overview/OverviewScreen';
import TransactionsScreen from '../features/transactions/TransactionsScreen';
import SettingsScreen from '../features/settings/SettingsScreen.js';
import { MaterialIcons } from '@expo/vector-icons';
import { useColors } from '../../shared/context/ThemeContext';
import { FONT_SIZES, SPACING } from '../../shared/styles/global';

const Drawer = createDrawerNavigator();

// Oculto para el lector de pantalla: si no, el nombre de cada opción empieza por
// el carácter del icono.
const renderIcon = (name) =>
  function DrawerIcon({ color }) {
    return (
      <View aria-hidden>
        <MaterialIcons name={name} size={24} color={color} />
      </View>
    );
  };

function CustomDrawerContent(props) {
  return (
    <DrawerContentScrollView
      {...props}
      contentContainerStyle={styles.scrollContainer}
    >
      <View style={styles.header}>
        <Text style={styles.title}>Gestor de Gastos</Text>
      </View>

      <DrawerItemList {...props} />

      <View style={styles.spacer} />

      <DrawerItem
        label="Ajustes"
        onPress={() => props.navigation.navigate('Ajustes')}
        icon={renderIcon('settings')}
      />
    </DrawerContentScrollView>
  );
}

export default function DrawerNavigator() {
  const COLORS = useColors();
  return (
    <Drawer.Navigator
      drawerContent={(props) => <CustomDrawerContent {...props} />}
      initialRouteName="Mes"
      screenOptions={{
        headerTintColor: COLORS.text,
        headerTitleStyle: { fontWeight: 'bold' },
        headerTitleAlign: 'center',
        headerShadowVisible: false,
        // Sin esto, React Navigation los nombra en inglés.
        headerLeft: (props) => (
          <DrawerToggleButton {...props} accessibilityLabel="Abrir menú" />
        ),
        overlayAccessibilityLabel: 'Cerrar menú',
        drawerStyle: { backgroundColor: COLORS.surface },
      }}
    >
      <Drawer.Screen
        name="Lista"
        component={TransactionsScreen}
        options={{
          drawerIcon: renderIcon('view-agenda'),
        }}
      />
      <Drawer.Screen
        name="Día"
        component={OverviewScreen}
        initialParams={{ period: 'DAY' }}
        options={{
          drawerIcon: renderIcon('calendar-view-day'),
        }}
      />
      <Drawer.Screen
        name="Semana"
        component={OverviewScreen}
        initialParams={{ period: 'WEEK' }}
        options={{
          drawerIcon: renderIcon('calendar-view-week'),
        }}
      />
      <Drawer.Screen
        name="Mes"
        component={OverviewScreen}
        initialParams={{ period: 'MONTH' }}
        options={{
          drawerIcon: renderIcon('calendar-view-month'),
        }}
      />
      <Drawer.Screen
        name="Año"
        component={OverviewScreen}
        initialParams={{ period: 'YEAR' }}
        options={{
          drawerIcon: renderIcon('calendar-month'),
        }}
      />
      <Drawer.Screen
        name="Ajustes"
        component={SettingsScreen}
        options={{
          drawerItemStyle: { display: 'none' },
        }}
      />
    </Drawer.Navigator>
  );
}

const styles = StyleSheet.create({
  scrollContainer: {
    flex: 1,
  },
  header: {
    padding: SPACING.lg,
  },
  title: {
    fontWeight: 'bold',
    fontSize: FONT_SIZES.lg,
  },
  spacer: {
    flex: 1,
  },
});

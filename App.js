import 'react-native-gesture-handler';

import { FinancialProvider } from './shared/context/FinancialContext';
import { AccountsProvider } from './shared/context/AccountsContext';
import { CategoriesProvider } from './shared/context/CategoriesContext';
import {
  ThemeProvider,
  useColors,
  useTheme,
} from './shared/context/ThemeContext';
import { NavigationContainer } from '@react-navigation/native';
import RootNavigator from './ui/navigation/RootNavigator';
import { getNavigationTheme } from './ui/navigation/navigationTheme';

function Navigation() {
  const COLORS = useColors();
  const { isDark } = useTheme();

  return (
    <NavigationContainer theme={getNavigationTheme(COLORS, isDark)}>
      <RootNavigator />
    </NavigationContainer>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <FinancialProvider>
        <AccountsProvider>
          <CategoriesProvider>
            <Navigation />
          </CategoriesProvider>
        </AccountsProvider>
      </FinancialProvider>
    </ThemeProvider>
  );
}

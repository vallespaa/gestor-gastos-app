import { useState } from 'react';
import { Pressable, View, FlatList } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppModal from './AppModal';
import Text from './ThemedText';
import { MaterialIcons } from '@expo/vector-icons';
import { LOAD_STATUS } from '../../shared/context/useStoredList';
import LoadNotice from './LoadNotice';
import {
  createThemedStyles,
  useColors,
} from '../../shared/context/ThemeContext';
import { SPACING, BORDER_RADIUS, FONT_SIZES } from '../../shared/styles/global';

export default function AccountSelector({
  accounts,
  load,
  selectedAccount,
  onSelect,
}) {
  const COLORS = useColors();
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  const [showModal, setShowModal] = useState(false);

  const handleSelect = (id) => {
    onSelect(id);
    setShowModal(false);
  };

  const selectedName = accounts?.find((a) => a.id === selectedAccount)?.name;

  const renderItem = ({ item }) => (
    <Pressable
      accessibilityRole="radio"
      accessibilityLabel={item.name}
      aria-checked={item.id === selectedAccount}
      style={({ pressed }) => [
        styles.accountItem,
        pressed && { opacity: 0.5 },
        item.id === selectedAccount && styles.accountSelected,
      ]}
      onPress={() => handleSelect(item.id)}
    >
      <MaterialIcons name="credit-card" size={24} color={COLORS.text} />
      <Text style={styles.accountName}>{item.name}</Text>
    </Pressable>
  );

  return (
    <>
      <Pressable
        accessibilityRole="button"
        accessibilityLabel={`Cuenta: ${selectedName || 'sin elegir'}`}
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => setShowModal(true)}
      >
        <View style={styles.accountTextContainer}>
          <Text
            style={styles.accountText}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {selectedName || 'Selecciona cuenta'}
          </Text>
        </View>
        <MaterialIcons
          name="account-balance-wallet"
          size={22}
          color={COLORS.text}
        />
      </Pressable>

      <AppModal
        visible={showModal}
        background={styles.background}
        animationType="slide"
        onRequestClose={() => setShowModal(false)}
      >
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={styles.outside}
          onPress={() => setShowModal(false)}
        />
        <View
          style={[
            styles.modalContainer,
            { bottom: 0, paddingBottom: SPACING.md + bottom },
          ]}
        >
          <Text style={styles.modalTitle}>Selecciona una cuenta</Text>
          {load.status === LOAD_STATUS.READY ? (
            <FlatList
              data={accounts}
              keyExtractor={(item) => item.id}
              renderItem={renderItem}
              ListEmptyComponent={<Text>No hay cuentas disponibles</Text>}
            />
          ) : (
            <LoadNotice load={load} />
          )}
          <Pressable
            accessibilityRole="button"
            style={styles.closeButton}
            onPress={() => setShowModal(false)}
          >
            <Text style={styles.closeButtonText}>Cerrar</Text>
          </Pressable>
        </View>
      </AppModal>
    </>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  button: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  pressed: { opacity: 0.5 },
  accountTextContainer: {
    flexShrink: 1,
    flexGrow: 1,
    marginRight: SPACING.sm,
  },
  accountText: {
    fontSize: FONT_SIZES.sm,
    color: COLORS.text,
    textAlign: 'right',
  },
  background: {
    backgroundColor: COLORS.overlay,
  },
  outside: {
    flex: 1,
  },
  modalContainer: {
    position: 'absolute',
    width: '100%',
    maxHeight: '100%',
    backgroundColor: COLORS.surface,
    padding: SPACING.md,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
  },
  modalTitle: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    marginBottom: SPACING.sm,
    textAlign: 'center',
  },
  accountItem: {
    flexDirection: 'row',
    alignItems: 'center',
    padding: SPACING.md,
  },
  accountSelected: {
    backgroundColor: COLORS.card,
    borderRadius: BORDER_RADIUS.md,
  },
  accountName: { marginLeft: SPACING.md, fontSize: FONT_SIZES.md },
  closeButton: {
    backgroundColor: COLORS.primary,
    paddingVertical: SPACING.sm,
    borderRadius: BORDER_RADIUS.md,
    marginTop: SPACING.md,
  },
  closeButtonText: {
    color: COLORS.onFill,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    textAlign: 'center',
  },
}));

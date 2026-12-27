import { Pressable, View } from 'react-native';
import Text from '../../../components/ThemedText';
import { useAccounts } from '../../../../shared/context/AccountsContext';
import { createThemedStyles } from '../../../../shared/context/ThemeContext';
import {
  BORDER_RADIUS,
  FONT_SIZES,
  SPACING,
} from '../../../../shared/styles/global';
import { useOrphanResolution } from '../hooks/useOrphanResolution';
import MovementsPanel, { change, euros } from './MovementsPanel';

const countOrphans = (count) =>
  count === 1 ? '1 movimiento sin cuenta' : `${count} movimientos sin cuenta`;

const sayLostTransfers = (count) =>
  count === 1
    ? 'También se quita, con su nota, 1 transferencia entre cuentas que ya no existen. No cambia ningún saldo.'
    : `También se quitan, con sus notas, ${count} transferencias entre cuentas que ya no existen. No cambia ningún saldo.`;

const getTexts = ({
  movementCount,
  lostTransferCount,
  balance,
  total,
  appTotal,
}) => ({
  outdated: 'Los datos han cambiado y no se ha hecho nada. Revisa los nuevos.',
  summary: `Hay ${countOrphans(movementCount)}, con un saldo de ${euros(balance)} que no está en ninguna cuenta.`,
  move: 'Mover a una cuenta',
  moving: [
    'Elige la cuenta de destino. Las transferencias entre ella y una cuenta que ya no existe se quitan, porque el dinero queda en la misma.',
    ...(lostTransferCount > 0 ? [sayLostTransfers(lostTransferCount)] : []),
  ],
  confirmMove: 'Mover los movimientos',
  deleting: [
    'Se borran los movimientos sin cuenta. Los gastos e ingresos también desaparecen de los resúmenes. No se puede deshacer.',
    'Las cuentas conservan su saldo: cada transferencia con ellas se sustituye por un ajuste.',
    change('El balance de la pantalla principal', appTotal, total),
  ],
  confirmDelete: 'Borrar los movimientos sin cuenta',
});

// Aviso de los movimientos sin cuenta, con lo que hace falta para resolverlos.
// No aparece si no hay, ni mientras no se sabe.
export default function OrphanMovements({ navigation }) {
  const styles = useStyles();
  const { orphans } = useAccounts();
  const { isBusy, panel, startResolution } = useOrphanResolution(navigation);

  return (
    <>
      {orphans?.movementCount > 0 && (
        <View style={styles.notice}>
          <Text style={styles.text}>
            {`${countOrphans(orphans.movementCount)} (${euros(orphans.balance)})`}
          </Text>
          <Pressable
            style={({ pressed }) => [
              styles.button,
              (pressed || isBusy) && styles.dimmed,
            ]}
            accessibilityRole="button"
            onPress={startResolution}
            disabled={isBusy}
          >
            <Text style={styles.buttonText}>Resolver</Text>
          </Pressable>
        </View>
      )}
      {panel.question && (
        <MovementsPanel
          title="Movimientos sin cuenta"
          getTexts={getTexts}
          {...panel}
        />
      )}
    </>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  notice: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: SPACING.md,
    padding: SPACING.md,
    marginBottom: SPACING.md,
    borderWidth: 1,
    borderColor: COLORS.error,
    borderRadius: BORDER_RADIUS.lg,
  },
  text: {
    flexShrink: 1,
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
  },
  button: {
    backgroundColor: COLORS.primary,
    borderRadius: BORDER_RADIUS.md,
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.lg,
  },
  buttonText: {
    color: COLORS.onFill,
    fontSize: FONT_SIZES.md,
    fontWeight: 'bold',
  },
  dimmed: {
    opacity: 0.5,
  },
}));

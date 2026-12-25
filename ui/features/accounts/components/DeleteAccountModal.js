import { useState } from 'react';
import {
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { MOVEMENTS } from '../../../../app/application/deleteAccount';
import { roundAsShown } from '../../../../shared/utils/calculator';
import {
  BORDER_RADIUS,
  COLORS,
  FONT_SIZES,
  SPACING,
} from '../../../../shared/styles/global';

const euros = (value) => `${roundAsShown(value).toFixed(2)} €`;

const change = (name, before, after) =>
  euros(before) === euros(after)
    ? `${name} sigue en ${euros(after)}.`
    : `${name} pasa de ${euros(before)} a ${euros(after)}.`;

function Button({ label, color = COLORS.primary, onPress, disabled }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: color },
        (pressed || disabled) && styles.dimmed,
      ]}
      accessibilityRole="button"
      onPress={onPress}
      disabled={disabled}
    >
      <Text style={styles.buttonText}>{label}</Text>
    </Pressable>
  );
}

function Destination({ account, isSelected, onPress, disabled }) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.destination,
        isSelected && styles.destinationSelected,
        pressed && styles.dimmed,
      ]}
      accessibilityRole="radio"
      accessibilityState={{ checked: isSelected }}
      onPress={onPress}
      disabled={disabled}
    >
      {/* Sin recortar: dos nombres parecidos no se distinguirían */}
      <Text style={styles.destinationName}>{account.name}</Text>
      <Text style={[styles.text, styles.destinationBalance]}>
        {euros(account.balance)}
      </Text>
    </Pressable>
  );
}

function Question({ accountName, question, isBusy, onConfirm, onCancel }) {
  const { movementCount, balance, total, totalAfterDeleting, destinations } =
    question;
  const [choice, setChoice] = useState(null);
  const [toAccountId, setToAccountId] = useState(null);

  const movements =
    movementCount === 1 ? '1 movimiento' : `${movementCount} movimientos`;
  const destination = destinations.find(({ id }) => id === toAccountId);

  // Se desplaza todo el panel, no solo las cuentas: con letra grande y pantalla
  // pequeña no cabe ni sin ellas. Con `key`, cada paso empieza arriba.
  return (
    <ScrollView
      key={choice}
      style={styles.scroll}
      contentContainerStyle={styles.content}
      persistentScrollbar
    >
      <Text style={styles.title}>Eliminar «{accountName}»</Text>
      {question.isOutdated && (
        <Text style={[styles.text, styles.warning]}>
          Los datos han cambiado y no se ha borrado nada. Revisa los nuevos.
        </Text>
      )}
      <Text style={styles.text}>
        {`La cuenta tiene ${movements} y un saldo de ${euros(balance)}.`}
      </Text>

      {choice === null && (
        <>
          <Text style={styles.text}>
            {movementCount === 1
              ? '¿Qué quieres hacer con él?'
              : '¿Qué quieres hacer con ellos?'}
          </Text>
          {destinations.length > 0 && (
            <Button
              label="Mover a otra cuenta"
              onPress={() => setChoice(MOVEMENTS.MOVE)}
              disabled={isBusy}
            />
          )}
          <Button
            label="Borrar los movimientos"
            color={COLORS.error}
            onPress={() => setChoice(MOVEMENTS.DELETE)}
            disabled={isBusy}
          />
        </>
      )}

      {choice === MOVEMENTS.MOVE && (
        <>
          <Text style={styles.text}>
            Elige la cuenta de destino. Las transferencias entre las dos cuentas
            se quitan, porque el dinero queda en la misma.
          </Text>
          <View style={styles.destinations}>
            {destinations.map((account) => (
              <Destination
                key={account.id}
                account={account}
                isSelected={account.id === toAccountId}
                onPress={() => setToAccountId(account.id)}
                disabled={isBusy}
              />
            ))}
          </View>
          {destination && (
            <>
              <Text style={styles.text}>
                {change(
                  destination.name,
                  destination.balance,
                  destination.balanceAfter,
                )}
              </Text>
              <Text style={styles.text}>
                {change('El total', total, destination.totalAfter)}
              </Text>
            </>
          )}
          <Button
            label="Mover y eliminar la cuenta"
            onPress={() => onConfirm({ movements: choice, toAccountId })}
            disabled={isBusy || !destination}
          />
        </>
      )}

      {choice === MOVEMENTS.DELETE && (
        <>
          <Text style={styles.text}>
            Se borran la cuenta y sus movimientos. Los gastos e ingresos también
            desaparecen de los resúmenes. No se puede deshacer.
          </Text>
          <Text style={styles.text}>
            Las demás cuentas conservan su saldo: cada transferencia con ellas
            se sustituye por un ajuste.
          </Text>
          <Text style={styles.text}>
            {change('El total', total, totalAfterDeleting)}
          </Text>
          <Button
            label="Borrar todo y eliminar la cuenta"
            color={COLORS.error}
            onPress={() => onConfirm({ movements: choice })}
            disabled={isBusy}
          />
        </>
      )}

      <Button
        label="Cancelar"
        color={COLORS.gray}
        onPress={onCancel}
        disabled={isBusy}
      />
    </ScrollView>
  );
}

// El Modal de React Native y no react-native-modal, que falla al desmontarse
// en Android (docs/KNOWN_ISSUES.md).
export default function DeleteAccountModal({
  accountName,
  question,
  isBusy,
  onConfirm,
  onCancel,
}) {
  return (
    <Modal
      visible={question !== null}
      transparent
      animationType="slide"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <Pressable style={styles.outside} onPress={onCancel} />
        <View style={styles.panel}>
          {/* Con datos nuevos se empieza de cero, sin nada elegido */}
          {question && (
            <Question
              key={question.version}
              accountName={accountName}
              question={question}
              isBusy={isBusy}
              onConfirm={onConfirm}
              onCancel={onCancel}
            />
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    justifyContent: 'flex-end',
    backgroundColor: 'rgba(0,0,0,0.4)',
  },
  outside: {
    flex: 1,
  },
  panel: {
    maxHeight: '85%',
    backgroundColor: COLORS.white,
    borderTopLeftRadius: BORDER_RADIUS.lg,
    borderTopRightRadius: BORDER_RADIUS.lg,
  },
  scroll: {
    flexGrow: 0,
  },
  content: {
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  title: {
    fontSize: FONT_SIZES.lg,
    fontWeight: '600',
    color: COLORS.black,
  },
  text: {
    fontSize: FONT_SIZES.md,
    color: COLORS.black,
  },
  warning: {
    color: COLORS.error,
  },
  destinations: {
    gap: SPACING.sm,
  },
  destination: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    columnGap: SPACING.md,
    padding: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.lightGray,
  },
  destinationSelected: {
    borderColor: COLORS.primary,
    backgroundColor: COLORS.lightGray,
  },
  destinationName: {
    flexShrink: 1,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.black,
  },
  destinationBalance: {
    marginLeft: 'auto',
  },
  button: {
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
  },
  buttonText: {
    color: COLORS.white,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    textAlign: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
});

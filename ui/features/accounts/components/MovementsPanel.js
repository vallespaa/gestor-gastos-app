import { useState } from 'react';
import { Pressable, ScrollView, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import AppModal from '../../../components/AppModal';
import Text from '../../../components/ThemedText';
import { MOVEMENTS } from '../../../../app/application/deleteAccount';
import { sayAmount } from '../../../utils/sayAmount';
import { roundAsShown } from '../../../../shared/utils/calculator';
import {
  createThemedStyles,
  useColors,
} from '../../../../shared/context/ThemeContext';
import {
  BORDER_RADIUS,
  FONT_SIZES,
  SPACING,
} from '../../../../shared/styles/global';

export const euros = (value) => `${roundAsShown(value).toFixed(2)} €`;

export const change = (name, before, after) =>
  euros(before) === euros(after)
    ? `${name} sigue en ${euros(after)}.`
    : `${name} pasa de ${euros(before)} a ${euros(after)}.`;

function Button({ label, color, onPress, disabled }) {
  const COLORS = useColors();
  const styles = useStyles();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.button,
        { backgroundColor: color ?? COLORS.primary },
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
  const styles = useStyles();
  return (
    <Pressable
      style={({ pressed }) => [
        styles.destination,
        isSelected && styles.destinationSelected,
        pressed && styles.dimmed,
      ]}
      accessibilityRole="radio"
      accessibilityLabel={`${account.name}, ${sayAmount(euros(account.balance))}`}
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

// Lo que se pregunta en `question` y lo que dice cada paso en `texts`.
function Question({ title, question, texts, isBusy, onConfirm, onCancel }) {
  const COLORS = useColors();
  const styles = useStyles();
  const { movementCount, total, destinations } = question;
  const [choice, setChoice] = useState(null);
  const [toAccountId, setToAccountId] = useState(null);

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
      <Text style={styles.title}>{title}</Text>
      {question.isOutdated && (
        <Text style={[styles.text, styles.warning]}>{texts.outdated}</Text>
      )}
      <Text style={styles.text}>{texts.summary}</Text>

      {choice === null && (
        <>
          <Text style={styles.text}>
            {movementCount === 1
              ? '¿Qué quieres hacer con él?'
              : '¿Qué quieres hacer con ellos?'}
          </Text>
          {destinations.length > 0 && (
            <Button
              label={texts.move}
              onPress={() => setChoice(MOVEMENTS.MOVE)}
              disabled={isBusy}
            />
          )}
          <Button
            label="Borrar los movimientos"
            color={COLORS.danger}
            onPress={() => setChoice(MOVEMENTS.DELETE)}
            disabled={isBusy}
          />
        </>
      )}

      {choice === MOVEMENTS.MOVE && (
        <>
          {texts.moving.map((text) => (
            <Text key={text} style={styles.text}>
              {text}
            </Text>
          ))}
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
            label={texts.confirmMove}
            onPress={() => onConfirm({ movements: choice, toAccountId })}
            disabled={isBusy || !destination}
          />
        </>
      )}

      {choice === MOVEMENTS.DELETE && (
        <>
          {texts.deleting.map((text) => (
            <Text key={text} style={styles.text}>
              {text}
            </Text>
          ))}
          <Button
            label={texts.confirmDelete}
            color={COLORS.danger}
            onPress={() => onConfirm({ movements: choice })}
            disabled={isBusy}
          />
        </>
      )}

      <Button
        label="Cancelar"
        color={COLORS.neutral}
        onPress={onCancel}
        disabled={isBusy}
      />
    </ScrollView>
  );
}

// Pregunta si mover unos movimientos a una cuenta o borrarlos. Se cierra con
// `question` a null. `getTexts` solo se llama con el panel abierto.
export default function MovementsPanel({
  title,
  question,
  getTexts,
  isBusy,
  onConfirm,
  onCancel,
}) {
  const styles = useStyles();
  const { bottom } = useSafeAreaInsets();
  return (
    <AppModal
      visible={question !== null}
      background={styles.background}
      animationType="slide"
      onRequestClose={onCancel}
    >
      <View style={styles.area}>
        <Pressable
          accessibilityRole="button"
          accessibilityLabel="Cerrar"
          style={styles.outside}
          onPress={onCancel}
        />
        <View style={[styles.panel, { paddingBottom: bottom }]}>
          {/* Con datos nuevos se empieza de cero, sin nada elegido */}
          {question && (
            <Question
              key={question.version}
              title={title}
              question={question}
              texts={getTexts(question)}
              isBusy={isBusy}
              onConfirm={onConfirm}
              onCancel={onCancel}
            />
          )}
        </View>
      </View>
    </AppModal>
  );
}

const useStyles = createThemedStyles((COLORS) => ({
  background: {
    backgroundColor: COLORS.overlay,
  },
  area: {
    flex: 1,
    justifyContent: 'flex-end',
  },
  outside: {
    flex: 1,
  },
  panel: {
    maxHeight: '85%',
    backgroundColor: COLORS.surface,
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
    color: COLORS.text,
  },
  text: {
    fontSize: FONT_SIZES.md,
    color: COLORS.text,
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
    borderColor: COLORS.border,
  },
  destinationSelected: {
    borderColor: COLORS.accent,
    backgroundColor: COLORS.card,
  },
  destinationName: {
    flexShrink: 1,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    color: COLORS.text,
  },
  destinationBalance: {
    marginLeft: 'auto',
  },
  button: {
    paddingVertical: SPACING.md,
    borderRadius: BORDER_RADIUS.md,
  },
  buttonText: {
    color: COLORS.onFill,
    fontSize: FONT_SIZES.md,
    fontWeight: '600',
    textAlign: 'center',
  },
  dimmed: {
    opacity: 0.5,
  },
}));

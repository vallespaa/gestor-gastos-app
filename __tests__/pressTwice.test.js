import { Alert, Modal } from 'react-native';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import DeleteAccountModal from '../ui/features/accounts/components/DeleteAccountModal';
import CategoryFormScreen from '../ui/features/categories/CategoryFormScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import {
  countWrites,
  failWriteNumber,
  holdReadNumber,
  holdWriteNumber,
  resetStorage,
  setStored,
  stopFailingWrites,
  stored,
} from './helpers/storageFaults';

// Every pair of presses arrives before the screen renders again: with
// pressWithoutWaiting, or with the function of a button kept from before.

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const unused = { id: 'a3', name: 'Vacía' };
const food = {
  id: 'c1',
  name: 'Comida',
  type: 'GASTOS',
  color: '#ff0000',
  icon: 'cart',
};
const adjustments = [
  { id: 'j1', accountId: 'a1', amount: 100, date: 1 },
  { id: 'j2', accountId: 'a2', amount: 70, date: 1 },
];
const data = {
  accounts: [card, cash, unused],
  categories: [food],
  transactions: [],
  transfers: [],
  adjustments,
};

const SAVE_ACCOUNT = 'Guardar cuenta';
const TRASH_ACCOUNT = 'Eliminar cuenta';
const SAVE_CATEGORY = 'Guardar categoría';
const TRASH_CATEGORY = 'Eliminar categoría';
const DELETE_MOVEMENTS = 'Borrar los movimientos';
const CONFIRM = 'Borrar todo y eliminar la cuenta';
const CANCEL = 'Cancelar';
const ACCOUNT_NAME = 'Ej: Cuenta corriente, Ahorros...';
const CATEGORY_NAME = 'Ingresa el nombre de la categoría';

const UPDATED = ['Éxito', 'Cuenta actualizada correctamente'];
const DELETED = ['Éxito', 'Cuenta eliminada correctamente'];
const ASK_ACCOUNT = ['Eliminar cuenta', expect.stringMatching(/^¿Estás/)];
const ASK_CATEGORY = ['Eliminar categoría', expect.stringMatching(/^¿Estás/)];

const alerts = () => Alert.alert.mock.calls.map((call) => call.slice(0, 2));
const forgetAlerts = () => Alert.alert.mockClear();
// The last message shown: its buttons can be pressed after forgetting it.
const lastAlert = () => {
  const [, , buttons, options] = Alert.alert.mock.calls.at(-1);
  const button = (text) => buttons.find((b) => b.text === text).onPress;
  return {
    press: (...texts) => settle(() => texts.forEach((text) => button(text)())),
    dismiss: () => settle(options.onDismiss),
  };
};
const isPanelOpen = (screen) => screen.root.findByType(Modal).props.visible;
const expectLocked = async (screen, ...labels) => {
  for (const label of labels) {
    await expect(screen.press(label)).rejects.toThrow('is disabled');
  }
};
// What a button does, to press it when the screen has already changed.
const keepPress = (screen, label) => {
  const { onPress } = screen.root
    .findAll(({ props }) => props.onPress)
    .find(({ props }) => props.accessibilityLabel === label).props;
  return () => settle(onPress);
};

const openAccount = (account) =>
  openScreen(AccountFormScreen, account ? { account } : {}, AccountsScreen);
const openCategory = (category) =>
  openScreen(CategoryFormScreen, category ? { category } : {});

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

describe('saving an account', () => {
  const expectBalanceChangedOnce = async (screen) => {
    expect(alerts()).toEqual([UPDATED]);
    expect(await stored('accounts')).toEqual(data.accounts);
    expect(await stored('adjustments')).toEqual([
      ...adjustments,
      expect.objectContaining({ accountId: 'a1', amount: 50 }),
    ]);
    expect(countWrites()).toBe(2);
    expect(screen.has('Tarjeta150.00 €')).toBe(true);
  };

  it('changes the balance once', async () => {
    const screen = await openAccount(card);
    await screen.type('Balance', '150');
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, SAVE_ACCOUNT);

    await expectBalanceChangedOnce(screen);
  });

  it.each([
    ['checking the name', () => holdReadNumber('accounts', 1)],
    ['reading before writing the account', () => holdReadNumber('accounts', 2)],
    ['writing the account', () => holdWriteNumber(1)],
    ['reading back the accounts', () => holdReadNumber('accounts', 3)],
    [
      'reading before writing the adjustment',
      () => holdReadNumber('adjustments', 1),
    ],
    ['writing the adjustment', () => holdWriteNumber(2)],
    ['reading back the adjustments', () => holdReadNumber('adjustments', 2)],
  ])('changes the balance once when %s is slow', async (_step, hold) => {
    const screen = await openAccount(card);
    await screen.type('Balance', '150');
    const release = hold();
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, SAVE_ACCOUNT);
    const alertsWhileWaiting = alerts();

    await settle(release);
    await expectBalanceChangedOnce(screen);
    // It was waiting, so the step was reached.
    expect(alertsWhileWaiting).toEqual([]);
  });

  it('creates one account with one adjustment', async () => {
    const screen = await openAccount();
    await screen.type(ACCOUNT_NAME, 'Ahorro');
    await screen.type('Balance', '20');
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, SAVE_ACCOUNT);

    expect(alerts()).toEqual([['Éxito', 'Cuenta creada correctamente']]);
    const accounts = await stored('accounts');
    expect(accounts).toHaveLength(4);
    expect(await stored('adjustments')).toEqual([
      ...adjustments,
      expect.objectContaining({ accountId: accounts[3].id, amount: 20 }),
    ]);
  });

  it('warns once about a wrong balance, and can be repeated', async () => {
    const screen = await openAccount(card);
    await screen.type('Balance', '-');
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, SAVE_ACCOUNT);
    expect(alerts()).toEqual([['Error', 'El balance no es un número válido']]);

    forgetAlerts();
    await screen.type('Balance', '150');
    await screen.press(SAVE_ACCOUNT);
    await expectBalanceChangedOnce(screen);
  });

  it('can be repeated after a name that is not valid', async () => {
    const screen = await openAccount(card);
    await screen.type(ACCOUNT_NAME, '');
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, SAVE_ACCOUNT);
    expect(alerts()).toEqual([
      ['Error', 'Por favor ingresa un nombre para la cuenta'],
    ]);

    forgetAlerts();
    await screen.type(ACCOUNT_NAME, 'Tarjeta');
    await screen.type('Balance', '150');
    await screen.press(SAVE_ACCOUNT);
    await expectBalanceChangedOnce(screen);
  });

  it('can be repeated after a failed write', async () => {
    const screen = await openAccount(card);
    await screen.type('Balance', '150');
    failWriteNumber(1);
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, SAVE_ACCOUNT);
    expect(alerts()).toEqual([['Error', 'No se pudo actualizar la cuenta']]);
    expect(await stored('adjustments')).toEqual(adjustments);

    forgetAlerts();
    stopFailingWrites();
    await screen.press(SAVE_ACCOUNT);
    await expectBalanceChangedOnce(screen);
  });

  it('cannot be repeated once it is saved', async () => {
    const screen = await openAccount(card);
    await screen.type('Balance', '150');
    const pressBefore = keepPress(screen, SAVE_ACCOUNT);
    await screen.press(SAVE_ACCOUNT);

    await expectLocked(screen, SAVE_ACCOUNT, TRASH_ACCOUNT);
    await pressBefore();
    await expectBalanceChangedOnce(screen);
  });

  it.each([
    ['new', undefined],
    ['edited', card],
  ])(
    'a %s account cannot be repeated if only its balance failed',
    async (_name, account) => {
      const screen = await openAccount(account);
      await screen.type(ACCOUNT_NAME, 'Ahorro');
      await screen.type('Balance', '150');
      failWriteNumber(2);
      const pressBefore = keepPress(screen, SAVE_ACCOUNT);
      await screen.press(SAVE_ACCOUNT);

      await expectLocked(screen, SAVE_ACCOUNT);
      await pressBefore();
      expect(alerts()).toEqual([
        ['Error', expect.stringMatching(/^La cuenta se ha guardado, pero no/)],
      ]);
      expect(countWrites()).toBe(2);
      expect(await stored('adjustments')).toEqual(adjustments);

      await lastAlert().press('OK');
      expect(screen.goBack).toHaveBeenCalledTimes(1);
    },
  );
});

describe('saving and deleting an account at once', () => {
  it.each([
    ['with movements', card],
    ['without movements', unused],
  ])('does not ask while saving one %s', async (_name, account) => {
    const screen = await openAccount(account);
    await screen.pressWithoutWaiting(SAVE_ACCOUNT, TRASH_ACCOUNT);

    expect(alerts()).toEqual([UPDATED]);
    expect(isPanelOpen(screen)).toBe(false);
  });

  it('does not save while asking in the panel', async () => {
    const screen = await openAccount(card);
    await screen.type('Balance', '150');
    const saveBefore = keepPress(screen, SAVE_ACCOUNT);
    await screen.pressWithoutWaiting(TRASH_ACCOUNT, SAVE_ACCOUNT);

    expect(isPanelOpen(screen)).toBe(true);
    await expectLocked(screen, SAVE_ACCOUNT, TRASH_ACCOUNT);
    await saveBefore();
    expect(alerts()).toEqual([]);
    expect(countWrites()).toBe(0);
  });

  it('does not save while asking in a message', async () => {
    const screen = await openAccount(unused);
    const saveBefore = keepPress(screen, SAVE_ACCOUNT);
    await screen.pressWithoutWaiting(TRASH_ACCOUNT, SAVE_ACCOUNT);

    await expectLocked(screen, SAVE_ACCOUNT, TRASH_ACCOUNT);
    await saveBefore();
    expect(alerts()).toEqual([ASK_ACCOUNT]);
    expect(countWrites()).toBe(0);
  });
});

describe('confirming that an account is deleted', () => {
  const openPanel = async () => {
    const screen = await openAccount(card);
    await screen.press(TRASH_ACCOUNT);
    await screen.press(DELETE_MOVEMENTS);
    return screen;
  };
  const askInMessage = async () => {
    const screen = await openAccount(unused);
    await screen.pressWithoutWaiting(TRASH_ACCOUNT, TRASH_ACCOUNT);
    expect(alerts()).toEqual([ASK_ACCOUNT]);
    const question = lastAlert();
    forgetAlerts();
    return { screen, question };
  };
  const pressOutside = (screen) =>
    settle(
      screen.root
        .findByType(Modal)
        .findAll(({ props }) => props.onPress && !props.children)[0].props
        .onPress,
    );
  const pressBack = (screen) =>
    settle(screen.root.findByType(Modal).props.onRequestClose);
  const waysToClose = [
    ['«Cancelar»', (screen) => screen.press(CANCEL)],
    ['the back button', pressBack],
    ['a press outside', pressOutside],
  ];

  it('deletes once from the panel', async () => {
    const screen = await openPanel();
    await screen.pressWithoutWaiting(CONFIRM, CONFIRM);

    expect(alerts()).toEqual([DELETED]);
    expect(countWrites()).toBe(1);
    expect(await stored('accounts')).toEqual([cash, unused]);
  });

  it('deletes once from the message', async () => {
    const { question } = await askInMessage();
    await question.press('Eliminar', 'Eliminar');

    expect(alerts()).toEqual([DELETED]);
    expect(countWrites()).toBe(1);
    expect(await stored('accounts')).toEqual([card, cash]);
  });

  it('is not deleted if it was cancelled first', async () => {
    const screen = await openPanel();
    await screen.pressWithoutWaiting(CANCEL, CONFIRM);

    expect(isPanelOpen(screen)).toBe(false);
    expect(countWrites()).toBe(0);
  });

  it.each(waysToClose)('%s unlocks the form', async (_name, close) => {
    const screen = await openPanel();
    await close(screen);
    expect(isPanelOpen(screen)).toBe(false);

    await screen.type('Balance', '150');
    await screen.press(SAVE_ACCOUNT);
    expect(alerts()).toEqual([UPDATED]);
  });

  it('can be pressed outside while the panel closes', async () => {
    const screen = await openPanel();
    await screen.press(CANCEL);
    const { onCancel } = screen.root.findByType(DeleteAccountModal).props;
    await settle(onCancel);
    expect(isPanelOpen(screen)).toBe(false);
  });

  it.each(waysToClose.slice(1))(
    '%s does nothing while it is being deleted',
    async (_name, close) => {
      const screen = await openPanel();
      const saveBefore = keepPress(screen, SAVE_ACCOUNT);
      const release = holdWriteNumber(1);
      await screen.pressWithoutWaiting(CONFIRM);
      await close(screen);

      expect(isPanelOpen(screen)).toBe(true);
      await expectLocked(screen, SAVE_ACCOUNT, CONFIRM, CANCEL);
      await saveBefore();
      await settle(release);
      expect(alerts()).toEqual([DELETED]);
      expect(countWrites()).toBe(1);
    },
  );

  it.each([
    ['«Cancelar»', (question) => question.press(CANCEL)],
    ['a closed message', (question) => question.dismiss()],
  ])('%s in the message unlocks the form', async (_name, close) => {
    const { screen, question } = await askInMessage();
    await close(question);
    expect(countWrites()).toBe(0);

    await screen.press(SAVE_ACCOUNT);
    expect(alerts()).toEqual([UPDATED]);
  });

  it('can be repeated from the panel after a failed write', async () => {
    const screen = await openPanel();
    failWriteNumber(1);
    await screen.pressWithoutWaiting(CONFIRM, CONFIRM);
    expect(alerts()).toEqual([
      ['Error', expect.stringMatching(/^No se pudo eliminar la cuenta/)],
    ]);
    expect(isPanelOpen(screen)).toBe(true);

    forgetAlerts();
    stopFailingWrites();
    await screen.press(CONFIRM);
    expect(alerts()).toEqual([DELETED]);
  });

  it('unlocks the form when deleting from the message fails', async () => {
    const { screen, question } = await askInMessage();
    failWriteNumber(1);
    await question.press('Eliminar', 'Eliminar');
    expect(alerts()).toEqual([
      ['Error', expect.stringMatching(/^No se pudo eliminar la cuenta/)],
    ]);

    forgetAlerts();
    stopFailingWrites();
    await screen.press(TRASH_ACCOUNT);
    await lastAlert().press('Eliminar');
    expect(alerts()).toEqual([ASK_ACCOUNT, DELETED]);
  });

  describe('when the data has changed', () => {
    const addToCard = async () =>
      setStored('adjustments', [
        ...adjustments,
        { id: 'j3', accountId: 'a1', amount: 5, date: 1 },
      ]);
    const askAgain = async () => {
      const screen = await openPanel();
      await addToCard();
      await screen.pressWithoutWaiting(CONFIRM, CONFIRM);
      expect(isPanelOpen(screen)).toBe(true);
      expect(await stored('accounts')).toEqual(data.accounts);
      return screen;
    };

    it('can confirm the new question', async () => {
      const screen = await askAgain();
      await screen.press(DELETE_MOVEMENTS);
      await screen.pressWithoutWaiting(CONFIRM, CONFIRM);
      expect(alerts()).toEqual([DELETED]);
      expect(await stored('accounts')).toEqual([cash, unused]);
      expect(await stored('adjustments')).toEqual([adjustments[1]]);
    });

    it('can cancel the new question and start again', async () => {
      const screen = await askAgain();
      await screen.press(CANCEL);
      expect(isPanelOpen(screen)).toBe(false);

      await screen.press(TRASH_ACCOUNT);
      await screen.press(DELETE_MOVEMENTS);
      await screen.press(CONFIRM);
      expect(alerts()).toEqual([DELETED]);
    });

    // An answer to the old question, not to the one with the new numbers.
    it('ignores a late press on the old question', async () => {
      const screen = await openPanel();
      const confirmBefore = screen.root
        .findAll(({ props }) => props.label === CONFIRM)
        .at(0).props.onPress;
      await addToCard();
      await screen.press(CONFIRM);
      await settle(confirmBefore);

      expect(isPanelOpen(screen)).toBe(true);
      expect(await stored('accounts')).toEqual(data.accounts);
    });

    describe('from the panel to the message', () => {
      const askInMessageNow = async () => {
        const screen = await openPanel();
        await setStored('adjustments', [adjustments[1]]);
        await screen.pressWithoutWaiting(CONFIRM, CONFIRM);
        expect(isPanelOpen(screen)).toBe(false);
        expect(alerts()).toEqual([
          [TRASH_ACCOUNT, expect.stringMatching(/^Los datos han cambiado\. /)],
        ]);
        await expectLocked(screen, SAVE_ACCOUNT, TRASH_ACCOUNT);
        const question = lastAlert();
        forgetAlerts();
        return { screen, question };
      };

      it('can be confirmed', async () => {
        const { question } = await askInMessageNow();
        await question.press('Eliminar', 'Eliminar');
        expect(alerts()).toEqual([DELETED]);
        expect(countWrites()).toBe(1);
      });

      it('can be cancelled and started again', async () => {
        const { screen, question } = await askInMessageNow();
        await question.press(CANCEL);
        expect(countWrites()).toBe(0);

        await screen.press(TRASH_ACCOUNT);
        expect(alerts()).toEqual([ASK_ACCOUNT]);
        await lastAlert().press('Eliminar');
        expect(alerts()).toEqual([ASK_ACCOUNT, DELETED]);
      });

      it('can be repeated after a failed write', async () => {
        const { screen, question } = await askInMessageNow();
        failWriteNumber(1);
        await question.press('Eliminar');
        stopFailingWrites();
        forgetAlerts();

        await screen.press(TRASH_ACCOUNT);
        await lastAlert().press('Eliminar');
        expect(alerts()).toEqual([ASK_ACCOUNT, DELETED]);
      });
    });

    it('goes from the message to the panel', async () => {
      const { screen, question } = await askInMessage();
      await setStored('adjustments', [
        ...adjustments,
        { id: 'j3', accountId: 'a3', amount: 5, date: 1 },
      ]);
      await question.press('Eliminar', 'Eliminar');
      expect(isPanelOpen(screen)).toBe(true);

      await screen.press(DELETE_MOVEMENTS);
      await screen.press(CONFIRM);
      expect(alerts()).toEqual([DELETED]);
      expect(await stored('accounts')).toEqual([card, cash]);
    });
  });
});

describe('a category', () => {
  const forms = [
    ['creating', undefined, 'Categoría creada correctamente', 2],
    ['editing', food, 'Categoría actualizada correctamente', 1],
  ];
  const askToDelete = async () => {
    const screen = await openCategory(food);
    await screen.pressWithoutWaiting(TRASH_CATEGORY, TRASH_CATEGORY);
    expect(alerts()).toEqual([ASK_CATEGORY]);
    const question = lastAlert();
    forgetAlerts();
    return { screen, question };
  };

  it.each(forms)(
    '%s it saves once, and not again',
    async (_name, category, message, count) => {
      const screen = await openCategory(category);
      await screen.type(CATEGORY_NAME, 'Viajes');
      const pressBefore = keepPress(screen, SAVE_CATEGORY);
      await screen.pressWithoutWaiting(SAVE_CATEGORY, SAVE_CATEGORY);
      await expectLocked(screen, SAVE_CATEGORY);
      await pressBefore();

      expect(alerts()).toEqual([['Éxito', message]]);
      expect(countWrites()).toBe(1);
      expect(await stored('categories')).toHaveLength(count);
    },
  );

  it.each(forms)(
    '%s it can be repeated after a failure',
    async (_name, category, message) => {
      const screen = await openCategory(category);
      await screen.type(CATEGORY_NAME, ' ');
      await screen.pressWithoutWaiting(SAVE_CATEGORY, SAVE_CATEGORY);
      await screen.type(CATEGORY_NAME, 'Viajes');
      failWriteNumber(1);
      await screen.pressWithoutWaiting(SAVE_CATEGORY, SAVE_CATEGORY);
      expect(alerts()).toEqual([
        ['Error', 'Por favor ingresa un nombre para la categoría'],
        ['Error', expect.stringMatching(/^No se pudo/)],
      ]);

      forgetAlerts();
      stopFailingWrites();
      await screen.press(SAVE_CATEGORY);
      expect(alerts()).toEqual([['Éxito', message]]);
    },
  );

  it('is deleted once, and cannot be saved again', async () => {
    const { screen, question } = await askToDelete();
    const saveBefore = keepPress(screen, SAVE_CATEGORY);
    await question.press('Eliminar', 'Eliminar');
    await expectLocked(screen, SAVE_CATEGORY, TRASH_CATEGORY);
    await saveBefore();

    expect(alerts()).toEqual([['Éxito', 'Categoría eliminada correctamente']]);
    expect(countWrites()).toBe(1);
    expect(await stored('categories')).toEqual([]);
  });

  it('is not saved while asking to delete it', async () => {
    const screen = await openCategory(food);
    await screen.pressWithoutWaiting(TRASH_CATEGORY, SAVE_CATEGORY);
    await expectLocked(screen, SAVE_CATEGORY, TRASH_CATEGORY);
    expect(alerts()).toEqual([ASK_CATEGORY]);
    expect(countWrites()).toBe(0);
  });

  it('does not ask to delete it while saving', async () => {
    const screen = await openCategory(food);
    await screen.pressWithoutWaiting(SAVE_CATEGORY, TRASH_CATEGORY);
    expect(alerts()).toEqual([
      ['Éxito', 'Categoría actualizada correctamente'],
    ]);
  });

  it.each([
    ['cancelling', (question) => question.press(CANCEL)],
    ['closing the message', (question) => question.dismiss()],
  ])('%s keeps it and unlocks the form', async (_name, close) => {
    const { screen, question } = await askToDelete();
    await close(question);
    expect(countWrites()).toBe(0);

    await screen.press(SAVE_CATEGORY);
    expect(alerts()).toEqual([
      ['Éxito', 'Categoría actualizada correctamente'],
    ]);
  });

  it('can be deleted again after a failed write', async () => {
    const { screen, question } = await askToDelete();
    failWriteNumber(1);
    await question.press('Eliminar', 'Eliminar');
    expect(alerts()).toEqual([['Error', 'No se pudo eliminar la categoría']]);

    stopFailingWrites();
    await screen.press(TRASH_CATEGORY);
    await lastAlert().press('Eliminar');
    expect(await stored('categories')).toEqual([]);
  });
});

// Not about pressing twice: what the two forms show.
describe('the forms', () => {
  it('only choose the type of a new category', async () => {
    const isTypeShown = (screen) => screen.has('INGRESOS');
    expect(isTypeShown(await openCategory())).toBe(true);
    await closeScreens();
    expect(isTypeShown(await openCategory(food))).toBe(false);
  });

  it('show an example until the account has a name', async () => {
    const screen = await openAccount();
    expect(screen.texts()).toContain('Nombre de cuenta');
    await screen.type(ACCOUNT_NAME, 'Ahorro');
    expect(screen.texts()).toContain('Ahorro');
    expect(screen.texts()).not.toContain('Nombre de cuenta');
  });

  it('ask about the stored name, not the one being typed', async () => {
    const screen = await openAccount(card);
    await screen.type(ACCOUNT_NAME, 'Otra');
    await screen.press(TRASH_ACCOUNT);
    expect(screen.texts()).toContain('Eliminar «Tarjeta»');
  });
});

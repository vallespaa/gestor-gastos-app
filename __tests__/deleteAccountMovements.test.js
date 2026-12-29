import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, ScrollView, StyleSheet, Text } from 'react-native';
import { LIGHT_COLORS } from '../shared/styles/global';
import AccountFormScreen from '../ui/features/accounts/AccountFormScreen';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import DeleteAccountModal from '../ui/features/accounts/components/DeleteAccountModal';
import OverviewScreen from '../ui/features/overview/OverviewScreen';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import { closeScreens, openScreen, settle } from './helpers/openScreen';
import { PressableType } from './helpers/pressable';
import {
  breakReads,
  breakReadsOnceWritten,
  countWrites,
  failNextRead,
  failReadNumber,
  failWriteNumber,
  holdNextRead,
  holdReadNumber,
  repairReads,
  resetStorage,
  stopFailingWrites,
  stored,
  storedText,
} from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
  useFocusEffect: jest.requireActual('@react-navigation/native').useFocusEffect,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

jest.mock('react-native-pie-chart', () => 'PieChart');

// The example of the issue: Tarjeta has 20 €, Efectivo has 60 €.
const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const savings = { id: 'a3', name: 'Ahorro' };
const food = {
  id: 'c1',
  name: 'Comida',
  type: 'GASTOS',
  color: '#ff0000',
  icon: 'cart',
};
const date = '2025-01-02T10:00:00.000Z';
const expense = {
  id: 't1',
  amount: 30,
  type: 'GASTOS',
  category: 'c1',
  account: 'a1',
  date,
  note: 'cena',
};
const transfer = {
  id: 'r1',
  fromAccountId: 'a1',
  toAccountId: 'a2',
  amount: 50,
  date,
  note: 'cajero',
};
const cardBalance = { id: 'j1', accountId: 'a1', amount: 100, date: 1 };
const cashBalance = { id: 'j2', accountId: 'a2', amount: 10, date: 1 };
const data = {
  accounts: [card, cash],
  categories: [food],
  transactions: [expense],
  transfers: [transfer],
  adjustments: [cardBalance, cashBalance],
};
const LISTS = ['accounts', 'transactions', 'transfers', 'adjustments'];
const onlyCard = { ...data, accounts: [card] };
const withSavings = { ...data, accounts: [card, cash, savings] };
const unused = {
  ...data,
  transactions: [],
  transfers: [],
  adjustments: [cashBalance],
};

// What must be stored after each choice.
const movedToCash = {
  ...data,
  accounts: [cash],
  transactions: [{ ...expense, account: 'a2' }],
  transfers: [],
  adjustments: [{ ...cardBalance, accountId: 'a2' }, cashBalance],
};
const deleted = {
  ...data,
  accounts: [cash],
  transactions: [],
  transfers: [],
  adjustments: [
    cashBalance,
    { id: expect.any(String), accountId: 'a2', amount: 50, date },
  ],
};

const TRASH = 'Eliminar cuenta';
const MOVE = 'Mover a otra cuenta';
const DELETE = 'Borrar los movimientos';
const CONFIRM_MOVE = 'Mover y eliminar la cuenta';
const CONFIRM_DELETE = 'Borrar todo y eliminar la cuenta';
const RETRY = 'Reintentar';
const DONE = ['Éxito', 'Cuenta eliminada correctamente'];
const NOT_DELETED = [
  'Error',
  'No se pudo eliminar la cuenta. No ha cambiado nada; puedes intentarlo de nuevo.',
];
const CANNOT_CHECK = [
  'No se puede eliminar',
  'No se ha podido comprobar si la cuenta tiene movimientos, así que no se ha borrado. Inténtalo de nuevo.',
];
const OUTDATED =
  'Los datos han cambiado y no se ha borrado nada. Revisa los nuevos.';

const everything = async () =>
  Object.fromEntries(
    await Promise.all(
      Object.keys(data).map(async (key) => [key, await stored(key)]),
    ),
  );
const store = (key, value) => AsyncStorage.setItem(key, JSON.stringify(value));
const alerts = () => Alert.alert.mock.calls.map((call) => call.slice(0, 2));
const alertButton = (text) =>
  Alert.alert.mock.calls.at(-1)[2].find((button) => button.text === text);
const isOpen = (screen) =>
  screen.root.findByType(DeleteAccountModal).findByType(Modal).props.visible;
const pressBack = (screen) =>
  settle(
    screen.root.findByType(DeleteAccountModal).findByType(Modal).props
      .onRequestClose,
  );

// The only button of the panel without a text.
const pressOutside = (screen) =>
  settle(
    screen.root
      .findByType(DeleteAccountModal)
      .findAll(
        (node) => node.props.onPress && node.findAllByType(Text).length === 0,
      )[0].props.onPress,
  );

// What is really pressed in the panel, not the component around it.
const panelButtons = (screen) =>
  screen.root
    .findByType(DeleteAccountModal)
    .findAllByType(PressableType)
    .filter((button) => button.findAllByType(Text).length > 0)
    .map((button) => ({
      ...button.props,
      label: button.findAllByType(Text)[0].props.children,
      style: StyleSheet.flatten(button.props.style({ pressed: false })),
    }));
const panelButton = (screen, text) =>
  panelButtons(screen).find(({ label }) => label === text);

const openForm = (...others) =>
  openScreen(AccountFormScreen, { account: card }, ...others);
const ask = async (...others) => {
  const screen = await openForm(...others);
  await screen.press(TRASH);
  return screen;
};
// The accounts offered to move to. Those of the screen behind do not count.
const options = (screen) =>
  screen.root
    .findAllByType(Modal)
    .flatMap((modal) =>
      modal.findAll(
        ({ props, parent }) =>
          props.accessibilityRole === 'radio' &&
          parent.props.accessibilityRole !== 'radio',
      ),
    )
    .map((option) => ({
      texts: option.findAllByType(Text).map(({ props }) => props.children),
      checked: option.props.accessibilityState.checked,
      press: option.props.onPress,
    }));
const chooseMove = async (screen, name = 'Efectivo') => {
  await screen.press(MOVE);
  await settle(options(screen).find(({ texts }) => texts[0] === name).press);
};
const choices = [
  ['moving', chooseMove, CONFIRM_MOVE, movedToCash],
  ['deleting', (screen) => screen.press(DELETE), CONFIRM_DELETE, deleted],
];

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage(data);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

describe('asking', () => {
  it.each([
    ['every kind of movement', {}],
    ['a transaction', { transfers: [], adjustments: [] }],
    ['a transfer', { transactions: [], adjustments: [] }],
    ['only a balance', { transactions: [], transfers: [] }],
  ])('asks what to do with an account with %s', async (_case, movements) => {
    await resetStorage({ ...data, ...movements });
    const screen = await ask();

    expect(Alert.alert).not.toHaveBeenCalled();
    expect(screen.has(MOVE)).toBe(true);
    expect(screen.has(DELETE)).toBe(true);
    expect(screen.has('Cancelar')).toBe(true);
  });

  it.each([
    ['no movements', []],
    ['only adjustments of 0 €', [{ ...cardBalance, amount: 0 }]],
  ])('only confirms for an account with %s', async (_case, own) => {
    const othersEmpty = { ...cashBalance, id: 'j3', amount: 0 };
    await resetStorage({
      ...unused,
      adjustments: [...own, cashBalance, othersEmpty],
    });
    const screen = await ask();

    expect(isOpen(screen)).toBe(false);
    expect(alerts()).toEqual([
      [
        'Eliminar cuenta',
        '¿Estás seguro que deseas eliminar esta cuenta? Esta acción no se puede deshacer.',
      ],
    ]);
    const { onPress } = alertButton('Eliminar');
    Alert.alert.mockClear();
    await settle(onPress);
    expect(alerts()).toEqual([DONE]);
    expect(await everything()).toEqual({
      ...unused,
      accounts: [cash],
      adjustments: [cashBalance, othersEmpty],
    });
  });

  it('offers every other account with its balance and none chosen', async () => {
    await resetStorage(withSavings);
    const screen = await ask();
    await screen.press(MOVE);

    expect(
      options(screen).map(({ texts, checked }) => [...texts, checked]),
    ).toEqual([
      ['Efectivo', '60.00 €', false],
      ['Ahorro', '0.00 €', false],
    ]);
    await expect(screen.press(CONFIRM_MOVE)).rejects.toThrow('is disabled');
  });

  it('cannot move when there is no other account', async () => {
    await resetStorage(onlyCard);
    const screen = await ask();
    expect(screen.has(MOVE)).toBe(false);
    expect(screen.has(DELETE)).toBe(true);
    expect(screen.has('Cancelar')).toBe(true);
  });

  it('says how many movements there are and what each choice changes', async () => {
    await resetStorage({
      ...data,
      adjustments: [...data.adjustments, { ...cardBalance, amount: 0 }],
    });
    const screen = await ask();
    expect(screen.texts()).toContain(
      'La cuenta tiene 3 movimientos y un saldo de 20.00 €.',
    );

    await chooseMove(screen);
    expect(screen.texts()).toContain('Efectivo pasa de 60.00 € a 80.00 €.');
    expect(screen.texts()).toContain('El total sigue en 80.00 €.');

    await screen.press('Cancelar');
    await screen.press(TRASH);
    await screen.press(DELETE);
    expect(screen.texts()).toContain('El total pasa de 80.00 € a 60.00 €.');
    expect(screen.texts().join(' ')).toMatch(
      /Los gastos e ingresos también desaparecen de los resúmenes\. No se puede deshacer\./,
    );
  });

  it('opens the panel only when asked, with the name of the account', async () => {
    const screen = await openForm();
    expect(isOpen(screen)).toBe(false);
    await screen.press(TRASH);
    expect(isOpen(screen)).toBe(true);
    expect(screen.texts()).toContain('Eliminar «Tarjeta»');
    expect(screen.texts()).not.toContain(OUTDATED);
  });

  it.each([
    [1, [expense], '1 movimiento', '-30.00', 'él'],
    [
      2,
      [expense, { ...expense, id: 't2' }],
      '2 movimientos',
      '-60.00',
      'ellos',
    ],
  ])('agrees with %s movements', async (_n, transactions, count, sum, them) => {
    await resetStorage({ ...unused, transactions });
    const screen = await ask();
    expect(screen.texts()).toContain(
      `La cuenta tiene ${count} y un saldo de ${sum} €.`,
    );
    expect(screen.texts()).toContain(`¿Qué quieres hacer con ${them}?`);
  });

  it('says what happens to the transfers with other accounts', async () => {
    const screen = await ask();
    await screen.press(MOVE);
    expect(screen.texts()).toContain(
      'Elige la cuenta de destino. Las transferencias entre las dos cuentas se quitan, porque el dinero queda en la misma.',
    );
    await screen.press('Cancelar');
    await screen.press(TRASH);
    await screen.press(DELETE);
    expect(screen.texts()).toContain(
      'Las demás cuentas conservan su saldo: cada transferencia con ellas se sustituye por un ajuste.',
    );
  });

  it('can be cancelled in the simple confirmation', async () => {
    await resetStorage(unused);
    await ask();
    expect(Alert.alert.mock.calls[0][2]).toEqual([
      { text: 'Cancelar', style: 'cancel', onPress: expect.any(Function) },
      {
        text: 'Eliminar',
        style: 'destructive',
        onPress: expect.any(Function),
      },
    ]);
  });

  it('shows which account is chosen and when it cannot be confirmed', async () => {
    await resetStorage(withSavings);
    const screen = await ask();
    await screen.press(MOVE);
    const look = (label) => panelButton(screen, label).style;
    const isDimmed = (label) => look(label).opacity < 1;
    const chosen = () =>
      ['Efectivo', 'Ahorro'].filter(
        (label) => look(label).borderColor === LIGHT_COLORS.accent,
      );
    expect(chosen()).toEqual([]);
    expect(isDimmed('Efectivo')).toBe(false);
    expect(isDimmed(CONFIRM_MOVE)).toBe(true);

    await settle(panelButton(screen, 'Efectivo').onPress);
    expect(chosen()).toEqual(['Efectivo']);
    expect(isDimmed(CONFIRM_MOVE)).toBe(false);
  });

  // Added in this order, 0.30 - (0.10 + 0.20) is a little less than 0.
  it('never shows a balance of -0.00 €', async () => {
    await resetStorage({
      ...data,
      transactions: [
        { ...expense, amount: 0.1 },
        { ...expense, id: 't2', amount: 0.2 },
      ],
      transfers: [],
      adjustments: [{ ...cardBalance, amount: 0.3 }],
    });
    const screen = await ask();
    expect(screen.texts()).toContain(
      'La cuenta tiene 3 movimientos y un saldo de 0.00 €.',
    );
  });

  const expectRealFigures = async (screen) => {
    expect(screen.texts()).toContain(
      'La cuenta tiene 3 movimientos y un saldo de 20.00 €.',
    );
    await chooseMove(screen);
    expect(screen.texts()).toContain('Efectivo pasa de 60.00 € a 80.00 €.');
  };

  it('ignores a balance typed and not saved', async () => {
    const screen = await openForm();
    await screen.type('Balance', '999');
    await screen.press(TRASH);
    await expectRealFigures(screen);
  });

  it.each(
    LISTS.flatMap((key) => [
      [key, 'have not loaded', holdNextRead],
      [key, 'failed to load', failNextRead],
    ]),
  )('uses what is stored when the %s %s', async (key, _case, prepare) => {
    prepare(key);
    await expectRealFigures(await ask());
  });

  it.each(LISTS)('offers nothing when the %s cannot be read', async (key) => {
    const screen = await openForm();
    breakReads(key);
    await screen.press(TRASH);

    expect(isOpen(screen)).toBe(false);
    expect(alerts()).toEqual([CANNOT_CHECK]);
    expect(await everything()).toEqual(data);

    repairReads();
    await screen.press(TRASH);
    expect(isOpen(screen)).toBe(true);
  });

  const steps = [
    ['the first step', () => {}],
    ['choosing the account', (screen) => screen.press(MOVE)],
    ['confirming the move', chooseMove],
    ['confirming the deletion', (screen) => screen.press(DELETE)],
  ];
  const exits = [
    ['Cancelar', (screen) => screen.press('Cancelar')],
    ['the back button of Android', pressBack],
    ['a press outside', pressOutside],
  ];
  it.each(
    steps.flatMap(([step, reach]) =>
      exits.map(([exit, leave]) => [exit, step, reach, leave]),
    ),
  )('changes nothing with %s in %s', async (_exit, _step, reach, leave) => {
    const screen = await ask();
    await reach(screen);
    failWriteNumber(0); // counts from here
    await leave(screen);

    expect(isOpen(screen)).toBe(false);
    expect(countWrites()).toBe(0);
    expect(await everything()).toEqual(data);
    expect(alerts()).toEqual([]);
    expect(screen.goBack).not.toHaveBeenCalled();
  });
});

// With a small screen and large text, whatever does not scroll is out of reach.
it.each(choices)('scrolls the whole panel when %s', async (_name, choose) => {
  const screen = await ask();
  await choose(screen);
  // Only the current step is left.
  expect(screen.has(MOVE)).toBe(false);
  expect(screen.has(DELETE)).toBe(false);

  const panel = screen.root.findByType(DeleteAccountModal).findByType(Modal);
  const scrolls = panel.findAllByType(ScrollView);
  expect(scrolls).toHaveLength(1);
  expect(scrolls[0].findAllByType(Text)).toHaveLength(
    panel.findAllByType(Text).length,
  );
});

it.each([MOVE, DELETE])('starts the step of "%s" at the top', async (label) => {
  const screen = await ask();
  const scroll = () =>
    screen.root.findByType(DeleteAccountModal).findByType(ScrollView).instance;
  const before = scroll();
  expect(before).toBeTruthy();
  await screen.press(label);
  expect(scroll()).not.toBe(before);
});

describe('moving', () => {
  it('leaves the example of the issue as it says', async () => {
    const screen = await ask(AccountsScreen, TransactionsScreen);
    await chooseMove(screen);
    await screen.press(CONFIRM_MOVE);

    expect(alerts()).toEqual([DONE]);
    expect(await everything()).toEqual(movedToCash);
    expect(screen.has('Efectivo60.00 €')).toBe(false);
    expect(screen.has('Efectivo80.00 €')).toBe(true);
    expect(screen.texts()).toContain('80.00€');
    await settle(alertButton('OK').onPress);
    expect(screen.goBack).toHaveBeenCalledTimes(1);
  });

  it('keeps a transfer with a third account', async () => {
    await resetStorage(withSavings);
    const screen = await ask(AccountsScreen);
    await chooseMove(screen, 'Ahorro');
    await screen.press(CONFIRM_MOVE);

    expect(await everything()).toEqual({
      ...withSavings,
      accounts: [cash, savings],
      transactions: [{ ...expense, account: 'a3' }],
      transfers: [{ ...transfer, fromAccountId: 'a3' }],
      adjustments: [{ ...cardBalance, accountId: 'a3' }, cashBalance],
    });
    expect(screen.has('Ahorro20.00 €')).toBe(true);
    expect(screen.has('Efectivo60.00 €')).toBe(true);
  });

  it('does not change the summaries', async () => {
    const summary = async () => {
      const screen = await openScreen(OverviewScreen, { period: 'MONTH' });
      const texts = screen.texts();
      await closeScreens();
      return texts;
    };
    const today = { ...expense, date: new Date().toISOString() };
    await resetStorage({ ...data, transactions: [today] });
    const before = await summary();
    expect(before.join(' ')).toMatch(/30\.00/);

    const screen = await ask();
    await chooseMove(screen);
    await screen.press(CONFIRM_MOVE);
    expect((await stored('transactions'))[0].account).toBe('a2');
    await closeScreens();

    expect(await summary()).toEqual(before);
  });
});

describe('deleting', () => {
  it('leaves the example of the issue as it says', async () => {
    const screen = await ask(AccountsScreen, TransactionsScreen);
    await screen.press(DELETE);
    await screen.press(CONFIRM_DELETE);

    expect(alerts()).toEqual([DONE]);
    expect(await everything()).toEqual(deleted);
    expect(screen.has('Efectivo60.00 €')).toBe(true);
    expect(screen.texts()).toContain('60.00€');
  });

  it('can delete the last account', async () => {
    await resetStorage({ ...onlyCard, transfers: [], adjustments: [] });
    const screen = await ask();
    await screen.press(DELETE);
    await screen.press(CONFIRM_DELETE);
    expect(await stored('accounts')).toEqual([]);
    expect(await stored('transactions')).toEqual([]);
  });
});

// Old and unknown fields, in an order the app does not use, must survive.
it.each(choices)(
  '%s stores the movements of other accounts exactly as they were',
  async (_name, choose, confirm) => {
    const others = {
      transactions: [
        { note: null, id: 7, extra: { a: [1, null] }, amount: '3,5' },
        { account: 'a2', type: 'OTRO', id: 't9', amount: 1.005 },
        { account: 'gone', id: 't8', amount: 0 },
      ],
      transfers: [
        { toAccountId: 'gone', amount: '5', fromAccountId: 'a2', old: true },
        { fromAccountId: 'a2', id: 'r9', toAccountId: 'a2', amount: 4 },
      ],
      adjustments: [
        { date: null, amount: 0, accountId: 'a2', id: 'j9', reason: 'x' },
        { accountId: 'gone', amount: 2 },
      ],
    };
    // Its own movements go first, so that the others are not just a prefix.
    await resetStorage({
      ...data,
      transactions: [expense, ...others.transactions],
      transfers: [transfer, ...others.transfers],
      adjustments: [cardBalance, ...others.adjustments],
    });
    const screen = await ask();
    await choose(screen);
    await screen.press(confirm);

    expect(alerts()).toEqual([DONE]);
    for (const [key, items] of Object.entries(others)) {
      const text = JSON.stringify(items).slice(1, -1);
      expect(await storedText(key)).toContain(text);
    }
  },
);

describe.each(choices)(
  'all or nothing when %s',
  (_name, choose, confirm, result) => {
    it('changes nothing if any write fails, and can be repeated', async () => {
      // Fail the first write, then the second... until none is left to fail.
      for (let number = 1; ; number++) {
        await resetStorage(data);
        Alert.alert.mockClear();
        const screen = await ask();
        await choose(screen);
        failWriteNumber(number);
        await screen.press(confirm);
        if (countWrites() < number) {
          expect(number).toBe(2); // a single write for the four lists
          break;
        }
        expect(alerts()).toEqual([NOT_DELETED]);
        expect(await everything()).toEqual(data);
        expect(screen.goBack).not.toHaveBeenCalled();

        stopFailingWrites();
        Alert.alert.mockClear();
        await screen.press(confirm);
        expect(alerts()).toEqual([DONE]);
        expect(await everything()).toEqual(result);
        await closeScreens();
      }
    });

    it.each(LISTS)(
      'changes nothing if the %s cannot be read when confirming',
      async (key) => {
        const screen = await ask();
        await choose(screen);
        breakReads(key);
        await screen.press(confirm);

        expect(alerts()).toEqual([CANNOT_CHECK]);
        expect(isOpen(screen)).toBe(false);
        expect(await everything()).toEqual(data);
      },
    );

    it('asks again if there is one more movement', async () => {
      const screen = await ask();
      await choose(screen);
      const more = [expense, { ...expense, id: 't2', amount: 5 }];
      await store('transactions', more);
      await screen.press(confirm);

      expect(await everything()).toEqual({ ...data, transactions: more });
      expect(alerts()).toEqual([]);
      expect(screen.texts()).toContain(OUTDATED);
      expect(screen.texts()).toContain(
        'La cuenta tiene 4 movimientos y un saldo de 15.00 €.',
      );
      // From the start, with nothing chosen.
      expect(screen.has(MOVE)).toBe(true);
      expect(screen.has(confirm)).toBe(false);

      await choose(screen);
      await screen.press(confirm);
      expect(alerts()).toEqual([DONE]);
      expect(await stored('accounts')).toEqual([cash]);
    });

    it('runs once when it is pressed twice', async () => {
      const screen = await ask();
      await choose(screen);
      failWriteNumber(0); // counts from here
      await screen.pressWithoutWaiting(confirm, confirm);

      expect(countWrites()).toBe(1);
      expect(alerts()).toEqual([DONE]);
      expect(await everything()).toEqual(result);
    });

    it('works with what is really pressed, announced as buttons', async () => {
      const screen = await ask();
      await choose(screen);
      const { accessibilityRole, onPress } = panelButton(screen, confirm);
      expect(accessibilityRole).toBe('button');
      await settle(onPress);

      expect(alerts()).toEqual([DONE]);
      expect(isOpen(screen)).toBe(false);
      expect(await everything()).toEqual(result);
    });

    it('nothing in the panel can be pressed once it is running', async () => {
      const screen = await ask();
      await choose(screen);
      const release = holdReadNumber('transfers', 1);
      await screen.pressWithoutWaiting(confirm);
      const enabled = panelButtons(screen)
        .filter(({ disabled }) => !disabled)
        .map(({ label }) => label);
      expect(panelButton(screen, 'Cancelar')).toBeTruthy();
      expect(enabled).toEqual([]);
      await settle(release);
    });

    it('says so if the new data cannot be read when asking again', async () => {
      const screen = await ask();
      await choose(screen);
      await store('transactions', []);
      failReadNumber('accounts', 2); // the check reads it first
      await screen.press(confirm);

      expect(alerts()).toEqual([CANNOT_CHECK]);
      expect(isOpen(screen)).toBe(false);
      expect(await everything()).toEqual({ ...data, transactions: [] });
      await screen.press(TRASH);
      expect(isOpen(screen)).toBe(true);
    });

    it('cannot be cancelled once it is running', async () => {
      const screen = await ask();
      await choose(screen);
      const release = holdReadNumber('transfers', 1);
      await screen.pressWithoutWaiting(confirm);
      await pressBack(screen);
      expect(isOpen(screen)).toBe(true);
      await settle(release);
      expect(alerts()).toEqual([DONE]);
    });

    it.each(LISTS)(
      'is done if the %s cannot be read back, and retrying shows it all',
      async (key) => {
        const screen = await ask(AccountsScreen, TransactionsScreen);
        await choose(screen);
        breakReadsOnceWritten(key);
        await screen.press(confirm);

        expect(alerts()).toEqual([DONE]);
        expect(await everything()).toEqual(result);
        expect(screen.has(RETRY)).toBe(true);
        const accountsShown = screen.root.findByType(AccountsScreen);
        const cards = accountsShown.findAll(
          ({ props, type }) =>
            type === 'Text' && props.testID?.startsWith('saldo-'),
        );
        if (key === 'accounts') expect(cards).toEqual([]);
        else {
          expect(cards.map(({ props }) => props.children)).toEqual(['—']);
          expect(screen.texts().filter((t) => /\d\.\d\d ?€$/.test(t))).toEqual(
            [],
          );
        }

        repairReads();
        for (let i = 0; i < 3 && screen.has(RETRY); i++) {
          await screen.press(RETRY);
        }
        expect(screen.has(RETRY)).toBe(false);
        const total = result === movedToCash ? '80.00' : '60.00';
        expect(screen.has(`Efectivo${total} €`)).toBe(true);
        expect(screen.texts()).toContain(`${total}€`);
      },
    );

    it.each(LISTS)(
      'shows no mixed balance while the %s are read back',
      async (key) => {
        const screen = await openForm(AccountsScreen, TransactionsScreen);
        const shown = () => [
          ...['Tarjeta20.00 €', 'Efectivo60.00 €', 'Efectivo80.00 €'].filter(
            (label) => screen.has(label),
          ),
          ...screen.texts().filter((text) => /\d€$/.test(text)),
        ];
        const before = shown();
        expect(before).toEqual(
          expect.arrayContaining([
            'Tarjeta20.00 €',
            'Efectivo60.00 €',
            '80.00€',
          ]),
        );

        await screen.press(TRASH);
        await choose(screen);
        // Reads of this list from here: the check, for the accounts also the
        // write itself, and then the one that is held.
        const release = holdReadNumber(key, key === 'accounts' ? 3 : 2);
        await screen.pressWithoutWaiting(confirm);
        expect(await everything()).toEqual(result);
        expect(screen.texts().filter((text) => /\d€$/.test(text))).toEqual(
          before.filter((text) => /\d€$/.test(text)),
        );
        const cards = () =>
          screen.root
            .findByType(AccountsScreen)
            .findAll(
              ({ props, type }) =>
                type === 'Text' && props.testID?.startsWith('saldo-'),
            )
            .map(({ props }) => props.children);
        expect(cards()).toEqual(['20.00 €', '60.00 €']);

        await settle(release);
        const total = result === movedToCash ? '80.00' : '60.00';
        expect(cards()).toEqual([`${total} €`]);
        expect(screen.texts()).toContain(`${total}€`);
      },
    );

    it('waits for a retry pressed while reading back', async () => {
      failNextRead('transactions');
      const screen = await openForm(AccountsScreen, TransactionsScreen);
      await screen.press(TRASH);
      await choose(screen);
      const release = holdReadNumber('transfers', 2);
      await screen.pressWithoutWaiting(confirm);
      await screen.press(RETRY);
      expect(screen.texts().filter((t) => /^\d.*\.\d\d€$/.test(t))).toEqual([]);

      await settle(release);
      expect(screen.has(RETRY)).toBe(false);
      const total = result === movedToCash ? '80.00' : '60.00';
      expect(screen.has(`Efectivo${total} €`)).toBe(true);
    });
  },
);

it('asks again if the chosen account is no longer there', async () => {
  await resetStorage(withSavings);
  const screen = await ask();
  await chooseMove(screen, 'Ahorro');
  await store('accounts', data.accounts);
  await screen.press(CONFIRM_MOVE);

  expect(await everything()).toEqual(data);
  expect(screen.texts()).toContain(OUTDATED);
  await screen.press(MOVE);
  expect(options(screen).map(({ texts }) => texts[0])).toEqual(['Efectivo']);
});

it('asks about a movement added while confirming an unused account', async () => {
  await resetStorage(unused);
  const screen = await ask();
  const { onPress } = alertButton('Eliminar');
  Alert.alert.mockClear();
  await store('transactions', [expense]);
  await settle(onPress);

  expect(alerts()).toEqual([]);
  expect(await everything()).toEqual({ ...unused, transactions: [expense] });
  expect(screen.texts()).toContain(OUTDATED);
  expect(screen.has(MOVE)).toBe(true);
});

it('confirms again if there are no movements left', async () => {
  const screen = await ask();
  await screen.press(DELETE);
  for (const key of ['transactions', 'transfers', 'adjustments']) {
    await store(key, unused[key]);
  }
  await screen.press(CONFIRM_DELETE);

  expect(isOpen(screen)).toBe(false);
  expect(await everything()).toEqual(unused);
  expect(alerts()).toEqual([
    ['Eliminar cuenta', expect.stringMatching(/^Los datos han cambiado\. /)],
  ]);
});

// The form is still there until the message is closed: saving a balance would
// store an adjustment of an account that no longer exists.
it('cannot save the account once it is deleted', async () => {
  const screen = await openForm();
  await screen.type('Balance', '999');
  await screen.press(TRASH);
  await screen.press(DELETE);
  await screen.press(CONFIRM_DELETE);

  await expect(screen.press('Guardar cuenta')).rejects.toThrow('is disabled');
  await expect(screen.press(TRASH)).rejects.toThrow('is disabled');
});

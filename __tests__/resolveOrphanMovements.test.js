import AsyncStorage from '@react-native-async-storage/async-storage';
import { Alert, Modal, StyleSheet, Text } from 'react-native';
import AccountsScreen from '../ui/features/accounts/AccountsScreen';
import MovementsPanel from '../ui/features/accounts/components/MovementsPanel';
import TransactionsScreen from '../ui/features/transactions/TransactionsScreen';
import {
  closeScreens,
  navigation,
  openScreen,
  settle,
} from './helpers/openScreen';
import { PressableType } from './helpers/pressable';
import {
  breakReads,
  breakReadsOnceWritten,
  countWrites,
  failNextRead,
  failWriteNumber,
  holdNextRead,
  holdReadNumber,
  holdWriteNumber,
  repairReads,
  resetStorage,
  setStored,
  stopFailingWrites,
  stored,
  storedText,
} from './helpers/storageFaults';

jest.mock('@react-navigation/native', () => ({
  useNavigation: () => require('./helpers/openScreen').navigation.current,
}));
jest.mock(
  'react-native-safe-area-context',
  () => require('react-native-safe-area-context/jest/mock').default,
);

// The example of the issue: 100 € in Tarjeta and two expenses of 12,50 €
// without an account.
const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const date = '2025-01-02T10:00:00.000Z';
const expense = {
  id: 't1',
  amount: 12.5,
  type: 'GASTOS',
  category: 'c1',
  date,
  note: 'cena',
};
const example = {
  accounts: [card, cash],
  categories: [
    { id: 'c1', name: 'Comida', type: 'GASTOS', color: '#f00', icon: 'cart' },
  ],
  transactions: [expense, { ...expense, id: 't2', account: 'gone' }],
  transfers: [],
  adjustments: [{ id: 'j1', accountId: 'a1', amount: 100, date: 1 }],
};

const RESOLVE = 'Resolver';
const MOVE = 'Mover a una cuenta';
const DELETE = 'Borrar los movimientos';
const CONFIRM_MOVE = 'Mover los movimientos';
const CONFIRM_DELETE = 'Borrar los movimientos sin cuenta';

const open = () => openScreen(AccountsScreen, {}, TransactionsScreen);
// The accounts offered to move to, as they are read.
const destinations = (screen) =>
  screen.root
    .findByType(MovementsPanel)
    .findAll(
      ({ props, parent }) =>
        props.accessibilityRole === 'radio' &&
        parent.props.accessibilityRole !== 'radio',
    )
    .map((option) => ({
      texts: option.findAllByType(Text).map(({ props }) => props.children),
      checked: option.props.accessibilityState.checked,
      press: option.props.onPress,
    }));
const chooseMove = async (screen, name = 'Tarjeta') => {
  await screen.press(MOVE);
  await settle(
    destinations(screen).find(({ texts }) => texts[0] === name).press,
  );
};

// What the header of the list says, and the total of the accounts.
const totals = (screen) => {
  const texts = screen.texts();
  return [
    texts.find((text) => /^-?\d+\.\d\d€$/.test(text)),
    texts[texts.indexOf('TOTAL:') + 1],
  ];
};

const NOTICE = '2 movimientos sin cuenta (-25.00 €)';
const RETRY = 'Reintentar';
const MOVED = ['Éxito', 'Movimientos movidos correctamente'];
const DELETED = ['Éxito', 'Movimientos borrados correctamente'];
const NOT_CHANGED = [
  'Error',
  'No se pudieron cambiar los movimientos. No ha cambiado nada; puedes intentarlo de nuevo.',
];
const CANNOT_CHECK = [
  'No se puede continuar',
  'No se han podido comprobar los movimientos sin cuenta, así que no ha cambiado nada. Inténtalo de nuevo.',
];
const OUTDATED =
  'Los datos han cambiado y no se ha hecho nada. Revisa los nuevos.';
const LISTS = ['accounts', 'transactions', 'transfers', 'adjustments'];
const MOVEMENT_LISTS = LISTS.slice(1);

const movedToCard = {
  ...example,
  transactions: example.transactions.map((t) => ({ ...t, account: 'a1' })),
};
const deleted = { ...example, transactions: [] };
const choices = [
  ['moving', chooseMove, CONFIRM_MOVE, movedToCard, MOVED, '75.00'],
  [
    'deleting',
    (screen) => screen.press(DELETE),
    CONFIRM_DELETE,
    deleted,
    DELETED,
    '100.00',
  ],
];

const everything = async () =>
  Object.fromEntries(
    await Promise.all(
      Object.keys(example).map(async (key) => [key, await stored(key)]),
    ),
  );
const alerts = () => Alert.alert.mock.calls.map((call) => call.slice(0, 2));
const panelOf = (screen) => screen.root.findByType(MovementsPanel);
// Without movements to resolve there is no panel at all.
const isOpen = (screen) =>
  screen.root
    .findAllByType(MovementsPanel)
    .some((panel) => panel.findByType(Modal).props.visible);
const pressBack = (screen) =>
  settle(panelOf(screen).findByType(Modal).props.onRequestClose);
const pressOutside = (screen) =>
  settle(
    panelOf(screen).findAll(
      (node) => node.props.onPress && node.findAllByType(Text).length === 0,
    )[0].props.onPress,
  );
const noticeOf = (screen) =>
  screen.texts().find((text) => /sin cuenta \(/.test(text));
const ask = async () => {
  const screen = await open();
  await screen.press(RESOLVE);
  return screen;
};

beforeEach(async () => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  await resetStorage(example);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

describe('the example of the issue', () => {
  it('says how many there are and their sum, and moves them', async () => {
    const screen = await open();
    expect(totals(screen)).toEqual(['75.00€', '100.00 €']);
    expect(screen.texts()).toContain(NOTICE);

    await screen.press(RESOLVE);
    await chooseMove(screen);
    await screen.press(CONFIRM_MOVE);
    expect(totals(screen)).toEqual(['75.00€', '75.00 €']);
    expect(screen.has(RESOLVE)).toBe(false);
  });

  it('deletes them', async () => {
    const screen = await open();
    await screen.press(RESOLVE);
    await screen.press(DELETE);
    await screen.press(CONFIRM_DELETE);
    expect(totals(screen)).toEqual(['100.00€', '100.00 €']);
    expect(screen.has(RESOLVE)).toBe(false);
  });
});

const transfer = {
  id: 'r1',
  fromAccountId: 'gone',
  toAccountId: 'a2',
  amount: 50,
  date,
  note: 'cajero',
};
const lost = { ...transfer, id: 'r2', toAccountId: 'gone2' };

describe('the notice', () => {
  it.each([
    ['an expense', { transactions: [expense] }, '1 movimiento', '-12.50'],
    [
      'an adjustment',
      {
        adjustments: [
          ...example.adjustments,
          { id: 'j2', accountId: 'gone', amount: 5, date: 1 },
        ],
      },
      '1 movimiento',
      '5.00',
    ],
    [
      'a transfer to an account',
      { transfers: [transfer] },
      '1 movimiento',
      '-50.00',
    ],
    [
      'only a transfer between two that are gone',
      { transfers: [lost] },
      '1 movimiento',
      '0.00',
    ],
    [
      'that transfer and other movements',
      {
        transactions: [expense],
        transfers: [lost, transfer, { ...transfer, id: 'r3', amount: 0.5 }],
      },
      '4 movimientos',
      '-63.00',
    ],
  ])(
    'says the header minus the accounts with %s',
    async (_case, movements, count, sum) => {
      await resetStorage({ ...example, transactions: [], ...movements });
      const screen = await open();
      expect(noticeOf(screen)).toBe(`${count} sin cuenta (${sum} €)`);
      const [header, accounts] = totals(screen).map(parseFloat);
      expect((header - accounts).toFixed(2)).toBe(sum);
    },
  );

  it.each([
    ['nothing without an account', []],
    ['only an adjustment of 0 €', [{ id: 'j2', amount: 0, date: 1 }]],
  ])('is not there with %s', async (_case, more) => {
    await resetStorage({
      ...example,
      transactions: [{ ...expense, account: 'a1' }],
      transfers: [{ ...transfer, fromAccountId: 'a1' }],
      adjustments: [...example.adjustments, ...more],
    });
    const screen = await open();
    expect(noticeOf(screen)).toBeUndefined();
    expect(screen.has(RESOLVE)).toBe(false);
    expect(isOpen(screen)).toBe(false);
  });

  // Every movement has its account here: nothing may say otherwise.
  const complete = {
    ...movedToCard,
    transfers: [{ ...transfer, fromAccountId: 'a1' }],
  };
  const saysMissing = (screen) => screen.texts().join().includes('in cuenta');

  it.each(LISTS)('says nothing while the %s load or fail', async (key) => {
    await resetStorage(complete);
    const release = holdNextRead(key);
    const screen = await open();
    expect(saysMissing(screen)).toBe(false);
    await settle(release);
    expect(saysMissing(screen)).toBe(false);
    await closeScreens();

    failNextRead(key);
    const failed = await open();
    expect(failed.has(RETRY)).toBe(true);
    expect(saysMissing(failed)).toBe(false);
  });

  it.each(LISTS)('waits for the %s when there are some', async (key) => {
    const release = holdNextRead(key);
    const screen = await open();
    expect(screen.has(RESOLVE)).toBe(false);
    await settle(release);
    expect(noticeOf(screen)).toBe(NOTICE);
  });
});

describe('asking', () => {
  it('offers every account with its balance and none chosen', async () => {
    const screen = await ask();
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Movimientos sin cuenta',
        'Hay 2 movimientos sin cuenta, con un saldo de -25.00 € que no está en ninguna cuenta.',
      ]),
    );
    expect(screen.texts()).not.toContain(OUTDATED);
    await screen.press(MOVE);
    expect(
      destinations(screen).map(({ texts, checked }) => [...texts, checked]),
    ).toEqual([
      ['Tarjeta', '100.00 €', false],
      ['Efectivo', '0.00 €', false],
    ]);
    await expect(screen.press(CONFIRM_MOVE)).rejects.toThrow('is disabled');
  });

  it('says what each choice changes', async () => {
    const screen = await ask();
    await chooseMove(screen);
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Elige la cuenta de destino. Las transferencias entre ella y una cuenta que ya no existe se quitan, porque el dinero queda en la misma.',
        'Tarjeta pasa de 100.00 € a 75.00 €.',
        'El total pasa de 100.00 € a 75.00 €.',
      ]),
    );
    await screen.press('Cancelar');
    await screen.press(RESOLVE);
    await screen.press(DELETE);
    expect(screen.texts()).toEqual(
      expect.arrayContaining([
        'Se borran los movimientos sin cuenta. Los gastos e ingresos también desaparecen de los resúmenes. No se puede deshacer.',
        'Las cuentas conservan su saldo: cada transferencia con ellas se sustituye por un ajuste.',
        'El balance de la pantalla principal pasa de 75.00 € a 100.00 €.',
      ]),
    );
  });

  it.each([
    [0, undefined],
    [
      1,
      'También se quita, con su nota, 1 transferencia entre cuentas que ya no existen. No cambia ningún saldo.',
    ],
    [
      2,
      'También se quitan, con sus notas, 2 transferencias entre cuentas que ya no existen. No cambia ningún saldo.',
    ],
  ])('says when moving loses %s transfers', async (count, text) => {
    const transfers = [transfer, lost, { ...lost, id: 'r3' }];
    await resetStorage({
      ...example,
      transfers: transfers.slice(0, 1 + count),
    });
    const screen = await ask();
    await screen.press(MOVE);
    expect(screen.texts().find((t) => t.startsWith('También'))).toBe(text);
  });

  it('can only delete when there is no account', async () => {
    await resetStorage({ ...example, accounts: [], adjustments: [] });
    const screen = await ask();
    expect(screen.has(MOVE)).toBe(false);
    await screen.press(DELETE);
    await screen.press(CONFIRM_DELETE);
    expect(await stored('transactions')).toEqual([]);
  });

  it('uses what is stored, not what the screen loaded', async () => {
    const screen = await open();
    await setStored('transactions', [expense]);
    await screen.press(RESOLVE);
    expect(screen.texts()).toContain(
      'Hay 1 movimiento sin cuenta, con un saldo de -12.50 € que no está en ninguna cuenta.',
    );
  });

  it.each(LISTS)('offers nothing when the %s cannot be read', async (key) => {
    const screen = await open();
    breakReads(key);
    await screen.press(RESOLVE);
    expect(isOpen(screen)).toBe(false);
    expect(alerts()).toEqual([CANNOT_CHECK]);

    repairReads();
    await screen.press(RESOLVE);
    expect(isOpen(screen)).toBe(true);
  });

  it('says so when there are none left', async () => {
    const screen = await open();
    await setStored('transactions', []);
    await screen.press(RESOLVE);
    expect(isOpen(screen)).toBe(false);
    expect(alerts()).toEqual([
      ['Atención', 'Ya no hay movimientos sin cuenta.'],
    ]);
    expect(countWrites()).toBe(0);
  });

  it('opens nothing over another screen', async () => {
    const screen = await openScreen(AccountsScreen);
    const release = holdReadNumber('transfers', 1);
    await screen.pressWithoutWaiting(RESOLVE);
    navigation.current.isFocused = () => false;
    await settle(release);
    expect(isOpen(screen)).toBe(false);
    expect(alerts()).toEqual([]);

    navigation.current.isFocused = () => true;
    await screen.press(RESOLVE);
    expect(isOpen(screen)).toBe(true);
  });

  it('asks once when it is pressed twice', async () => {
    const screen = await open();
    const release = holdReadNumber('transfers', 1);
    await screen.pressWithoutWaiting(RESOLVE, RESOLVE);
    await expect(screen.press(RESOLVE)).rejects.toThrow('is disabled');
    const button = screen.root
      .findAllByType(PressableType)
      .find((node) => node.findAllByType(Text)[0]?.props.children === RESOLVE);
    expect(button.props.accessibilityRole).toBe('button');
    expect(
      StyleSheet.flatten(button.props.style({ pressed: false })).opacity,
    ).toBeLessThan(1);
    AsyncStorage.getItem.mockClear();
    await settle(release);
    expect(AsyncStorage.getItem).toHaveBeenCalledTimes(1); // the adjustments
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
    await leave(screen);
    expect(isOpen(screen)).toBe(false);
    expect(countWrites()).toBe(0);
    expect(alerts()).toEqual([]);

    await screen.press(RESOLVE);
    expect(isOpen(screen)).toBe(true);
  });
});

// The other account of each transfer keeps its balance when deleting.
it('leaves an adjustment for a transfer when deleting', async () => {
  await resetStorage({ ...example, transfers: [transfer, lost] });
  const screen = await ask();
  await screen.press(DELETE);
  await screen.press(CONFIRM_DELETE);
  expect(await everything()).toEqual({
    ...deleted,
    adjustments: [
      ...example.adjustments,
      { id: expect.any(String), accountId: 'a2', amount: 50, date },
    ],
  });
  expect(screen.has('Efectivo50.00 €')).toBe(true);
  expect(totals(screen)).toEqual(['150.00€', '150.00 €']);
});

it('drops the transfers with the chosen account when moving', async () => {
  await resetStorage({ ...example, transfers: [transfer, lost] });
  const screen = await ask();
  await chooseMove(screen, 'Efectivo');
  expect(screen.texts()).toContain('Efectivo pasa de 50.00 € a -25.00 €.');
  await screen.press(CONFIRM_MOVE);
  expect((await everything()).transfers).toEqual([]);
  expect(screen.has('Efectivo-25.00 €')).toBe(true);
  expect(totals(screen)).toEqual(['75.00€', '75.00 €']);
});

describe.each(choices)(
  'when %s',
  (_name, choose, confirm, result, done, total) => {
    // Old and unknown fields, in an order the app does not use, must survive.
    it('stores the rest exactly as it was, and no accounts', async () => {
      const others = {
        transactions: [
          { note: null, account: 'a1', extra: { a: [1, null] }, amount: '3,5' },
          { account: 'a2', type: 'OTRO', id: 't9', amount: 1.005 },
        ],
        transfers: [
          { toAccountId: 'a1', amount: '5', fromAccountId: 'a2', old: true },
          { fromAccountId: 'a2', id: 'r9', toAccountId: 'a2', amount: 4 },
        ],
        adjustments: [
          { date: null, amount: 0, accountId: 'a2', id: 'j9', reason: 'x' },
          { accountId: 'a1', amount: 2 },
        ],
      };
      // Those without an account go first, so that the rest is not a prefix.
      await resetStorage({
        ...example,
        accounts: [{ ...card, old: true }, cash],
        transactions: [expense, ...others.transactions],
        transfers: [lost, ...others.transfers],
        adjustments: [
          { id: 'j2', accountId: 'gone', amount: 3, date: 1 },
          ...others.adjustments,
        ],
      });
      const accountsText = await storedText('accounts');
      const screen = await openScreen(AccountsScreen);
      await screen.press(RESOLVE);
      await choose(screen);
      AsyncStorage.multiSet.mockClear();
      await screen.press(confirm);

      expect(alerts()).toEqual([done]);
      for (const [key, items] of Object.entries(others)) {
        const text = JSON.stringify(items).slice(1, -1);
        expect(await storedText(key)).toContain(text);
      }
      const written = AsyncStorage.multiSet.mock.calls.map(([pairs]) =>
        pairs.map(([key]) => key),
      );
      expect(written).toEqual([MOVEMENT_LISTS]);
      expect(await storedText('accounts')).toBe(accountsText);
    });

    it('changes nothing if the write fails, and can be repeated', async () => {
      const screen = await ask();
      await choose(screen);
      failWriteNumber(1);
      await screen.press(confirm);
      expect(alerts()).toEqual([NOT_CHANGED]);
      expect(await everything()).toEqual(example);

      stopFailingWrites();
      Alert.alert.mockClear();
      await screen.press(confirm);
      expect(alerts()).toEqual([done]);
      expect(isOpen(screen)).toBe(false);
      expect(await everything()).toEqual(result);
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
        expect(await everything()).toEqual(example);
      },
    );

    it('asks again if anything changed', async () => {
      const screen = await ask();
      await choose(screen);
      const more = [...example.transactions, { ...expense, id: 't3' }];
      await setStored('transactions', more);
      await screen.press(confirm);

      expect(await stored('transactions')).toEqual(more);
      expect(alerts()).toEqual([]);
      expect(screen.texts()).toContain(OUTDATED);
      expect(screen.has(confirm)).toBe(false);
      await choose(screen);
      await screen.press(confirm);
      expect(alerts()).toEqual([done]);
      expect(noticeOf(screen)).toBeUndefined();
    });

    it('runs once when it is pressed twice', async () => {
      const screen = await ask();
      await choose(screen);
      await screen.pressWithoutWaiting(confirm, confirm);
      expect(countWrites()).toBe(1);
      expect(alerts()).toEqual([done]);
      expect(await everything()).toEqual(result);
    });

    it('cannot be cancelled once it is running', async () => {
      const screen = await ask();
      await choose(screen);
      const release = holdWriteNumber(1);
      await screen.pressWithoutWaiting(confirm);
      await expect(screen.press('Cancelar')).rejects.toThrow('is disabled');
      await pressBack(screen);
      expect(isOpen(screen)).toBe(true);
      await settle(release);
      expect(alerts()).toEqual([done]);
    });

    it.each(MOVEMENT_LISTS)(
      'is done if the %s cannot be read back, and retrying shows it',
      async (key) => {
        const screen = await ask();
        await choose(screen);
        breakReadsOnceWritten(key);
        await screen.press(confirm);
        expect(alerts()).toEqual([done]);
        expect(await everything()).toEqual(result);
        expect(screen.has(RETRY)).toBe(true);
        expect(noticeOf(screen)).toBeUndefined();

        repairReads();
        for (let i = 0; i < 3 && screen.has(RETRY); i++) {
          await screen.press(RETRY);
        }
        expect(totals(screen)).toEqual([`${total}€`, `${total} €`]);
      },
    );

    it.each(MOVEMENT_LISTS)(
      'shows no mixed balance while the %s are read back',
      async (key) => {
        const screen = await ask();
        await choose(screen);
        const release = holdReadNumber(key, 2); // 1 is the check
        await screen.pressWithoutWaiting(confirm);
        expect(await everything()).toEqual(result);
        expect(totals(screen)).toEqual(['75.00€', '100.00 €']);
        expect(noticeOf(screen)).toBe(NOTICE);

        await settle(release);
        expect(totals(screen)).toEqual([`${total}€`, `${total} €`]);
        expect(noticeOf(screen)).toBeUndefined();
      },
    );

    // The screen stays open: another one that appears later must work too.
    it('can be used again without leaving the screen', async () => {
      const screen = await ask();
      await choose(screen);
      failNextRead('transactions'); // the check of the confirmation
      await screen.press(confirm);
      await screen.press(RESOLVE);
      await choose(screen);
      breakReadsOnceWritten('transactions');
      await screen.press(confirm);

      await setStored('transactions', example.transactions);
      repairReads();
      await screen.press(RETRY);
      expect(noticeOf(screen)).toBe(NOTICE);
      await screen.press(RESOLVE);
      await choose(screen);
      await screen.press(confirm);
      expect(await everything()).toEqual(result);
    });
  },
);

it('asks again if the chosen account is no longer there', async () => {
  const screen = await ask();
  await chooseMove(screen, 'Efectivo');
  await setStored('accounts', [card]);
  await screen.press(CONFIRM_MOVE);
  expect(countWrites()).toBe(0);
  expect(screen.texts()).toContain(OUTDATED);
  await screen.press(MOVE);
  expect(destinations(screen).map(({ texts }) => texts[0])).toEqual([
    'Tarjeta',
  ]);
});

// The notice is between these buttons and the list of accounts.
it('still opens each form of the screen', async () => {
  const screen = await openScreen(AccountsScreen);
  navigation.current.navigate = jest.fn();
  await screen.press('Nueva transferencia');
  await screen.press('Nueva cuenta');
  await screen.press('Efectivo0.00 €');
  expect(navigation.current.navigate.mock.calls).toEqual([
    ['TransferForm'],
    ['AccountForm'],
    ['AccountForm', { account: expect.objectContaining(cash) }],
  ]);
});

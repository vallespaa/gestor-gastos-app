import { Alert } from 'react-native';
import { createAccount } from '../app/application/createAccount';
import { createAdjustment } from '../app/application/createAdjustment';
import { updateAccount } from '../app/application/updateAccount';
import Account from '../app/domain/entities/Account';
import { useAccounts } from '../shared/context/AccountsContext';
import { useFinancial } from '../shared/context/FinancialContext';
import BalanceInput from '../ui/features/accounts/components/BalanceInput';
import { useAccountForm } from '../ui/features/accounts/hooks/useAccountForm';
import ThemedTextInput from '../ui/components/ThemedTextInput';
import { useFormLock } from '../ui/hooks/useFormLock';
import { mountHook } from './helpers/hookState';
import {
  InMemoryAccountRepository,
  InMemoryAdjustmentRepository,
} from './helpers/inMemoryRepositories';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial) => require('./helpers/hookState').useState(initial),
  useRef: (initial) => require('./helpers/hookState').useRef(initial),
  useCallback: (callback) => callback,
  useContext: (context) => context._currentValue,
}));
jest.mock('../shared/context/AccountsContext', () => ({
  useAccounts: jest.fn(),
}));
jest.mock('../shared/context/FinancialContext', () => ({
  useFinancial: jest.fn(),
}));

const card = { id: 'a1', name: 'Tarjeta' };
const cash = { id: 'a2', name: 'Efectivo' };
const initial = { id: 'j1', accountId: 'a1', amount: 100, date: 1 };

let accounts;
let adjustments;
let isLoaded;
let goBack;
let render;

const open = (editingAccount) => {
  render = mountHook(() => {
    const { isBusy, runLocked } = useFormLock();
    const form = useAccountForm(editingAccount, { goBack }, runLocked);
    return { ...form, isBusy };
  });
};

const save = async ({ name, balance } = {}) => {
  if (name !== undefined) render().setAccountName(name);
  if (balance !== undefined) render().setBalance(balance);
  await render().handleSave();
};

// Focuses the balance field and leaves it, without typing.
const blurBalance = () => {
  const { balance, setBalance } = render();
  const findInput = (element) => {
    if (!element?.props) return undefined;
    if (element.type === ThemedTextInput) return element;
    return [element.props.children].flat().map(findInput).find(Boolean);
  };

  findInput(
    BalanceInput({ value: balance, onChangeText: setBalance }),
  ).props.onBlur();
};

// Opens the form while the balance is not known, then loads it.
const openBeforeLoading = (editingAccount, whileLoading = () => {}) => {
  isLoaded = false;
  open(editingAccount);
  expect(render().balance).toBeNull();
  whileLoading();
  isLoaded = true;
};

const newAdjustments = () => adjustments.items.slice(1);

beforeEach(() => {
  jest.spyOn(Alert, 'alert').mockImplementation(() => {});
  goBack = jest.fn();
  isLoaded = true;
  accounts = new InMemoryAccountRepository([
    new Account(card),
    new Account(cash),
  ]);
  adjustments = new InMemoryAdjustmentRepository([initial]);
  useAccounts.mockReturnValue({
    addAccount: (data) => createAccount(accounts, data),
    editAccount: (data) => updateAccount(accounts, data),
  });
  useFinancial.mockReturnValue({
    addAdjustment: (data) => createAdjustment(adjustments, data),
    getAccountBalance: (id) =>
      isLoaded
        ? adjustments.items
            .filter((a) => a.accountId === id)
            .reduce((sum, a) => sum + a.amount, 0)
        : null,
  });
});

afterEach(() => jest.restoreAllMocks());

describe('useAccountForm handleSave: balance', () => {
  it('renames an account without creating an adjustment', async () => {
    open(card);
    await save({ name: ' Banco ' });

    expect(accounts.items).toEqual([{ id: 'a1', name: 'Banco' }, cash]);
    expect(newAdjustments()).toEqual([]);
    expect(Alert.alert.mock.calls).toEqual([
      ['Éxito', 'Cuenta actualizada correctamente', expect.any(Array)],
    ]);
  });

  it.each([
    ['150', 50],
    ['99.99', -0.01],
    ['', -100],
  ])('adjusts the balance from 100 to "%s"', async (balance, amount) => {
    open(card);
    await save({ balance });

    expect(newAdjustments()).toEqual([
      expect.objectContaining({ accountId: 'a1', amount }),
    ]);
  });

  it('counts a field deleted key by key as 0', async () => {
    open(card);
    ['10', '1', ''].forEach((text) => render().setBalance(text));
    await save();

    expect(newAdjustments()).toEqual([
      expect.objectContaining({ amount: -100 }),
    ]);
  });

  it('starts from the balance of the moment it is saved', async () => {
    open(card);
    render().setBalance('150');
    adjustments.items.push({ ...initial, id: 'j2', amount: 30 });
    await save();

    expect(newAdjustments()[1]).toMatchObject({ amount: 20 });
  });

  it('keeps the balance when the data loads after opening the form', async () => {
    openBeforeLoading(card);
    expect(render().balance).toBe('100');
    await save({ name: 'Banco' });

    expect(accounts.items[0].name).toBe('Banco');
    expect(newAdjustments()).toEqual([]);
  });

  it('does not count entering and leaving the field as a change', async () => {
    openBeforeLoading(card, blurBalance);
    blurBalance();
    await save({ name: 'Banco' });

    expect(newAdjustments()).toEqual([]);
  });

  it('counts a field left empty after deleting its text as 0', async () => {
    open(card);
    render().setBalance('');
    blurBalance();
    expect(render().balance).toBe('0');
    await save();

    expect(newAdjustments()).toEqual([
      expect.objectContaining({ amount: -100 }),
    ]);
  });

  it('creates an account with its initial balance', async () => {
    open();
    await save({ name: 'Ahorro', balance: '20.5' });

    const created = accounts.items[2];
    expect(created.name).toBe('Ahorro');
    expect(newAdjustments()).toEqual([
      expect.objectContaining({ accountId: created.id, amount: 20.5 }),
    ]);
    expect(Alert.alert.mock.calls).toEqual([
      ['Éxito', 'Cuenta creada correctamente', expect.any(Array)],
    ]);
  });

  it.each([undefined, '', '0'])(
    'creates an account without adjustment when the balance is %j',
    async (balance) => {
      open();
      await save({ name: 'Ahorro', balance });

      expect(accounts.items).toHaveLength(3);
      expect(newAdjustments()).toEqual([]);
    },
  );
});

describe('useAccountForm handleSave: warnings', () => {
  it.each([
    ['new', undefined],
    ['edited', card],
  ])(
    'warns about a wrong balance in a %s account and writes nothing',
    async (_, editingAccount) => {
      open(editingAccount);
      await save({ name: 'Ahorro', balance: '-' });

      expect(Alert.alert.mock.calls).toEqual([
        ['Error', 'El balance no es un número válido'],
      ]);
      expect(accounts.items).toEqual([card, cash]);
      expect(newAdjustments()).toEqual([]);
      expect(render().isBusy).toBe(false);
    },
  );

  it.each([
    ['new', undefined, '  ', 'Por favor ingresa un nombre para la cuenta'],
    ['edited', card, '', 'Por favor ingresa un nombre para la cuenta'],
    ['new', undefined, 'efectivo ', 'Ya existe una cuenta con ese nombre'],
    ['edited', card, 'efectivo ', 'Ya existe una cuenta con ese nombre'],
  ])(
    'says what is wrong in a %s account and writes nothing',
    async (_, editingAccount, name, message) => {
      open(editingAccount);
      await save({ name, balance: '7' });

      expect(Alert.alert.mock.calls).toEqual([['Error', message]]);
      expect(accounts.items).toEqual([card, cash]);
      expect(newAdjustments()).toEqual([]);
      expect(render().isBusy).toBe(false);
    },
  );

  it.each([
    ['No se pudo crear la cuenta', undefined],
    ['No se pudo actualizar la cuenta', card],
  ])('says "%s" when the storage fails', async (message, editingAccount) => {
    jest.spyOn(accounts, 'getAll').mockRejectedValue(new Error('disk full'));
    open(editingAccount);
    await save({ name: 'Ahorro', balance: '7' });

    expect(Alert.alert.mock.calls).toEqual([['Error', message]]);
    expect(newAdjustments()).toEqual([]);
  });

  it.each([
    ['new', undefined, 3],
    ['edited', card, 2],
  ])(
    'keeps a %s account when only its adjustment fails',
    async (_, editingAccount, total) => {
      jest
        .spyOn(adjustments, 'create')
        .mockRejectedValue(new Error('disk full'));
      open(editingAccount);
      await save({ name: 'Ahorro', balance: '7' });

      expect(accounts.items).toHaveLength(total);
      expect(accounts.items.map((a) => a.name)).toContain('Ahorro');
      expect(Alert.alert.mock.calls).toEqual([
        [
          'Error',
          'La cuenta se ha guardado, pero no su saldo. Ábrela de nuevo para corregirlo.',
          expect.any(Array),
        ],
      ]);

      expect(goBack).not.toHaveBeenCalled();
      Alert.alert.mock.calls[0][2][0].onPress();
      expect(goBack).toHaveBeenCalledTimes(1);
    },
  );
});

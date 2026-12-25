import { Alert, Text } from "react-native";
import AccountsScreen from "../ui/features/accounts/AccountsScreen";
import TransactionsScreen from "../ui/features/transactions/TransactionsScreen";
import { closeScreens, openScreen, settle } from "./helpers/openScreen";
import { resetStorage } from "./helpers/storageFaults";

jest.mock("@react-navigation/native", () => ({
  useNavigation: () => require("./helpers/openScreen").navigation.current,
}));
jest.mock(
  "react-native-safe-area-context",
  () => require("react-native-safe-area-context/jest/mock").default,
);

// The example of the issue: 100 € in Tarjeta and two expenses of 12,50 €
// without an account.
const card = { id: "a1", name: "Tarjeta" };
const cash = { id: "a2", name: "Efectivo" };
const date = "2025-01-02T10:00:00.000Z";
const expense = {
  id: "t1",
  amount: 12.5,
  type: "GASTOS",
  category: "c1",
  date,
  note: "cena",
};
const example = {
  accounts: [card, cash],
  categories: [
    { id: "c1", name: "Comida", type: "GASTOS", color: "#f00", icon: "cart" },
  ],
  transactions: [expense, { ...expense, id: "t2", account: "gone" }],
  transfers: [],
  adjustments: [{ id: "j1", accountId: "a1", amount: 100, date: 1 }],
};

const RESOLVE = "Resolver";
const MOVE = "Mover a una cuenta";
const DELETE = "Borrar los movimientos";
const CONFIRM_MOVE = "Mover los movimientos";
const CONFIRM_DELETE = "Borrar los movimientos sin cuenta";

const open = () => openScreen(AccountsScreen, {}, TransactionsScreen);
// The accounts offered to move to, as they are read.
const destinations = (screen) =>
  screen.root
    .findAll(
      ({ props, type }) =>
        typeof type === "function" && props.accessibilityRole === "radio",
    )
    .map((option) => ({
      texts: option.findAllByType(Text).map(({ props }) => props.children),
      checked: option.props.accessibilityState.checked,
      press: option.props.onPress,
    }));
const chooseMove = async (screen, name = "Tarjeta") => {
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
    texts[texts.indexOf("TOTAL:") + 1],
  ];
};

beforeEach(async () => {
  jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await resetStorage(example);
});
afterEach(async () => {
  await closeScreens();
  jest.restoreAllMocks();
});

describe("the example of the issue", () => {
  it("says how many there are and their sum, and moves them", async () => {
    const screen = await open();
    expect(totals(screen)).toEqual(["75.00€", "100.00 €"]);
    expect(screen.texts()).toContain("2 movimientos sin cuenta (-25.00 €)");

    await screen.press(RESOLVE);
    await chooseMove(screen);
    await screen.press(CONFIRM_MOVE);
    expect(totals(screen)).toEqual(["75.00€", "75.00 €"]);
    expect(screen.has(RESOLVE)).toBe(false);
  });

  it("deletes them", async () => {
    const screen = await open();
    await screen.press(RESOLVE);
    await screen.press(DELETE);
    await screen.press(CONFIRM_DELETE);
    expect(totals(screen)).toEqual(["100.00€", "100.00 €"]);
    expect(screen.has(RESOLVE)).toBe(false);
  });
});

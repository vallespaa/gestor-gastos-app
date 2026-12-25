import AsyncStorage from '@react-native-async-storage/async-storage';

// Makes the mocked AsyncStorage slow or broken, one key at a time.
const readItem = AsyncStorage.getItem.getMockImplementation();
const writeItems = AsyncStorage.multiSet.getMockImplementation();

let nextReads = {};
let brokenKeys = new Set();
let breakOnceWritten = new Set();
let failingWrite = 0;
let writes = 0;
let heldWrites = {};

const diskError = () => new Error('disk error');

export const resetStorage = async (data = {}) => {
  nextReads = {};
  brokenKeys = new Set();
  breakOnceWritten = new Set();
  failingWrite = 0;
  writes = 0;
  heldWrites = {};

  AsyncStorage.getItem.mockImplementation(async (key) => {
    const onRead = nextReads[key]?.shift();
    const value = await readItem(key);
    if (onRead) await onRead();
    if (brokenKeys.has(key)) throw diskError();
    return value;
  });
  // The mock's setItem goes through multiSet, so this sees every write.
  AsyncStorage.multiSet.mockImplementation(async (pairs) => {
    writes += 1;
    if (writes === failingWrite) throw diskError();
    await heldWrites[writes];
    await writeItems(pairs);
    pairs.forEach(([key]) => {
      if (breakOnceWritten.has(key)) brokenKeys.add(key);
    });
  });

  await AsyncStorage.clear();
  await writeItems(
    Object.entries(data).map(([key, value]) => [key, JSON.stringify(value)]),
  );
};

// 1 is the next read of that key. The others work as usual, or as already set.
const onReadNumber = (key, number, onRead) => {
  nextReads[key] ??= [];
  nextReads[key][number - 1] = onRead;
};

// That read gets the value of when it started, but only when released.
export const holdReadNumber = (key, number) => {
  let release;
  const gate = new Promise((resolve) => (release = resolve));
  onReadNumber(key, number, () => gate);
  return release;
};
// The same, but it fails when released.
export const holdReadNumberToFail = (key, number) => {
  let fail;
  const gate = new Promise((_resolve, reject) => (fail = reject));
  onReadNumber(key, number, () => gate);
  return () => fail(diskError());
};
export const holdNextReadToFail = (key) => holdReadNumberToFail(key, 1);
export const holdNextRead = (key) => holdReadNumber(key, 1);

export const failReadNumber = (key, number) =>
  onReadNumber(key, number, () => Promise.reject(diskError()));
export const failNextRead = (key) => failReadNumber(key, 1);

export const breakReads = (key) => brokenKeys.add(key);
// The key can be read until something is written to it: the change is saved, but
// reading it back fails.
export const breakReadsOnceWritten = (...keys) =>
  keys.forEach((key) => breakOnceWritten.add(key));
export const repairReads = () => {
  brokenKeys.clear();
  breakOnceWritten.clear();
};

// Counts from the next write: 1 is the first one.
export const failWriteNumber = (number) => {
  writes = 0;
  failingWrite = number;
};
export const stopFailingWrites = () => failWriteNumber(0);
// Counts from the last reset. Nothing is written until it is released.
export const holdWriteNumber = (number) => {
  let release;
  heldWrites[number] = new Promise((resolve) => (release = resolve));
  return release;
};
export const countWrites = () => writes;

export const storedText = (key) => readItem(key);
export const stored = async (key) => JSON.parse(await storedText(key));
// Changes what is stored behind the app's back. Not counted as a write.
export const setStored = (key, value) =>
  writeItems([[key, JSON.stringify(value)]]);

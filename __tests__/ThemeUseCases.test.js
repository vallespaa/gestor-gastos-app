import { getTheme } from '../app/application/getTheme';
import { updateTheme } from '../app/application/updateTheme';
import ThemeAsyncStorageRepository from '../app/data/theme/ThemeAsyncStorageRepository';
import {
  breakReads,
  countWrites,
  failWriteNumber,
  resetStorage,
  storedText,
} from './helpers/storageFaults';
import AsyncStorage from '@react-native-async-storage/async-storage';

const repository = new ThemeAsyncStorageRepository();
beforeEach(() => resetStorage());

it.each(['system', 'light', 'dark'])('keeps %s', async (theme) => {
  await updateTheme(repository, theme);
  expect(await getTheme(repository)).toBe(theme);
  expect(await storedText('theme')).toBe(theme);
});

it('follows the phone when nothing was chosen', async () => {
  expect(await getTheme(repository)).toBe('system');
  expect(countWrites()).toBe(0);
});

it.each(['DARK', '"dark"', '{', 'null', 'toString'])(
  'follows the phone when the stored option is %j, and writes nothing',
  async (value) => {
    await AsyncStorage.setItem('theme', value);
    const before = countWrites();
    expect(await getTheme(repository)).toBe('system');
    expect(countWrites()).toBe(before);
    expect(await storedText('theme')).toBe(value);
  },
);

it('follows the phone when it cannot be read', async () => {
  await updateTheme(repository, 'dark');
  breakReads('theme');
  expect(await getTheme(repository)).toBe('system');
});

it('does not write an option that does not exist', async () => {
  await expect(updateTheme(repository, 'blue')).rejects.toThrow('blue');
  expect(countWrites()).toBe(0);
});

it('says that it could not write', async () => {
  failWriteNumber(1);
  await expect(updateTheme(repository, 'dark')).rejects.toThrow('disk error');
});

import { publishRead } from '../shared/context/publishTogether';
import { saveAndReloadTogether } from '../shared/context/saveAndReload';

const deferred = () => {
  const result = {};
  result.promise = new Promise((resolve, reject) =>
    Object.assign(result, { resolve, reject }),
  );
  return result;
};
const tick = () => new Promise((resolve) => setImmediate(resolve));

// `shown` is what the screens have, in order.
let shown;
const show = (value) => {
  shown.push(value);
  return true;
};
beforeEach(() => (shown = []));

it('shows nothing until every list has been read', async () => {
  const slow = deferred();
  const saving = saveAndReloadTogether(
    async () => {},
    () => publishRead(slow.promise, show),
    () => publishRead(Promise.resolve('fast'), show),
  );
  await tick();
  expect(shown).toEqual([]);

  slow.resolve('slow');
  expect(await saving).toEqual({ reloaded: true });
  expect(shown).toHaveLength(2);
});

it('holds a read of another screen that ends while writing', async () => {
  const write = deferred();
  const saving = saveAndReloadTogether(
    () => write.promise,
    () => publishRead(Promise.resolve('reloaded'), show),
  );
  publishRead(Promise.resolve('other'), show);
  await tick();
  expect(shown).toEqual([]);

  write.resolve();
  await saving;
  expect(shown).toEqual(['other', 'reloaded']);
});

it('shows what it held if the write fails, and reads nothing', async () => {
  const write = deferred();
  const reload = jest.fn();
  const saving = saveAndReloadTogether(() => write.promise, reload);
  publishRead(Promise.resolve('other'), show);
  await tick();
  write.reject(new Error('disk error'));

  await expect(saving).rejects.toThrow('disk error');
  expect(shown).toEqual(['other']);
  expect(reload).not.toHaveBeenCalled();

  await publishRead(Promise.resolve('later'), show);
  expect(shown).toEqual(['other', 'later']);
});

it('keeps holding for a second change when the first one ends', async () => {
  const [first, second] = [deferred(), deferred()];
  const savingFirst = saveAndReloadTogether(() => first.promise);
  const savingSecond = saveAndReloadTogether(() => second.promise);
  first.resolve();
  await savingFirst;
  publishRead(Promise.resolve('other'), show);
  await tick();
  expect(shown).toEqual([]);

  second.resolve();
  await savingSecond;
  expect(shown).toEqual(['other']);
});

it('says that a list could not be read', async () => {
  const saving = saveAndReloadTogether(
    async () => {},
    () => publishRead(Promise.resolve('a'), show),
    () => publishRead(Promise.resolve('b'), () => false),
  );
  expect(await saving).toEqual({ reloaded: false });
});

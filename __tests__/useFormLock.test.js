import { useFormLock } from '../ui/hooks/useFormLock';
import { mountHook } from './helpers/hookState';

jest.mock('react', () => ({
  ...jest.requireActual('react'),
  useState: (initial) => require('./helpers/hookState').useState(initial),
  useRef: (initial) => require('./helpers/hookState').useRef(initial),
}));

it('unlocks the form if the action throws', async () => {
  const render = mountHook(useFormLock);
  const crash = render().runLocked(() => Promise.reject(new Error('oops')));
  expect(render().isBusy).toBe(true);
  await expect(crash).rejects.toThrow('oops');
  expect(render().isBusy).toBe(false);

  const action = jest.fn(async () => true);
  await render().runLocked(action);
  expect(action).toHaveBeenCalledTimes(1);
  expect(render().isBusy).toBe(true);
});

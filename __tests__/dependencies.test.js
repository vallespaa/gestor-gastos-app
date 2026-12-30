import packageJson from '../package.json';
import packageLock from '../package-lock.json';

// xlsx was removed because of a known vulnerability (see CLAUDE.md).
describe('banned dependencies', () => {
  it('does not declare xlsx in package.json', () => {
    const declared = Object.entries(packageJson)
      .filter(([key]) => /dependencies$/i.test(key))
      .flatMap(([, deps]) => Object.entries(deps))
      .filter(
        ([name, version]) => name === 'xlsx' || /^npm:xlsx(@|$)/.test(version),
      );
    expect(declared).toEqual([]);
  });

  it('does not install xlsx, not even through another package', () => {
    const installed = Object.entries(packageLock.packages)
      .filter(
        ([path, { name }]) =>
          path.endsWith('node_modules/xlsx') || name === 'xlsx',
      )
      .map(([path]) => path);
    expect(installed).toEqual([]);
  });
});

// React Navigation accepts any 4.x and npm would take the last one. Before 4.2.7
// the menu breaks the app when a finger moves it, and since 4.2.13 it does not
// show in Expo Go 58 (see docs/KNOWN_ISSUES.md).
it('keeps a version of the side menu library that works', () => {
  const installed = Object.entries(packageLock.packages)
    .filter(([path]) =>
      path.endsWith('node_modules/react-native-drawer-layout'),
    )
    .map(([, { version }]) => version);
  expect(installed).toEqual(['4.2.12']);
});

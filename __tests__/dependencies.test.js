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

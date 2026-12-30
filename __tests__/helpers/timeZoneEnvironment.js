// The one of the other tests, wherever each version keeps it
const { testEnvironment } = require('jest-expo/jest-preset');
const Environment = require(testEnvironment);

// Runs one test file in another time zone: `@time-zone America/Santiago` in its
// first comment. The one of the tests (jest.globalSetup.js) comes back at the
// end, because the same process runs other files.
module.exports = class TimeZoneEnvironment extends Environment {
  constructor(config, context) {
    super(config, context);
    this.timeZone = context.docblockPragmas['time-zone'];
  }

  async setup() {
    await super.setup();
    this.previous = process.env.TZ;
    process.env.TZ = this.timeZone;
  }

  async teardown() {
    process.env.TZ = this.previous;
    await super.teardown();
  }
};

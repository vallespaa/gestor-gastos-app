// Dates are stored in UTC and grouped by local day, so the tests need a fixed
// time zone, and one with clock changes. Setting it inside a test has no effect.
module.exports = async () => {
  process.env.TZ = 'Europe/Madrid';
};

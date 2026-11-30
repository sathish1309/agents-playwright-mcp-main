'use strict';

module.exports = {
  rules: {
    'no-wrong-chain-import': require('./no-wrong-chain-import.js'),
    'no-inline-test-data': require('./no-inline-test-data.js'),
    'no-direct-locator-in-page-steps': require('./no-direct-locator-in-page-steps.js'),
    'no-manual-url-assertion': require('./no-manual-url-assertion.js'),
    'no-swallowed-assertion': require('./no-swallowed-assertion.js'),
  },
};

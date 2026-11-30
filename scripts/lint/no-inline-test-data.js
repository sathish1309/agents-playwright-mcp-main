'use strict';

// Requires at least one digit (via lookahead) so common all-caps non-SKU tokens
// (POST, PATCH, DELETE, PROD, STAGE, JSON, HTTP, HTML, TRUE, FALSE, ...) are not
// false-positived - real SKUs in this repo always contain a digit (e.g. WOUND-CARE-001).
const SKU_RE = /^(?=[A-Z0-9-]*\d)[A-Z][A-Z0-9-]{3,}$/;
// Catches any Solventum/Littmann-style relative path, not just /home/, and any
// absolute URL literal (which should never appear in a step file at all -
// base URLs come from sites.js via getSiteEnv()/the {site} parameter type).
const RELATIVE_URL_RE = /^\/en-us\//;
// Requires at least one char after the "//" so a bare '.startsWith(\'https://\')'
// prefix-check argument isn't itself flagged as a hardcoded URL.
const ABSOLUTE_URL_RE = /^https?:\/\/.+/;

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Disallow hardcoded SKUs and known URL fragments in step files.',
    },
    schema: [],
    messages: {
      hardcodedSku:
        'SKUs must be imported from fixtures/test-data/skus.js, not hardcoded in steps.',
      hardcodedUrl:
        'URLs must be imported from fixtures/test-data/urls.js, not hardcoded in steps.',
      hardcodedAbsoluteUrl:
        'Absolute URLs must never appear in step files. Use the {site} parameter type ' +
        '(fixtures/test-data/sites.js) for base URLs, or a *-urls.js file for relative paths.',
    },
  },
  create(context) {
    return {
      Literal(node) {
        if (typeof node.value !== 'string') return;
        if (SKU_RE.test(node.value)) {
          context.report({ node, messageId: 'hardcodedSku' });
        } else if (RELATIVE_URL_RE.test(node.value)) {
          context.report({ node, messageId: 'hardcodedUrl' });
        } else if (ABSOLUTE_URL_RE.test(node.value)) {
          context.report({ node, messageId: 'hardcodedAbsoluteUrl' });
        }
      },
    };
  },
};

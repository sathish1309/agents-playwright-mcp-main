'use strict';

const path = require('path');

const LOCATOR_METHODS = new Set(['getByRole', 'getByLabel', 'getByText', 'getByTestId', 'locator']);

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow direct Playwright locator calls on `page` inside steps/pages/*.steps.js — ' +
        'locators for app-specific UI belong in a *.page.js page object (see steps/README.md).',
    },
    schema: [],
    messages: {
      directLocator:
        'Page-specific step files should delegate to a *.page.js page object; move ' +
        '`page.{{method}}(...)` into steps/pages/<Area>.page.js instead of calling it ' +
        'directly in a *.steps.js file.',
    },
  },
  create(context) {
    const filename = context.getFilename().split(path.sep).join('/');
    const isPageStepFile = /\/steps\/pages\/[^/]+\.steps\.js$/.test(filename);
    if (!isPageStepFile) return {};

    return {
      CallExpression(node) {
        const callee = node.callee;
        if (callee.type !== 'MemberExpression') return;
        if (callee.object.type !== 'Identifier' || callee.object.name !== 'page') return;
        if (callee.property.type !== 'Identifier') return;
        if (!LOCATOR_METHODS.has(callee.property.name)) return;
        context.report({
          node: callee.property,
          messageId: 'directLocator',
          data: { method: callee.property.name },
        });
      },
    };
  },
};

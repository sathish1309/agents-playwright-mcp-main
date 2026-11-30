'use strict';

const path = require('path');

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description: 'Enforce the correct fixture-chain import per step-file kind (UI vs API).',
    },
    schema: [],
    messages: {
      apiWrongImport:
        "API step files must import { Given, When, Then } from './fixtures.js', " +
        "not from 'playwright-bdd' directly.",
      uiWrongCreateBdd:
        'UI step files must use createBdd() with no argument to bind to the UI fixture chain.',
    },
  },
  create(context) {
    const filename = context.getFilename().split(path.sep).join('/');
    const isApiStepFile = /\/steps\/api\//.test(filename);

    return {
      ImportDeclaration(node) {
        if (!isApiStepFile) return;
        if (node.source.value !== 'playwright-bdd') return;
        const importsBddKeyword = node.specifiers.some(
          (s) => s.type === 'ImportSpecifier' && ['Given', 'When', 'Then'].includes(s.imported.name)
        );
        if (importsBddKeyword) {
          context.report({ node, messageId: 'apiWrongImport' });
        }
      },
      CallExpression(node) {
        if (isApiStepFile) return;
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'createBdd') return;
        if (node.arguments.length > 0) {
          context.report({ node, messageId: 'uiWrongCreateBdd' });
        }
      },
    };
  },
};

'use strict';

// Flags expect(...) calls inside a try block whose catch clause is empty (or contains
// only comments) — the assertion's failure is silently discarded, so the test can pass
// without the assertion ever having mattered. This complements
// eslint-plugin-playwright's no-conditional-expect rule, which only flags expect()
// called *inside* a catch/if/ternary/.catch() callback — verified against that rule's
// source (playwright-community/eslint-plugin-playwright, no-conditional-expect.ts): it
// does not track TryStatement bodies, so expect() inside a try with an empty catch is
// invisible to it.

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow expect() inside a try block whose catch clause is empty — the ' +
        'assertion failure would be silently swallowed.',
    },
    schema: [],
    messages: {
      swallowedAssertion:
        'This expect() is inside a try block with an empty catch — if the assertion ' +
        'fails, the failure is silently discarded and the test can pass without ' +
        'verifying anything. Remove the try/catch (let the assertion fail normally) ' +
        'or add real handling in the catch.',
    },
  },
  create(context) {
    const emptyCatchStack = [];

    return {
      TryStatement(node) {
        const isEmptyCatch = Boolean(node.handler) && node.handler.body.body.length === 0;
        emptyCatchStack.push(isEmptyCatch);
      },
      'TryStatement:exit'() {
        emptyCatchStack.pop();
      },
      // Matches a bare `expect` identifier call — would miss an aliased import
      // (`import { expect as pwExpect } from '@playwright/test'`) or false-positive on
      // an unrelated local function/variable literally named `expect`. Neither occurs
      // anywhere in this codebase today (verified via grep across steps/), so not
      // worth the added complexity of resolving the actual import binding.
      CallExpression(node) {
        const innermostCatchIsEmpty = emptyCatchStack[emptyCatchStack.length - 1];
        if (
          innermostCatchIsEmpty &&
          node.callee.type === 'Identifier' &&
          node.callee.name === 'expect'
        ) {
          context.report({ node, messageId: 'swallowedAssertion' });
        }
      },
    };
  },
};

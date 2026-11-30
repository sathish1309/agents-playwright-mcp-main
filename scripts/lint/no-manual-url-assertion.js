'use strict';

// Flags `<expr>.waitForURL(...)` and `new URL(<expr containing .url()>)` in step files —
// both bypass the framework's existing web-first `expect(page).toHaveURL(...)` pattern
// (steps/common/assertions.steps.js's "the URL should contain {string}" step) with a
// manual, non-auto-retrying check. eslint-plugin-playwright's prefer-web-first-assertions
// rule does not cover this: its method allowlist does not include `url`, and page.url()
// is synchronous (not awaited), so it never matches that rule's AwaitExpression check.

function isMemberCallNamed(node, name) {
  return (
    node.type === 'CallExpression' &&
    node.callee.type === 'MemberExpression' &&
    !node.callee.computed &&
    node.callee.property.type === 'Identifier' &&
    node.callee.property.name === name
  );
}

function isPageDotUrlCall(node) {
  return (
    isMemberCallNamed(node, 'url') &&
    node.callee.object.type === 'Identifier' &&
    node.callee.object.name === 'page'
  );
}

module.exports = {
  meta: {
    type: 'problem',
    docs: {
      description:
        'Disallow page.waitForURL() and manual new URL(page.url()) parsing in step ' +
        'files; use expect(page).toHaveURL(...) instead.',
    },
    schema: [],
    messages: {
      waitForUrl:
        'Use expect(page).toHaveURL(...) instead of waitForURL() — it auto-retries ' +
        'and produces a clearer assertion failure (see steps/common/assertions.steps.js).',
      manualUrlParse:
        'Avoid new URL(page.url()) for assertions — use expect(page).toHaveURL(...) ' +
        '(see steps/common/assertions.steps.js) instead of manually parsing the URL.',
    },
  },
  create(context) {
    return {
      CallExpression(node) {
        if (isMemberCallNamed(node, 'waitForURL')) {
          context.report({ node, messageId: 'waitForUrl' });
        }
      },
      // Note: new URL(page?.url()) is not detected — the ChainExpression wrapping an
      // optional call isn't unwrapped here, unlike the AwaitExpression case above. Not
      // worth handling: `page` is never actually optional in this framework's step
      // signatures.
      NewExpression(node) {
        if (node.callee.type !== 'Identifier' || node.callee.name !== 'URL') return;
        const arg = node.arguments[0];
        const inner = arg && arg.type === 'AwaitExpression' ? arg.argument : arg;
        if (inner && isPageDotUrlCall(inner)) {
          context.report({ node, messageId: 'manualUrlParse' });
        }
      },
    };
  },
};

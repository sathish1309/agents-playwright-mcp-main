import { test, expect } from '@playwright/test';
import { suggestScenarioTemplate } from '../tools/suggest-scenario-template.js';
import { VALID_ENVS } from '../../../fixtures/test-data/environments.js';

test.describe('suggest_scenario_template - reads VALID_ENVS from fixtures/test-data (I12)', () => {

  test('every environment in the fixture is accepted', async () => {
    for (const env of VALID_ENVS) {
      const result = await suggestScenarioTemplate({ topic: 'probe', env });
      expect(result.template).toContain(`**Environment:** ${env}`);
    }
  });

  test('the invalid-env advice lists exactly the fixture envs, in fixture order', async () => {
    const result = await suggestScenarioTemplate({ topic: 'probe', env: 'not-a-real-env' });
    expect(result.advice).toBe(`Valid values: ${VALID_ENVS.join(', ')}`);
  });

  test('non-prod-public envs get the auth/synthetic-data tags', async () => {
    for (const env of VALID_ENVS.filter((e) => e !== 'prod-public')) {
      const result = await suggestScenarioTemplate({ topic: 'probe', env });
      expect(result.template).toContain('@requires-auth');
      expect(result.template).toContain('@uses-synthetic-data');
    }
  });

  test(
    'auth tags exactly match fixtures/test-data/environments.js AUTH_ENVS, ' +
      'not a "not prod-public" shortcut',
    async () => {
      const { AUTH_ENVS } = await import('../../../fixtures/test-data/environments.js');
      for (const env of VALID_ENVS) {
        const result = await suggestScenarioTemplate({ topic: 'probe', env });
        const shouldHaveAuthTags = AUTH_ENVS.includes(env);
        expect(result.template.includes('@requires-auth')).toBe(shouldHaveAuthTags);
        expect(result.template.includes('@uses-synthetic-data')).toBe(shouldHaveAuthTags);
      }
    }
  );
});

test.describe('suggest_scenario_template — featureTitle (new-file "# <Feature Title>" heading)', () => {

  test('featureTitle prepends the required "# <Feature Title>" heading', async () => {
    const result = await suggestScenarioTemplate({ topic: 'probe', featureTitle: 'Probe feature' });
    expect(result.template.startsWith('# Probe feature\n\n## Scenario: probe')).toBe(true);
  });

  test('omitting featureTitle leaves the template starting directly at "## Scenario:" (unchanged default)', async () => {
    const result = await suggestScenarioTemplate({ topic: 'probe' });
    expect(result.template.startsWith('## Scenario: probe')).toBe(true);
  });
});

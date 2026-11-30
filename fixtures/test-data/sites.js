import { ENVIRONMENTS } from './environments.js';

const siteUrls = {
  techno: {
    'prod-public':
      process.env.AEM_PROD_URL || 'https://demowebshop.tricentis.com',
    dev: process.env.AEM_DEV_URL || 'https://dev.demowebshop.tricentis.com',
    qa: process.env.AEM_QA_URL || 'https://qa.demowebshop.tricentis.com',
    stage: process.env.AEM_STAGE_URL || 'https://stage.demowebshop.tricentis.com',
  },
};

export const SITES = siteUrls;
export const VALID_SITES = Object.keys(SITES);
export const MULTI_ENV_SITES = Object.keys(SITES).filter(
  (site) => Object.keys(SITES[site]).length > 1
);
export const SITE_NAME = process.env.SITE ?? 'techno';

export function getSiteEnv(site = SITE_NAME, env = process.env.TEST_ENV ?? 'stage') {
  const siteConfig = SITES[site];
  if (!siteConfig) {
    throw new Error(`Unknown SITE "${site}". Valid values: ${VALID_SITES.join(', ')}`);
  }

  const environmentConfig = ENVIRONMENTS[env];
  if (!environmentConfig) {
    throw new Error(
      `Unknown TEST_ENV "${env}". Valid values: ${Object.keys(ENVIRONMENTS).join(', ')}`
    );
  }

  const baseUrl = siteConfig[env] ?? siteConfig['*'];
  if (!baseUrl) {
    throw new Error(
      `Unknown TEST_ENV "${env}" for SITE "${site}". Valid values: ${Object.keys(siteConfig)
        .filter((value) => value !== '*')
        .join(', ')}`
    );
  }

  return {
    ...environmentConfig,
    baseUrl,
  };
}

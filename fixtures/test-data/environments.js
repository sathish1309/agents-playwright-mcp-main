const CAPTURE_POLICY = Object.freeze({
  screenshot: 'only-on-failure',
  trace: 'on-first-retry',
  video: 'retain-on-failure',
});

export const ENVIRONMENTS = {
  'prod-public': { requiresAuth: false, capturePolicy: CAPTURE_POLICY },
  dev: { requiresAuth: true, capturePolicy: CAPTURE_POLICY },
  qa: { requiresAuth: true, capturePolicy: CAPTURE_POLICY },
  stage: { requiresAuth: true, capturePolicy: CAPTURE_POLICY },
};

export const VALID_ENVS = Object.keys(ENVIRONMENTS);
export const AUTH_ENVS = VALID_ENVS.filter((env) => ENVIRONMENTS[env].requiresAuth);

export const MULESOFT_BASE_URL =
  process.env.MULESOFT_BASE_URL ?? 'https://demowebshop.tricentis.com';

export function getEnv() {
  const env = process.env.TEST_ENV ?? 'stage';
  const config = ENVIRONMENTS[env];

  if (!config) {
    throw new Error(
      `Unknown TEST_ENV "${env}". Valid values: ${VALID_ENVS.join(', ')}`
    );
  }

  return { ...config, name: env };
}

// Final fixture chain (v5.1):
// pii-mask.fixture -> visual.fixture -> accessibility.fixture -> consent.fixture -> playwright-bdd base
// All tests get: PII masking + stabilizePage + makeAxeBuilder + auto Securiti.ai dismissal
export { test, expect } from './pii-mask.fixture.js';
export { URLS } from './test-data/urls.js';

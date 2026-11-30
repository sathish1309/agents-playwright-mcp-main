import { defineConfig, devices } from '@playwright/test';
import baseConfig from './playwright.config.js';

const devtoolsProject = {
  name: 'devtools',
  use: { ...devices['Desktop Chrome'] },
  grepInvert: /@visual|@visual-mobile|@api/,
};

const projects = baseConfig.projects.map((project) => (
  project.name === 'functional'
    ? { ...project, grepInvert: /@visual|@api/ }
    : project
));

export default defineConfig({
  ...baseConfig,
  fullyParallel: false,
  workers: 1,
  use: {
    ...baseConfig.use,
    headless: false,
    launchOptions: {
      devtools: true,
      args: ['--auto-open-devtools-for-tabs'],
    },
  },
  projects: [...projects, devtoolsProject],
});

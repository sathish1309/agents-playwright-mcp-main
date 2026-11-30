import fs from 'node:fs';
import axios from 'axios';

const DEFAULT_PROJECT_NAME = 'Solventum-MarTech-AI-Automation-Framework';

function requireEnv(name) {
  const value = process.env[name]?.trim();
  if (!value) throw new Error(`${name} is required`);
  return value;
}

function writeGitHubEnv(name, value) {
  const githubEnvPath = process.env.GITHUB_ENV;
  if (!githubEnvPath) return;

  fs.appendFileSync(githubEnvPath, `${name}<<${name}_EOF\n${value}\n${name}_EOF\n`);
}

async function main() {
  const username = requireEnv('BROWSERSTACK_USERNAME');
  const accessKey = requireEnv('BROWSERSTACK_ACCESS_KEY');
  const projectName = process.env.BROWSERSTACK_PROJECT_NAME?.trim() || DEFAULT_PROJECT_NAME;
  const auth = { username, password: accessKey };

  const projectsResponse = await axios.get('https://api.browserstack.com/automate/projects.json', {
    auth,
    timeout: 30_000,
  });
  const project = projectsResponse.data.find((candidate) => candidate.name === projectName);
  if (!project) {
    const available = projectsResponse.data.map((candidate) => candidate.name).join(', ');
    throw new Error(`BrowserStack project not found: ${projectName}. Available: ${available}`);
  }

  // BrowserStack's /automate/builds.json returns builds newest-first, each already
  // carrying a build-specific `public_url` (generated fresh per build by BrowserStack --
  // no token math or build-number/slug derivation needed, unlike the old project-level
  // public_token approach).
  const buildsResponse = await axios.get('https://api.browserstack.com/automate/builds.json', {
    auth,
    timeout: 30_000,
    params: { projectId: project.id, limit: 10 },
  });
  const buildList = buildsResponse.data ?? [];
  if (buildList.length === 0) {
    throw new Error(`No BrowserStack builds found for project: ${projectName}`);
  }

  const latestCompleted = buildList
    .map((entry) => entry.automation_build)
    .find((build) => build.status !== 'running');

  if (!latestCompleted) {
    throw new Error(`No completed BrowserStack builds found for project: ${projectName}`);
  }

  const publicUrl = latestCompleted.public_url;
  if (!publicUrl) {
    throw new Error(
      `BrowserStack did not return a public_url for build "${latestCompleted.name}". `
      + 'Ensure public sharing is enabled for the project.'
    );
  }

  writeGitHubEnv('BROWSERSTACK_PUBLIC_URLS', publicUrl);
  console.log(`BrowserStack public URL: ${publicUrl}`);
}

main().catch((error) => {
  // Never fail the CI step over this — the public URL is a notification nicety, not a
  // test-result signal. Log the HTTP status/body when available (axios errors otherwise
  // just say "Request failed with status code NNN", which isn't enough to debug from a
  // CI log alone -- e.g. distinguishing bad credentials from a project name mismatch).
  console.warn(`[browserstack-public-url] ${error.message}`);
  if (error.response) {
    const body = JSON.stringify(error.response.data);
    console.warn(`[browserstack-public-url] HTTP ${error.response.status}: ${body}`);
  }
  process.exit(0);
});

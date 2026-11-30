import { runGitCommand } from '../lib/git-helpers.js';
import { ERROR_CODES } from '../lib/errors.js';

/**
 * Check whether any staged PNG visual baselines were generated outside the official
 * Playwright Docker image. Reads staged file names via `git diff --cached --name-only`
 * and reports whether ALLOW_SNAPSHOT_UPDATE=1 is set as a proxy for Docker-verified
 * generation.
 * @returns {{ stagedBaselines: string[], dockerVerified: boolean, advice: string }}
 */
export async function checkBaselineOrigin() {
  try {
    const stdout = await runGitCommand(['diff', '--cached', '--name-only']);
    const staged = stdout.split('\n').map((l) => l.trim()).filter(Boolean);
    const stagedBaselines = staged.filter((f) => f.startsWith('visual-baselines/') && f.endsWith('.png'));
    if (stagedBaselines.length === 0) {
      return { stagedBaselines: [], dockerVerified: true, advice: 'No PNG baselines staged — safe to commit.' };
    }
    const dockerVerified = process.env.ALLOW_SNAPSHOT_UPDATE === '1';
    const advice = dockerVerified
      ? 'ALLOW_SNAPSHOT_UPDATE=1 is set. Ensure Docker was used to generate these baselines.'
      : `${stagedBaselines.length} PNG baseline(s) staged from a non-Docker run. Set ALLOW_SNAPSHOT_UPDATE=1 only after generating baselines inside the official Playwright Docker image (npm run visual:update-baselines).`;
    return { stagedBaselines, dockerVerified, advice };
  } catch (err) {
    return { error: err.message, code: err.code ?? ERROR_CODES.PARSE_ERROR, advice: err.advice ?? '' };
  }
}

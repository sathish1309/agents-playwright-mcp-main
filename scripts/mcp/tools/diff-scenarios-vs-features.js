import { extname, join, basename } from 'path';
import { workspaceRoot } from '../lib/path-guard.js';
import { ERROR_CODES, makeError } from '../lib/errors.js';
import { walkFiles } from '../lib/walk-files.js';

/**
 * Compare scenario markdown files under scenarios/ against generated feature files
 * under features/ by filename (extension and "readme" excluded), to find scenarios
 * with no generated feature file and feature files with no source scenario.
 * @returns {{ orphanScenarios: string[], orphanFeatures: string[] }}
 */
export async function diffScenariosVsFeatures() {
  try {
    const scenarioNames = walkFiles(join(workspaceRoot, 'scenarios'), (f) => extname(f) === '.md')
      .filter((f) => !/^readme$/i.test(basename(f, '.md')))
      .map((f) => basename(f, '.md'));
    const featureNames = walkFiles(
      join(workspaceRoot, 'features'),
      (f) => extname(f) === '.feature'
    )
      .map((f) => basename(f, '.feature'));
    const featureSet = new Set(featureNames);
    const scenarioSet = new Set(scenarioNames);
    return {
      orphanScenarios: scenarioNames.filter((s) => !featureSet.has(s)),
      orphanFeatures: featureNames.filter((f) => !scenarioSet.has(f)),
    };
  } catch (err) {
    return makeError(ERROR_CODES.PARSE_ERROR, err.message);
  }
}

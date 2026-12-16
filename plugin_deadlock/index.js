// Entry file ("main" in bothub.json): joins the layers into the plugin object.
//   nodes/<name>.js -> blocks (definition: nodes/<name>.json)
// commands/ and dashboard/ need no code; the core reads them from bothub.json.
import link from './nodes/link.js';
import stats from './nodes/stats.js';
import matches from './nodes/matches.js';
import match from './nodes/match.js';
import leaderboard from './nodes/leaderboard.js';

/** @type {import('@bothub/sdk').PluginDefinition} */
export default {
  blocks: { link, stats, matches, match, leaderboard },
};

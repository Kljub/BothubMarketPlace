import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createTestContext, runBlock } from '#sdk-testing';
import plugin from '../index.js';
import manifest from '../bothub.json' with { type: 'json' };
import { accountIdOf, toSteam64, vanityOf } from '../services/api.js';

const GUILD = '111111111111111111';
const ME = '222222222222222222';
const YOU = '333333333333333333';
const MAIN = 1282628266; // SteamID64 76561199242893994
const SMURF = 201219549;
const vars = (user = ME) => ({ 'server.id': GUILD, 'user.id': user });

const PROFILES = {
  [MAIN]: { personaname: 'NightShade', matches_played_last_30d: 131 },
  [SMURF]: { personaname: 'Smurfy', matches_played_last_30d: 4 },
};
const RANKS = {
  [MAIN]: { badge: 42, rank: 4, subrank: 2, last_match: { match_id: 1, start_time: 1796153252 } },
  [SMURF]: { badge: 71, rank: 7, subrank: 1, last_match: null },
};
const HEROES = { 1: 'Infernus', 64: 'Drifter' };
const ITEMS = {
  500: { type: 'upgrade', name: 'Headshot Booster', item_slot_type: 'weapon', item_tier: 1 },
  501: { type: 'upgrade', name: 'Extra Stamina', item_slot_type: 'vitality', item_tier: 1 },
  900: { type: 'ability', name: 'Kinetic Pulse' },
};
const fin = (dmg) => ({ player_damage: dmg, player_healing: 1200, player_damage_taken: 30000, level: 30 });
/** The bulk metadata of one match (strings for enums, as the API sends them). */
const MATCH = {
  match_id: 155479099, start_time: '2026-12-16 18:54:37', winning_team: 'Team1', duration_s: 2354, match_mode: 'Ranked', game_mode: 'Normal',
  banned_hero_ids: [1],
  objectives: [
    { team_objective: 'Tier1Lane1', team: 'Team0', destroyed_time_s: 548 },
    { team_objective: 'Core', team: 'Team0', destroyed_time_s: 0 },
    { team_objective: 'Titan', team: 'Team0', destroyed_time_s: 2350 },
  ],
  mid_boss: [{ team_killed: 'Team1', team_claimed: 'Team1', destroyed_time_s: 1709 }],
  players: [
    { account_id: MAIN, team: 'Team0', hero_id: 64, kills: 6, deaths: 8, assists: 15, net_worth: 42776, last_hits: 151, denies: 7, player_level: 34, final_stats: fin(44389),
      items: [{ item_id: 900, game_time_s: 11, sold_time_s: 0 }, { item_id: 501, game_time_s: 300, sold_time_s: 0 }, { item_id: 500, game_time_s: 120, sold_time_s: 0 }, { item_id: 777, game_time_s: 60, sold_time_s: 900 }] },
    { account_id: SMURF, team: 'Team1', hero_id: 1, kills: 12, deaths: 3, assists: 9, net_worth: 51000, last_hits: 200, denies: 2, player_level: 36, final_stats: fin(60000), items: [] },
  ],
};

/** A fake deadlock-api.com and steamcommunity.com. */
const web = (seen = []) => ({
  'api.deadlock-api.com': (req) => {
    seen.push(req);
    const path = new URL(req.url).pathname;
    const ids = String(req.query.account_ids ?? '').split(',').map(Number);
    if (path === '/v1/players/steam') {
      return { json: ids.filter((id) => PROFILES[id]).map((id) => ({ account_id: id, ...PROFILES[id], profileurl: `https://steamcommunity.com/profiles/${toSteam64(id)}/`, avatarfull: 'https://avatars.steamstatic.com/x_full.jpg' })) };
    }
    if (path === '/v1/players/steam-search') return { json: req.query.search_query === 'Night Shade' ? [{ account_id: MAIN, personaname: 'NightShade' }] : [] };
    if (path === '/v1/players/rank') return { json: ids.map((id) => ({ account_id: id, ...(RANKS[id] ?? { badge: 0, rank: 0, subrank: 0, last_match: null }) })) };
    if (path === '/v1/players/hero-stats') {
      if (!PROFILES[ids[0]]) return { json: [] };
      return { json: [
        { account_id: ids[0], hero_id: 64, matches_played: 30, wins: 18, kills: 300, deaths: 150, assists: 210, time_played: 30 * 2400, damage_per_min: 1500, networth_per_min: 1200, last_played: 1796255011 },
        { account_id: ids[0], hero_id: 1, matches_played: 10, wins: 4, kills: 50, deaths: 90, assists: 40, time_played: 10 * 2400, damage_per_min: 900, networth_per_min: 800, last_played: 1795636139 },
      ] };
    }
    const hist = /^\/v1\/players\/(\d+)\/match-history$/.exec(path);
    if (hist) {
      if (!PROFILES[Number(hist[1])]) return { json: [] };
      return { json: [
        { match_id: 10, hero_id: 64, start_time: 1796181073, game_mode: 1, match_mode: 1, player_team: 0, match_result: 1, player_match_outcome: 2, player_kills: 25, player_deaths: 14, player_assists: 8, net_worth: 74852, last_hits: 145, match_duration_s: 2670 },
        { match_id: 11, hero_id: 64, start_time: 1796255011, game_mode: 1, match_mode: 4, player_team: 0, match_result: 0, player_match_outcome: 1, player_kills: 14, player_deaths: 8, player_assists: 7, net_worth: 58194, last_hits: 198, match_duration_s: 2679 },
      ] };
    }
    if (path === '/v1/matches/metadata') return { json: Number(req.query.match_ids) === MATCH.match_id ? [MATCH] : [] };
    const item = /^\/v1\/assets\/items\/(\d+)$/.exec(path);
    if (item) return ITEMS[item[1]] ? { json: { id: Number(item[1]), ...ITEMS[item[1]] } } : { status: 404, json: {} };
    const hero = /^\/v1\/assets\/heroes\/(\d+)$/.exec(path);
    if (hero) return HEROES[hero[1]] ? { json: { id: Number(hero[1]), name: HEROES[hero[1]] } } : { status: 404, json: {} };
    return { status: 404, json: {} };
  },
  'steamcommunity.com': (req) => {
    const path = new URL(req.url).pathname;
    if (path === '/id/nightshade/') return { text: `<?xml version="1.0"?><profile><steamID64>${toSteam64(MAIN)}</steamID64></profile>` };
    return { text: '<?xml version="1.0"?><response><error><![CDATA[The specified profile could not be found.]]></error></response>' };
  },
});

const ctxWith = ({ seen = [], config = {} } = {}) => createTestContext({
  id: 'plugin_deadlock', permissions: manifest.sdk.permissions, manifest: { id: 'plugin_deadlock' },
  hosts: manifest.services.hosts, web: web(seen), config,
});

test('account IDs from links, SteamID64, SteamID3 and plain IDs', () => {
  assert.equal(accountIdOf('76561199242893994'), MAIN);
  assert.equal(accountIdOf('https://steamcommunity.com/profiles/76561199242893994/'), MAIN);
  assert.equal(accountIdOf('[U:1:1282628266]'), MAIN);
  assert.equal(accountIdOf('1282628266'), MAIN);
  assert.equal(accountIdOf('hello'), null);
  assert.equal(accountIdOf('99999999999'), null);
  assert.equal(vanityOf('https://steamcommunity.com/id/nightshade/'), 'nightshade');
  assert.equal(toSteam64(MAIN), '76561199242893994');
});

test('link: several accounts per member, limit, unlink by number and all', async () => {
  const ctx = ctxWith({ config: { max_accounts: 2 } });
  let out = await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: 'https://steamcommunity.com/id/nightshade/' }, vars: vars(), interaction: 'l-1' });
  assert.equal(out.port, 'replied');
  assert.equal(ctx.answers.at(-1).kind, 'editReply');
  assert.match(ctx.answers.at(-1).message, /NightShade.*1\/2/);
  out = await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: String(SMURF) }, vars: vars() });
  assert.deepEqual([out.port, out.results[''], out.results['.count']], ['next', 'Smurfy', '2']);
  out = await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: toSteam64(MAIN) }, vars: vars() });
  assert.equal(out.results['.count'], '2', 'the same account again only renames');
  out = await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: '12345' }, vars: vars() });
  assert.equal(out.port, 'not_found', 'no Deadlock data for this ID');
  out = await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: 'nobody_at_all' }, vars: vars() });
  assert.equal(out.port, 'not_found');

  out = await runBlock(plugin, 'link', ctx, { config: { action: 'unlink', account: '2' }, vars: vars() });
  assert.deepEqual([out.results[''], out.results['.count']], ['Smurfy', '1']);
  out = await runBlock(plugin, 'link', ctx, { config: { action: 'unlink', account: 'someone' }, vars: vars() });
  assert.equal(out.results['.count'], '1');
  out = await runBlock(plugin, 'link', ctx, { config: { action: 'unlink' }, vars: vars() });
  assert.deepEqual([out.results[''], out.results['.count']], ['NightShade', '0']);
  assert.equal(await ctx.storage.get(`li:${GUILD}`), '[]');
});

test('stats: one embed per linked account with rank, numbers, heroes and form', async () => {
  const ctx = ctxWith();
  await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: String(MAIN) }, vars: vars() });
  await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: String(SMURF) }, vars: vars() });
  const out = await runBlock(plugin, 'stats', ctx, { config: {}, vars: vars(), interaction: 's-1' });
  assert.equal(out.port, 'replied');
  assert.deepEqual([out.results[''], out.results['.rank'], out.results['.matches'], out.results['.winrate'], out.results['.kda']], ['NightShade', 'Sentinel 2', '40', '55.0', '2.50']);
  const { embeds } = ctx.answers.at(-1).message;
  assert.equal(embeds.length, 2);
  assert.match(embeds[0].fields[0].value, /Sentinel 2/);
  assert.match(embeds[0].fields[1].value, /\*\*40\*\* matches · 22 W \(55\.0 %\)/);
  assert.match(embeds[0].fields[3].value, /^\*\*Drifter\*\* · 30 matches · 60\.0 %/);
  assert.equal(embeds[0].fields[4].value, '🟩🟥', 'newest first');
  assert.equal(embeds[0].thumbnail_url, 'https://api.deadlock-api.com/v1/assets/ranks/4/2/image');
  assert.match(embeds[1].title, /Smurfy/);
  assert.equal(await ctx.storage.get('hero:64'), 'Drifter', 'hero names are cached');
});

test('stats: typed names, other members, missing links and data', async () => {
  const ctx = ctxWith();
  let out = await runBlock(plugin, 'stats', ctx, { config: { player: 'Night Shade' }, vars: vars() });
  assert.deepEqual([out.port, out.results['.accountid']], ['next', String(MAIN)]);
  out = await runBlock(plugin, 'stats', ctx, { config: {}, vars: vars() });
  assert.equal(out.port, 'not_found');
  out = await runBlock(plugin, 'stats', ctx, { config: { member: `<@${YOU}>` }, vars: vars(), interaction: 's-2' });
  assert.match(ctx.answers.at(-1).message, /<@333333333333333333> has no linked Steam account/);
  assert.ok(ctx.answers.at(-1).ephemeral);
  out = await runBlock(plugin, 'stats', ctx, { config: { player: '777' }, vars: vars() });
  assert.equal(out.port, 'not_found');
});

test('matches: lines with hero, K/D/A, souls, mode; German texts', async () => {
  const ctx = ctxWith({ config: { language: 'de' } });
  const out = await runBlock(plugin, 'matches', ctx, { config: { player: String(MAIN) }, vars: vars(), interaction: 'm-1' });
  assert.equal(out.results['.count'], '2');
  const embed = ctx.answers.at(-1).message.embeds[0];
  assert.match(embed.title, /Letzte Matches: NightShade/);
  const [first, second] = embed.description.split('\n');
  assert.match(first, /^🟩 \*\*Drifter\*\* · 14\/8\/7 · 58\.2k Souls · 44:39 · Ranked .* · `11`$/);
  assert.match(second, /^🟥 .*Unranked/);
  assert.equal(embed.footer.text.split(' ')[0], '1-1');
});

test('leaderboard: linked accounts by rank in one request', async () => {
  const seen = [];
  const ctx = ctxWith({ seen });
  let out = await runBlock(plugin, 'leaderboard', ctx, { vars: vars(), interaction: 'b-0' });
  assert.equal(out.results['.count'], '0');
  await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: String(MAIN) }, vars: vars(ME) });
  await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: String(SMURF) }, vars: vars(YOU) });
  seen.length = 0;
  out = await runBlock(plugin, 'leaderboard', ctx, { vars: vars(), interaction: 'b-1' });
  const lines = out.results[''].split('\n');
  assert.match(lines[0], /^🥇 <@333333333333333333> · Smurfy — \*\*Emissary 1\*\*/);
  assert.match(lines[1], /^🥈 <@222222222222222222> · NightShade — \*\*Sentinel 2\*\*/);
  assert.equal(seen.length, 1);
});

test('match: teams, timeline and the build of the caller in it', async () => {
  const ctx = ctxWith();
  await runBlock(plugin, 'link', ctx, { config: { action: 'link', account: String(MAIN) }, vars: vars() });
  const out = await runBlock(plugin, 'match', ctx, { config: { match: 'https://example.com/match/155479099' }, vars: vars(), interaction: 'x-1' });
  assert.equal(out.port, 'replied');
  assert.deepEqual([out.results['.winner'], out.results['.duration']], ['Sapphire Flame', '39:14']);
  const embed = ctx.answers.at(-1).message.embeds[0];
  assert.match(embed.title, /Match 155479099/);
  assert.match(embed.description, /Ranked · 39:14 · <t:1797447277:f>/);
  assert.match(embed.description, /Bans: Infernus/);
  assert.match(embed.fields[0].name, /^🟧 Amber Hand · 42\.8k souls · 6 kills$/);
  assert.match(embed.fields[0].value, /^▸ \*\*Drifter\*\* NightShade · 6\/8\/15 · 42\.8k · 44\.4k dmg$/);
  assert.match(embed.fields[1].name, /Sapphire Flame 🏆/);
  assert.equal(embed.fields[2].value, '`9:08` 🟧 Amber Hand loses a Guardian\n`28:29` 🟦 Sapphire Flame takes the Rejuvenator\n`39:10` 🟧 Amber Hand loses the Patron');
  assert.match(embed.fields[3].name, /🟥 NightShade · Drifter/);
  assert.match(embed.fields[3].value, /\*\*Build:\*\* Headshot Booster \(2:00\) · Extra Stamina \(5:00\)$/, 'shop items only, in buy order, sold ones left out');
  assert.equal(await ctx.storage.get('item:900'), '-', 'abilities are cached as no item');
});

test('match: typed player, unknown and bad IDs', async () => {
  const ctx = ctxWith({ config: { language: 'de' } });
  let out = await runBlock(plugin, 'match', ctx, { config: { match: '155479099', player: String(SMURF) }, vars: vars(), interaction: 'x-2' });
  const embed = ctx.answers.at(-1).message.embeds[0];
  assert.match(embed.fields.at(-1).name, /🟩 Smurfy · Infernus/);
  assert.match(embed.fields[2].value, /Amber Hand verliert einen Guardian/);
  out = await runBlock(plugin, 'match', ctx, { config: { match: '42' }, vars: vars() });
  assert.equal(out.port, 'failed');
  assert.match(out.results['.error'], /keine Daten zu Match 42/);
  out = await runBlock(plugin, 'match', ctx, { config: { match: 'abc' }, vars: vars() });
  assert.match(out.results['.error'], /keine Match-ID/);
});

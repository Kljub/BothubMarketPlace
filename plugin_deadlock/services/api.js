// Service "api": Deadlock data from the community API deadlock-api.com (free,
// no API key; "http.outbound" to the hosts of bothub.json) and Steam custom
// URL names from steamcommunity.com.
//
// Deadlock knows players by their 32-bit Steam account ID (SteamID3):
// SteamID64 = 76561197960265728 + account ID.

export const API = 'https://api.deadlock-api.com';
export const STEAM = 'https://steamcommunity.com';
const BASE64 = 76561197960265728n;
const MAX_ACCOUNT = 4294967295;

/** A readable problem: code of the i18n texts plus placeholders. */
export class DeadlockError extends Error {
  constructor(code, params = {}) {
    super(code);
    this.code = code;
    this.params = params;
  }
}

/** Account ID -> SteamID64 (string). */
export const toSteam64 = (id) => String(BASE64 + BigInt(id));

/** A 32-bit account ID from a SteamID64, SteamID3 ([U:1:x]), account ID or profile link; null otherwise. */
export function accountIdOf(input) {
  const raw = String(input ?? '').trim();
  const profile = /steamcommunity\.com\/profiles\/(\d{17})/i.exec(raw)?.[1];
  const id64 = profile ?? (/^\d{17}$/.test(raw) ? raw : null);
  if (id64) {
    const id = BigInt(id64) - BASE64;
    return id > 0n && id <= BigInt(MAX_ACCOUNT) ? Number(id) : null;
  }
  const id3 = /^\[?U:1:(\d{1,10})\]?$/i.exec(raw)?.[1] ?? (/^\d{1,10}$/.test(raw) ? raw : null);
  if (id3) {
    const id = Number(id3);
    return id > 0 && id <= MAX_ACCOUNT ? id : null;
  }
  return null;
}

/** The custom URL name of a link (steamcommunity.com/id/<name>) or a bare word that can be one. */
export function vanityOf(input) {
  const raw = String(input ?? '').trim();
  const name = /steamcommunity\.com\/id\/([^/?#\s]+)/i.exec(raw)?.[1] ?? raw;
  return /^[A-Za-z0-9_-]{2,32}$/.test(name) ? name : null;
}

async function request(ctx, url, query) {
  let res;
  try {
    res = await ctx.http.get(url, { query, headers: { Accept: 'application/json' } });
  } catch (err) {
    const key = String(err?.message ?? err);
    if (key.includes('sdk.http.timeout')) throw new DeadlockError('err.timeout');
    if (key.includes('sdk.http.too_big')) throw new DeadlockError('err.too_big');
    if (key.includes('sdk.http.host_not_allowed') || key.includes('sdk.call.denied')) throw new DeadlockError('err.not_allowed');
    throw err;
  }
  if (res.status === 429) throw new DeadlockError('err.rate');
  if (res.status === 503 || res.status === 504) throw new DeadlockError('err.busy');
  return res;
}

async function getJson(ctx, path, query) {
  const res = await request(ctx, `${API}${path}`, query);
  if (res.status === 404) return null;
  if (res.status >= 400) throw new DeadlockError('err.http', { status: res.status });
  return res.json;
}

/** SteamID64 of a custom URL name (Steam's public XML profile); null when unknown. */
export async function resolveVanity(ctx, name) {
  const res = await request(ctx, `${STEAM}/id/${encodeURIComponent(name)}/`, { xml: '1' });
  if (res.status >= 400) return null;
  return /<steamID64>(\d{17})<\/steamID64>/.exec(String(res.text ?? ''))?.[1] ?? null;
}

/** Steam profiles the API knows: Map account ID -> { id, name, url, avatar, recent }. */
export async function profiles(ctx, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const list = await getJson(ctx, '/v1/players/steam', { account_ids: ids.join(',') });
  for (const p of Array.isArray(list) ? list : []) {
    const id = Number(p?.account_id);
    if (!id) continue;
    out.set(id, {
      id,
      name: String(p.personaname ?? id).slice(0, 64),
      url: String(p.profileurl ?? `${STEAM}/profiles/${toSteam64(id)}`),
      avatar: String(p.avatarfull ?? p.avatar ?? ''),
      recent: Number(p.matches_played_last_30d) || 0,
    });
  }
  return out;
}

/** Steam players by name (the API's own index); [{ id, name, url, avatar, recent }]. */
export async function search(ctx, text, limit = 5) {
  const list = await getJson(ctx, '/v1/players/steam-search', { search_query: String(text).slice(0, 64), limit: String(limit) });
  return (Array.isArray(list) ? list : []).filter((p) => Number(p?.account_id)).map((p) => ({
    id: Number(p.account_id),
    name: String(p.personaname ?? p.account_id).slice(0, 64),
    url: String(p.profileurl ?? ''),
    avatar: String(p.avatarfull ?? ''),
    recent: Number(p.matches_played_last_30d) || 0,
  }));
}

const rankOf = (r) => ({
  badge: Number(r?.badge) || 0,
  tier: Number(r?.rank) || 0,
  subrank: Number(r?.subrank) || 0,
  lastMatch: Number(r?.last_match?.start_time) || 0,
});

/** The ranks of several accounts: Map account ID -> { badge, tier, subrank, lastMatch }. */
export async function ranks(ctx, ids) {
  const out = new Map();
  if (!ids.length) return out;
  const list = await getJson(ctx, '/v1/players/rank', { account_ids: ids.join(',') });
  for (const r of Array.isArray(list) ? list : []) if (Number(r?.account_id)) out.set(Number(r.account_id), rankOf(r));
  return out;
}

/** The stats per hero of one account: [{ hero, matches, wins, kills, deaths, assists, seconds, damagePerMin, soulsPerMin, lastPlayed }]. */
export async function heroStats(ctx, id) {
  const list = await getJson(ctx, '/v1/players/hero-stats', { account_ids: String(id) });
  return (Array.isArray(list) ? list : []).map((h) => ({
    hero: Number(h.hero_id) || 0,
    matches: Number(h.matches_played) || 0,
    wins: Number(h.wins) || 0,
    kills: Number(h.kills) || 0,
    deaths: Number(h.deaths) || 0,
    assists: Number(h.assists) || 0,
    seconds: Number(h.time_played) || 0,
    damagePerMin: Number(h.damage_per_min) || 0,
    soulsPerMin: Number(h.networth_per_min) || 0,
    lastPlayed: Number(h.last_played) || 0,
  })).filter((h) => h.matches > 0);
}

/** Match modes of the API (enum order). */
export const MODES = { 1: 'unranked', 2: 'private', 3: 'bots', 4: 'ranked', 7: 'hero_labs', 8: 'placement' };

/** The match history of one account, newest first; null when it is too big to load. */
export async function matchHistory(ctx, id) {
  let list;
  try {
    list = await getJson(ctx, `/v1/players/${id}/match-history`);
  } catch (err) {
    if (err instanceof DeadlockError && err.code === 'err.too_big') return null;
    throw err;
  }
  return (Array.isArray(list) ? list : []).map((m) => {
    const outcome = Number(m.player_match_outcome);
    const win = outcome === 1 || (outcome !== 2 && Number(m.match_result) === Number(m.player_team));
    return {
      id: Number(m.match_id) || 0,
      hero: Number(m.hero_id) || 0,
      start: Number(m.start_time) || 0,
      seconds: Number(m.match_duration_s) || 0,
      mode: MODES[Number(m.match_mode)] ?? 'other',
      brawl: Number(m.game_mode) === 4,
      win,
      kills: Number(m.player_kills) || 0,
      deaths: Number(m.player_deaths) || 0,
      assists: Number(m.player_assists) || 0,
      souls: Number(m.net_worth) || 0,
      lastHits: Number(m.last_hits) || 0,
    };
  }).sort((a, b) => b.start - a.start);
}

/** Hero names, cached in the plugin storage ("hero:<id>"); "Hero #<id>" when unknown. */
export async function heroName(ctx, id) {
  const key = `hero:${id}`;
  const cached = await ctx.storage.get(key);
  if (cached) return cached;
  let hero = null;
  try {
    hero = await getJson(ctx, `/v1/assets/heroes/${id}`);
  } catch (err) {
    if (!(err instanceof DeadlockError)) throw err;
  }
  const name = typeof hero?.name === 'string' && hero.name ? hero.name.slice(0, 40) : null;
  if (!name) return `Hero #${id}`;
  await ctx.storage.set(key, name);
  return name;
}

/** Names of several heroes: Map id -> name. */
export async function heroNames(ctx, ids) {
  const out = new Map();
  for (const id of new Set(ids)) out.set(id, await heroName(ctx, id));
  return out;
}

/** A match ID from a number or a link that ends in one; null otherwise. */
export function matchIdOf(input) {
  const runs = String(input ?? '').trim().match(/\d+/g) ?? [];
  const id = runs.at(-1);
  return id && id.length <= 12 && Number(id) > 0 ? Number(id) : null;
}

// The metadata route of one match (/v1/matches/{id}/metadata) is over 1 MB for
// a full match (the SDK limit) and can ask Steam (2 requests an hour). The
// bulk route selects fields: about 150 KB, only matches the API has stored.
const ALL_MODES = 'unranked,ranked,private_lobby,coop_bot,server_test,tutorial,hero_labs';
const MODE_NAMES = { unranked: 'unranked', ranked: 'ranked', privatelobby: 'private', coopbot: 'bots', herolabs: 'hero_labs', calibration: 'placement' };
const teamOf = (v) => (/1$/.test(String(v ?? '')) ? 1 : 0);
const finalStat = (p, key) => Number(p?.final_stats?.[key]) || 0;

/**
 * One match: { id, start, seconds, mode, brawl, winner (0 | 1), bans: [hero],
 * players: [{ id, team, hero, kills, deaths, assists, souls, lastHits, denies,
 * level, damage, healing, taken, items: [{ id, time }] }],
 * events: [{ time, kind, team }] } with kind guardian, walker, base, shrine,
 * patron, rejuvenator. Null when the API does not know the match.
 */
export async function matchDetails(ctx, matchId) {
  const list = await getJson(ctx, '/v1/matches/metadata', {
    match_ids: String(matchId), match_mode: ALL_MODES, limit: '1',
    include_info: 'true', include_objectives: 'true', include_mid_boss: 'true',
    include_player_info: 'true', include_player_items: 'true', include_player_final_stats: 'true',
  });
  const m = Array.isArray(list) ? list.find((x) => Number(x?.match_id) === Number(matchId)) : null;
  if (!m) return null;
  const objective = (name) => {
    const n = String(name ?? '');
    if (n.startsWith('Tier1')) return 'guardian';
    if (n.startsWith('Tier2')) return 'walker';
    if (n.startsWith('BarrackBoss')) return 'base';
    if (n.startsWith('TitanShieldGenerator')) return 'shrine';
    if (n === 'Titan') return 'patron';
    return null;
  };
  const events = [
    ...(Array.isArray(m.objectives) ? m.objectives : [])
      .map((o) => ({ time: Number(o.destroyed_time_s) || 0, kind: objective(o.team_objective), team: teamOf(o.team) }))
      .filter((e) => e.kind && e.time > 0),
    ...(Array.isArray(m.mid_boss) ? m.mid_boss : [])
      .map((b) => ({ time: Number(b.destroyed_time_s) || 0, kind: 'rejuvenator', team: teamOf(b.team_claimed ?? b.team_killed) }))
      .filter((e) => e.time > 0),
  ].sort((a, b) => a.time - b.time);
  const start = Number(m.start_time) || Math.floor(Date.parse(`${String(m.start_time ?? '').replace(' ', 'T')}Z`) / 1000) || 0;
  return {
    id: Number(m.match_id),
    start,
    seconds: Number(m.duration_s) || 0,
    mode: MODE_NAMES[String(m.match_mode ?? '').toLowerCase().replace(/_/g, '')] ?? 'other',
    brawl: /brawl/i.test(String(m.game_mode ?? '')),
    winner: teamOf(m.winning_team),
    bans: (Array.isArray(m.banned_hero_ids) ? m.banned_hero_ids : []).map(Number).filter(Boolean),
    players: (Array.isArray(m.players) ? m.players : []).map((p) => ({
      id: Number(p.account_id) || 0,
      team: teamOf(p.team),
      hero: Number(p.hero_id) || 0,
      kills: Number(p.kills) || 0,
      deaths: Number(p.deaths) || 0,
      assists: Number(p.assists) || 0,
      souls: Number(p.net_worth) || 0,
      lastHits: Number(p.last_hits) || 0,
      denies: Number(p.denies) || 0,
      level: Number(p.player_level) || finalStat(p, 'level'),
      damage: finalStat(p, 'player_damage'),
      healing: finalStat(p, 'player_healing'),
      taken: finalStat(p, 'player_damage_taken'),
      // Abilities and their upgrades are in the list too; itemInfo() tells shop items apart.
      items: (Array.isArray(p.items) ? p.items : [])
        .filter((i) => !Number(i.sold_time_s))
        .map((i) => ({ id: Number(i.item_id) || 0, time: Number(i.game_time_s) || 0 })),
    })),
    events,
  };
}

/** A shop item ({ name, slot, tier }), cached in the plugin storage ("item:<id>"); null for abilities and unknown IDs. */
export async function itemInfo(ctx, id) {
  const key = `item:${id}`;
  const cached = await ctx.storage.get(key);
  if (cached) {
    try {
      return cached === '-' ? null : JSON.parse(cached);
    } catch {
      // a broken value: load again
    }
  }
  let item = null;
  try {
    item = await getJson(ctx, `/v1/assets/items/${id}`);
  } catch (err) {
    if (!(err instanceof DeadlockError)) throw err;
    return null;
  }
  const shop = item?.type === 'upgrade' && typeof item.name === 'string' && item.name;
  const info = shop ? { name: item.name.slice(0, 40), slot: String(item.item_slot_type ?? ''), tier: Number(item.item_tier) || 0 } : null;
  await ctx.storage.set(key, info ? JSON.stringify(info) : '-');
  return info;
}

/** The shop items of a list in buy order, each once: [{ id, time, name, slot, tier }]. */
export async function shopItems(ctx, items) {
  const ids = [...new Set(items.map((i) => i.id))].filter(Boolean);
  const infos = new Map(await Promise.all(ids.map(async (id) => [id, await itemInfo(ctx, id)])));
  const seen = new Set();
  const out = [];
  for (const i of [...items].sort((a, b) => a.time - b.time)) {
    const info = infos.get(i.id);
    if (!info || seen.has(i.id)) continue;
    seen.add(i.id);
    out.push({ ...i, ...info });
  }
  return out;
}

/** Rank names and colors of Deadlock (tier 0-11). */
export const TIERS = [
  ['Obscurus', '#333333'], ['Initiate', '#6A3E1E'], ['Seeker', '#882355'], ['Acolyte', '#5C6DAB'],
  ['Sentinel', '#719C47'], ['Mystic', '#DDA326'], ['Ritualist', '#EE4F57'], ['Emissary', '#B47FEB'],
  ['Oracle', '#955138'], ['Phantom', '#7C7C7C'], ['Ascendant', '#C39751'], ['Eternus', '#5CE9A9'],
];

/** "Oracle 3", or null when unranked. */
export function rankName(rank) {
  if (!rank || !rank.tier) return null;
  const name = TIERS[rank.tier]?.[0] ?? `Tier ${rank.tier}`;
  return rank.subrank ? `${name} ${rank.subrank}` : name;
}

/** The rank badge picture of the API. */
export const rankImage = (rank) => (rank?.tier ? `${API}/v1/assets/ranks/${rank.tier}/${Math.max(1, rank.subrank)}/image` : '');

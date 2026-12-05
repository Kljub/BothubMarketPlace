// Node plugin.plugin_deadlock.stats (/deadlock-stats): rank, matches, win
// rate, KDA, top heroes and recent form of a Deadlock player: the one typed,
// else every linked account of the member named or of the caller (one embed
// each).
// Results: '' (name), .accountid, .rank, .matches, .winrate, .kda, .error
// (of the first account). Ports: replied, next, not_found, failed.
import { DeadlockError, heroNames, heroStats, matchHistory, profiles, rankImage, rankName, ranks, TIERS } from '../services/api.js';
import { guarded, profileUrl, responder, targets } from '../services/answer.js';
import { lang, num, t } from '../services/i18n.js';
import { setting } from '../services/util.js';

const kdaOf = (k, d, a) => (k + a) / Math.max(1, d);

/** The numbers of one account. */
export function summarize(heroes) {
  const sum = (f) => heroes.reduce((s, h) => s + h[f], 0);
  const matches = sum('matches');
  const minutes = sum('seconds') / 60;
  const weighted = (f) => (minutes ? heroes.reduce((s, h) => s + h[f] * (h.seconds / 60), 0) / minutes : 0);
  const per = (v) => (matches ? v / matches : 0);
  return {
    matches,
    wins: sum('wins'),
    rate: matches ? (sum('wins') / matches) * 100 : 0,
    kills: per(sum('kills')),
    deaths: per(sum('deaths')),
    assists: per(sum('assists')),
    kda: kdaOf(sum('kills'), sum('deaths'), sum('assists')),
    hours: sum('seconds') / 3600,
    dpm: weighted('damagePerMin'),
    spm: weighted('soulsPerMin'),
    top: [...heroes].sort((a, b) => b.matches - a.matches || b.lastPlayed - a.lastPlayed).slice(0, 3),
  };
}

const hoursText = (h) => `${Math.floor(h)}h ${Math.round((h % 1) * 60)}m`;

/** @type {import('@bothub/sdk').BlockHandler} */
export default async function stats(ctx, { config, vars, interaction }) {
  const L = lang(ctx);
  const reply = responder(ctx, interaction);
  return guarded(L, interaction, reply, async () => {
    const list = (await targets(ctx, L, config, vars)).slice(0, 5);
    await reply.defer();
    const ids = list.map((a) => a.id);
    const [names, rankMap] = await Promise.all([profiles(ctx, ids), ranks(ctx, ids)]);
    const color = String(setting(ctx, 'color', '#c8a45c'));
    const views = [];
    for (const acc of list) {
      const [heroes, history] = await Promise.all([heroStats(ctx, acc.id), matchHistory(ctx, acc.id)]);
      const profile = names.get(acc.id);
      const name = profile?.name ?? acc.name ?? `Account ${acc.id}`;
      if (!heroes.length && !profile && list.length === 1) throw new DeadlockError('err.no_data', { name });
      views.push({ acc, profile, name, rank: rankMap.get(acc.id) ?? null, sum: summarize(heroes), history: history ?? [] });
    }
    const heroIds = views.flatMap((v) => v.sum.top.map((h) => h.hero));
    const heroName = await heroNames(ctx, heroIds);
    const embeds = views.map((v) => {
      const rank = rankName(v.rank);
      const form = v.history.slice(0, 10);
      const s = v.sum;
      return {
        color: rank ? TIERS[v.rank.tier]?.[1] ?? color : color,
        title: `🎯 ${v.name} — Deadlock`,
        url: v.profile?.url ?? profileUrl(v.acc.id),
        thumbnail_url: rankImage(v.rank) || v.profile?.avatar || undefined,
        fields: [
          { name: t(L, 'rank'), value: rank ? `**${rank}**${v.rank.lastMatch ? `\n${t(L, 'last_ranked', { when: `<t:${v.rank.lastMatch}:R>` })}` : ''}` : t(L, 'unranked'), inline: true },
          { name: t(L, 'overall'), value: t(L, 'overall_line', { matches: num(L, s.matches), wins: num(L, s.wins), rate: num(L, s.rate, 1), hours: hoursText(s.hours), recent: num(L, v.profile?.recent ?? 0) }), inline: true },
          { name: t(L, 'combat'), value: t(L, 'combat_line', { kda: num(L, s.kda, 2), k: num(L, s.kills, 1), d: num(L, s.deaths, 1), a: num(L, s.assists, 1), dpm: num(L, s.dpm), spm: num(L, s.spm) }) },
          { name: t(L, 'heroes'), value: s.top.map((h) => t(L, 'hero_line', { hero: heroName.get(h.hero), matches: num(L, h.matches), rate: num(L, (h.wins / h.matches) * 100, 1), kda: num(L, kdaOf(h.kills, h.deaths, h.assists), 2) })).join('\n') || t(L, 'no_matches') },
          { name: t(L, 'form', { n: form.length || 10 }), value: form.map((m) => (m.win ? '🟩' : '🟥')).join('') || t(L, 'no_matches') },
        ],
        footer: { text: `${t(L, 'footer')} · ID ${v.acc.id}` },
      };
    });
    await reply.send({ embeds });
    const first = views[0];
    return {
      port: interaction ? 'replied' : 'next',
      results: {
        '': first.name,
        '.accountid': String(first.acc.id),
        '.rank': rankName(first.rank) ?? t(L, 'unranked'),
        '.matches': String(first.sum.matches),
        '.winrate': first.sum.rate.toFixed(1),
        '.kda': first.sum.kda.toFixed(2),
      },
    };
  });
}

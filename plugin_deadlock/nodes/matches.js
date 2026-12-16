// Node plugin.plugin_deadlock.matches (/deadlock matches): the recent matches
// of a Deadlock player (typed, a member's or the caller's linked accounts, one
// embed each): hero, K/D/A, souls, length, mode, result and the match ID
// (for /deadlock match).
// Results: '' (the lines of the first account), .count, .error.
// Ports: replied, next, not_found, failed.
import { DeadlockError, heroNames, matchHistory, profiles } from '../services/api.js';
import { guarded, profileUrl, responder, targets } from '../services/answer.js';
import { lang, num, t } from '../services/i18n.js';
import { setting } from '../services/util.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const souls = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));

/** @type {import('@bothub/sdk').BlockHandler} */
export default async function matches(ctx, { config, vars, interaction }) {
  const L = lang(ctx);
  const reply = responder(ctx, interaction);
  return guarded(L, interaction, reply, async () => {
    const list = (await targets(ctx, L, config, vars)).slice(0, 5);
    await reply.defer();
    const count = Math.max(3, Math.min(15, Number(setting(ctx, 'match_count', 8)) || 8));
    const names = await profiles(ctx, list.map((a) => a.id));
    const views = [];
    for (const acc of list) {
      const name = names.get(acc.id)?.name ?? acc.name ?? `Account ${acc.id}`;
      const history = (await matchHistory(ctx, acc.id)) ?? [];
      if (!history.length && list.length === 1) throw new DeadlockError('err.no_data', { name });
      views.push({ acc, name, games: history.slice(0, count) });
    }
    const hero = await heroNames(ctx, views.flatMap((v) => v.games.map((m) => m.hero)));
    const texts = views.map((v) => v.games.map((m) => t(L, 'match_line', {
      icon: m.win ? '🟩' : '🟥',
      hero: hero.get(m.hero),
      k: m.kills, d: m.deaths, a: m.assists,
      souls: souls(m.souls),
      time: clock(m.seconds),
      mode: t(L, m.brawl ? 'mode.brawl' : `mode.${m.mode}`),
      when: `<t:${m.start}:R>`,
      id: m.id,
    })).join('\n') || t(L, 'no_matches'));
    const color = String(setting(ctx, 'color', '#c8a45c'));
    await reply.send({
      embeds: views.map((v, i) => {
        const wins = v.games.filter((m) => m.win).length;
        return {
          color,
          title: `🎯 ${t(L, 'matches_title', { name: v.name })}`,
          url: names.get(v.acc.id)?.url ?? profileUrl(v.acc.id),
          description: texts[i].slice(0, 4000),
          footer: { text: `${wins}-${v.games.length - wins} · ${t(L, 'footer')}` },
        };
      }),
    });
    return { port: interaction ? 'replied' : 'next', results: { '': texts[0], '.count': num('en', views[0].games.length) } };
  });
}

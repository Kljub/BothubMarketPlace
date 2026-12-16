// Node plugin.plugin_deadlock.match (/deadlock match): one match by its ID
// (shown in /deadlock matches): result, both teams (hero, player, K/D/A,
// souls, damage), the timeline of objectives and the Rejuvenator, and the
// build and numbers of one player (typed, else the caller's linked account
// that played in it).
// Results: '' (summary line), .winner, .duration, .error.
// Ports: replied, next, not_found, failed.
import { DeadlockError, heroNames, matchDetails, matchIdOf, profiles, shopItems } from '../services/api.js';
import { guarded, resolveAccount, responder } from '../services/answer.js';
import { lang, t } from '../services/i18n.js';
import { getAccounts } from '../services/links.js';
import { setting } from '../services/util.js';

const clock = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
const short = (n) => (n >= 1000 ? `${(n / 1000).toFixed(1)}k` : String(n));
const TEAM_ICON = ['🟧', '🟦'];

/** The player whose build is shown: the typed one, else a linked account of the caller in the match. */
async function focusOf(ctx, config, vars, match) {
  const typed = String(config.player ?? '').trim();
  if (typed) {
    const { id } = await resolveAccount(ctx, typed, { byName: true });
    return match.players.find((p) => p.id === id) ?? { missing: typed.slice(0, 64) };
  }
  const guild = vars['server.id'];
  const user = vars['user.id'];
  if (!guild || !user) return null;
  const mine = new Set((await getAccounts(ctx, guild, user)).map((a) => a.id));
  return match.players.find((p) => mine.has(p.id)) ?? null;
}

/** @type {import('@bothub/sdk').BlockHandler} */
export default async function match(ctx, { config, vars, interaction }) {
  const L = lang(ctx);
  const reply = responder(ctx, interaction);
  return guarded(L, interaction, reply, async () => {
    const typed = String(config.match ?? '').trim();
    const matchId = matchIdOf(typed);
    if (!matchId) throw new DeadlockError(typed ? 'err.bad_match' : 'err.no_match_id', { id: typed.slice(0, 64) });
    await reply.defer();
    const m = await matchDetails(ctx, matchId);
    if (!m || !m.players.length) throw new DeadlockError('err.no_match', { id: matchId });

    const found = await focusOf(ctx, config, vars, m);
    const focus = found && !found.missing ? found : null;
    const names = await profiles(ctx, m.players.map((p) => p.id).filter(Boolean));
    const hero = await heroNames(ctx, [...m.players.map((p) => p.hero), ...m.bans]);
    const nameOf = (p) => names.get(p.id)?.name ?? (p.id ? `Account ${p.id}` : '?');

    const teams = [0, 1].map((team) => {
      const players = m.players.filter((p) => p.team === team).sort((a, b) => b.souls - a.souls);
      const sum = (key) => players.reduce((n, p) => n + p[key], 0);
      const lines = players.map((p) => t(L, 'player_line', {
        me: p === focus ? '▸ ' : '',
        hero: hero.get(p.hero),
        name: nameOf(p).replace(/[*_`~|>]/g, ''),
        k: p.kills, d: p.deaths, a: p.assists,
        souls: short(p.souls),
        dmg: short(p.damage),
      }));
      return {
        name: `${TEAM_ICON[team]} ${t(L, `team.${team}`)}${m.winner === team ? ' 🏆' : ''} · ${t(L, 'team_sum', { souls: short(sum('souls')), kills: sum('kills') })}`,
        value: lines.join('\n').slice(0, 1024) || '—',
      };
    });

    const timeline = m.events.map((e) => t(L, e.kind === 'rejuvenator' ? 'event_rejuv' : 'event_lost', {
      time: clock(e.time), icon: TEAM_ICON[e.team], team: t(L, `team.${e.team}`), what: t(L, `obj.${e.kind}`),
    }));
    let timelineText = '';
    for (const line of timeline) {
      if (timelineText.length + line.length + 1 > 1020) break;
      timelineText += `${timelineText ? '\n' : ''}${line}`;
    }

    const mode = t(L, m.brawl ? 'mode.brawl' : `mode.${m.mode}`);
    const winner = t(L, `team.${m.winner}`);
    const description = [
      t(L, 'match_head', { mode, time: clock(m.seconds), when: m.start ? `<t:${m.start}:f>` : '?' }),
      t(L, 'match_winner', { icon: TEAM_ICON[m.winner], team: winner }),
      m.bans.length ? t(L, 'match_bans', { heroes: m.bans.map((h) => hero.get(h)).join(', ') }) : '',
      found?.missing ? t(L, 'match_not_in', { name: found.missing }) : '',
    ].filter(Boolean).join('\n');

    const fields = [...teams.map((f) => ({ ...f, inline: false }))];
    if (timelineText) fields.push({ name: t(L, 'timeline'), value: timelineText, inline: false });
    if (focus) {
      const build = await shopItems(ctx, focus.items);
      const won = focus.team === m.winner;
      fields.push({
        name: t(L, 'focus_title', { icon: won ? '🟩' : '🟥', name: nameOf(focus), hero: hero.get(focus.hero) }).slice(0, 256),
        value: [
          t(L, 'focus_line', {
            k: focus.kills, d: focus.deaths, a: focus.assists, souls: short(focus.souls), dmg: short(focus.damage),
            heal: short(focus.healing), taken: short(focus.taken), lh: focus.lastHits, dn: focus.denies, lvl: focus.level,
          }),
          build.length ? t(L, 'focus_build', { items: build.map((i) => `${i.name} (${clock(i.time)})`).join(' · ') }) : '',
        ].filter(Boolean).join('\n').slice(0, 1024),
        inline: false,
      });
    }

    await reply.send({
      embeds: [{
        color: String(setting(ctx, 'color', '#c8a45c')),
        title: `🎯 ${t(L, 'match_title', { id: m.id })}`,
        description,
        fields,
        footer: { text: t(L, 'footer') },
      }],
    });
    const summary = t(L, 'match_summary', { id: m.id, mode, time: clock(m.seconds), team: winner });
    return {
      port: interaction ? 'replied' : 'next',
      results: { '': summary, '.winner': winner, '.duration': clock(m.seconds) },
    };
  });
}

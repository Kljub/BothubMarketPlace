// Node plugin.plugin_deadlock.leaderboard (/deadlock leaderboard): every
// linked account of this server by Deadlock rank (one batch request).
// Results: '' (the list as text), .count, .error. Ports: replied, next, failed.
import { DeadlockError, rankName, ranks } from '../services/api.js';
import { guarded, responder } from '../services/answer.js';
import { lang, t } from '../services/i18n.js';
import { serverAccounts } from '../services/links.js';
import { setting } from '../services/util.js';

const MEDALS = ['🥇', '🥈', '🥉'];

/** @type {import('@bothub/sdk').BlockHandler} */
export default async function leaderboard(ctx, { vars, interaction }) {
  const L = lang(ctx);
  const reply = responder(ctx, interaction);
  return guarded(L, interaction, reply, async () => {
    const guild = vars['server.id'];
    if (!guild) throw new DeadlockError('err.server');
    const accounts = await serverAccounts(ctx, guild);
    let text = t(L, 'lb_none');
    if (accounts.length) {
      await reply.defer();
      const rankMap = new Map();
      const ids = [...new Set(accounts.map((a) => a.id))];
      for (let i = 0; i < ids.length; i += 100) for (const [id, r] of await ranks(ctx, ids.slice(i, i + 100))) rankMap.set(id, r);
      const rows = accounts.map((a) => ({ ...a, rank: rankMap.get(a.id) ?? null }));
      rows.sort((a, b) => (b.rank?.badge ?? -1) - (a.rank?.badge ?? -1) || String(a.name).localeCompare(String(b.name)));
      text = rows.slice(0, 25).map((r, i) => `${MEDALS[i] ?? `${i + 1}.`} <@${r.user}> · ${r.name} — ${rankName(r.rank) ? `**${rankName(r.rank)}**` : t(L, 'unranked')}`).join('\n');
    }
    await reply.send({
      embeds: [{ color: String(setting(ctx, 'color', '#c8a45c')), title: `🏆 ${t(L, 'lb_title')}`, description: text, footer: { text: t(L, 'lb_footer', { n: accounts.length }) } }],
    });
    return { port: interaction ? 'replied' : 'next', results: { '': text, '.count': String(accounts.length) } };
  });
}

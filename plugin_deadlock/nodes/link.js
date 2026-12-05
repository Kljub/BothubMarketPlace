// Node plugin.plugin_deadlock.link (/deadlock link, /deadlock unlink): a
// member links a Steam account on this server (up to 5, setting
// "max_accounts") or removes one or all of them.
// Results: '' (account name), .accountid, .count (linked accounts), .error.
// Ports: replied, next, not_found, failed.
import { accountIdOf, DeadlockError, heroStats, profiles, resolveVanity, vanityOf } from '../services/api.js';
import { guarded, resolveAccount, responder } from '../services/answer.js';
import { lang, t } from '../services/i18n.js';
import { addAccount, getAccounts, MAX_ACCOUNTS, MAX_MEMBERS, removeAccounts } from '../services/links.js';
import { setting } from '../services/util.js';

/** The linked accounts an unlink text means: list number, name, ID or link. */
async function pick(ctx, list, typed) {
  const text = String(typed).trim();
  const n = /^\d$/.test(text) ? Number(text) : 0;
  if (n >= 1 && n <= list.length) return [list[n - 1]];
  const lower = text.toLowerCase();
  const byName = list.filter((a) => String(a.name).toLowerCase() === lower);
  if (byName.length) return byName;
  let id = accountIdOf(text);
  if (!id && vanityOf(text)) id = accountIdOf(await resolveVanity(ctx, vanityOf(text)) ?? '');
  return id ? list.filter((a) => a.id === id) : [];
}

/** @type {import('@bothub/sdk').BlockHandler} */
export default async function link(ctx, { config, vars, interaction }) {
  const L = lang(ctx);
  const reply = responder(ctx, interaction, { ephemeral: true });
  return guarded(L, interaction, reply, async () => {
    const guild = vars['server.id'];
    const user = vars['user.id'];
    if (!guild || !user) throw new DeadlockError('err.server');
    const typed = String(config.account ?? '').trim();
    const done = (text, results) => reply.send(text).then(() => ({ port: interaction ? 'replied' : 'next', results }));

    if (config.action === 'unlink') {
      const list = await getAccounts(ctx, guild, user);
      if (!list.length) return done(t(L, 'unlinked_none'), { '': '', '.count': '0' });
      const chosen = typed ? await pick(ctx, list, typed) : list;
      if (!chosen.length) {
        return done(t(L, 'unlinked_unknown', { name: typed.slice(0, 64), names: list.map((a, i) => `${i + 1}. ${a.name}`).join(', ') }), { '': '', '.count': String(list.length) });
      }
      const removed = await removeAccounts(ctx, guild, user, chosen.map((a) => a.id));
      return done(t(L, 'unlinked', { names: removed.map((a) => `**${a.name}**`).join(', ') }), {
        '': removed.map((a) => a.name).join(', '), '.count': String(list.length - removed.length),
      });
    }

    await reply.defer();
    const { id } = await resolveAccount(ctx, typed);
    const profile = (await profiles(ctx, [id])).get(id);
    if (!profile && !(await heroStats(ctx, id)).length) throw new DeadlockError('err.no_data', { name: typed.slice(0, 64) });
    const name = profile?.name ?? `Account ${id}`;
    const max = Math.max(1, Math.min(MAX_ACCOUNTS, Number(setting(ctx, 'max_accounts', MAX_ACCOUNTS)) || MAX_ACCOUNTS));
    const state = await addAccount(ctx, guild, user, { id, name }, max);
    if (state === 'full') throw new DeadlockError('err.full', { max });
    if (state === 'server_full') throw new DeadlockError('err.server_full', { max: MAX_MEMBERS });
    const count = (await getAccounts(ctx, guild, user)).length;
    return done(t(L, state === 'known' ? 'linked_known' : 'linked', { name, count, max }), { '': name, '.accountid': String(id), '.count': String(count) });
  });
}

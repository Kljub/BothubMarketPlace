// Service "links": members link up to 5 Steam accounts per server
// (/deadlock link). Storage: "a:<guild>:<user>" = [{ id, name }] (account ID
// and Steam name at link time), "li:<guild>" = [user IDs with links].
import { readJson, writeJson } from './storage.js';

export const MAX_MEMBERS = 500;
export const MAX_ACCOUNTS = 5;

export const getAccounts = (ctx, guild, user) => readJson(ctx, `a:${guild}:${user}`, []);

/** Adds an account; 'added', 'known', 'full' (member) or 'server_full'. */
export async function addAccount(ctx, guild, user, account, max = MAX_ACCOUNTS) {
  const list = await getAccounts(ctx, guild, user);
  const i = list.findIndex((a) => a.id === account.id);
  if (i >= 0) {
    list[i] = { id: account.id, name: account.name };
    await writeJson(ctx, `a:${guild}:${user}`, list);
    return 'known';
  }
  if (list.length >= Math.min(max, MAX_ACCOUNTS)) return 'full';
  const users = await readJson(ctx, `li:${guild}`, []);
  if (!users.includes(user)) {
    if (users.length >= MAX_MEMBERS) return 'server_full';
    await writeJson(ctx, `li:${guild}`, [...users, user]);
  }
  await writeJson(ctx, `a:${guild}:${user}`, [...list, { id: account.id, name: account.name }]);
  return 'added';
}

/** Removes accounts (the given IDs, or all with null); the removed ones. */
export async function removeAccounts(ctx, guild, user, ids = null) {
  const list = await getAccounts(ctx, guild, user);
  const removed = ids ? list.filter((a) => ids.includes(a.id)) : list;
  const rest = list.filter((a) => !removed.includes(a));
  if (rest.length) await writeJson(ctx, `a:${guild}:${user}`, rest);
  else {
    await ctx.storage.delete(`a:${guild}:${user}`);
    const users = await readJson(ctx, `li:${guild}`, []);
    if (users.includes(user)) await writeJson(ctx, `li:${guild}`, users.filter((u) => u !== user));
  }
  return removed;
}

/** Every linked account of a server: [{ user, id, name }]. */
export async function serverAccounts(ctx, guild) {
  const out = [];
  for (const user of await readJson(ctx, `li:${guild}`, [])) for (const a of await getAccounts(ctx, guild, user)) out.push({ user, id: a.id, name: a.name });
  return out;
}

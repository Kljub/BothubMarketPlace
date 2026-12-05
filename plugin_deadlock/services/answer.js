// Service "answer": whose accounts a block shows and how it answers.
import { accountIdOf, DeadlockError, profiles, resolveVanity, search, toSteam64, vanityOf } from './api.js';
import { t } from './i18n.js';
import { getAccounts } from './links.js';

/** A user ID from "<@123>", "123" or "". */
export const userId = (v) => /^<?@?!?(\d{15,22})>?$/.exec(String(v ?? '').trim())?.[1] ?? '';

/**
 * One Steam account from what a member typed: profile link, SteamID64,
 * SteamID3, account ID, custom URL name or (byName) a Steam name of the
 * API's index. { id, name? } or a DeadlockError.
 */
export async function resolveAccount(ctx, typed, { byName = false } = {}) {
  const text = String(typed ?? '').trim();
  if (!text) throw new DeadlockError('err.no_input');
  const direct = accountIdOf(text);
  if (direct) return { id: direct };
  const vanity = vanityOf(text);
  if (vanity) {
    const id64 = await resolveVanity(ctx, vanity);
    const id = id64 ? accountIdOf(id64) : null;
    // A bare word may be a custom URL name of someone else: by name, only an account Deadlock knows counts.
    if (id && (!byName || /steamcommunity\.com/i.test(text) || (await profiles(ctx, [id])).has(id))) return { id };
  }
  if (byName && !/steamcommunity\.com/i.test(text)) {
    const hit = (await search(ctx, text, 1))[0];
    if (hit) return { id: hit.id, name: hit.name };
  }
  throw new DeadlockError('err.not_found', { name: text.slice(0, 64) });
}

/**
 * The accounts to show: the one typed, else the linked ones of the member
 * named, else the caller's linked ones. [{ id, name?, user? }]
 */
export async function targets(ctx, L, config, vars) {
  const typed = String(config.player ?? '').trim();
  if (typed) return [await resolveAccount(ctx, typed, { byName: true })];
  const guild = vars['server.id'];
  const self = vars['user.id'];
  const member = userId(config.member);
  const who = member || self;
  const list = guild && who ? await getAccounts(ctx, guild, who) : [];
  if (!list.length) {
    if (member && member !== self) throw new DeadlockError('err.not_linked', { who: `<@${member}>` });
    throw new DeadlockError('err.no_link');
  }
  return list.map((a) => ({ ...a, user: who }));
}

/** Answers of a block: defer() first for slow work, then send(). */
export function responder(ctx, interaction, { ephemeral = false } = {}) {
  let deferred = false;
  const opts = ephemeral ? { ephemeral: true } : undefined;
  return {
    async defer() {
      if (!interaction || deferred) return;
      await ctx.interaction.deferReply(interaction, opts);
      deferred = true;
    },
    async send(message, { error = false } = {}) {
      if (!interaction) return;
      if (deferred) await ctx.interaction.editReply(interaction, message);
      else await ctx.interaction.reply(interaction, message, error || ephemeral ? { ephemeral: true } : undefined);
    },
  };
}

/** Port of an error. */
export function portOf(err) {
  if (['err.not_found', 'err.no_data', 'err.no_input', 'err.not_linked', 'err.no_link'].includes(err.code)) return 'not_found';
  return 'failed';
}

/** Runs a block body; DeadlockErrors become an answer and a port. */
export async function guarded(L, interaction, reply, body) {
  try {
    return await body();
  } catch (err) {
    if (!(err instanceof DeadlockError)) throw err;
    const text = t(L, err.code, err.params);
    await reply.send(`❌ ${text}`, { error: true });
    return { port: interaction ? 'replied' : portOf(err), results: { '.error': text } };
  }
}

/** Profile link of an account. */
export const profileUrl = (id) => `https://steamcommunity.com/profiles/${toSteam64(id)}`;

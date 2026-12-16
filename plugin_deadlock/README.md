# Deadlock Tracker

Stats of Valve's [Deadlock](https://store.steampowered.com/app/1422450/Deadlock/)
in Discord, from the free community API [deadlock-api.com](https://deadlock-api.com)
(no API key). Members link their Steam accounts, up to 5 each, and see rank,
win rate, KDA, top heroes and recent matches for all of them.

## Setup (admin)

1. Install the plugin (Admin → Plugins).
2. Admin → SDK Policies: allow `http.outbound` (requests only to
   `api.deadlock-api.com` and `steamcommunity.com`), `storage` and
   `discord.interactions.reply` for the plugin.
3. On the bot: Plugins → Deadlock Tracker → switch the commands on.

## Commands

| Command | What it does |
|---|---|
| `/deadlock link account:<…>` | Links a Steam account: profile link (`steamcommunity.com/profiles/…` or `/id/…`), SteamID64, SteamID3 or Deadlock account ID. Up to 5 per member (setting). Linking the same account again updates its name. |
| `/deadlock unlink [account:<…>]` | Removes one account (its number in the list, its name or its link) or, empty, all of them. |
| `/deadlock stats [player] [member]` | One embed per account: rank with badge, matches, wins and win rate, time played, matches in the last 30 days, KDA per match, damage and souls per minute, top 3 heroes, the last 10 results. Empty: your linked accounts; `member`: theirs; `player`: any Steam account or a Steam name. |
| `/deadlock matches [player] [member]` | The recent matches per account: hero, K/D/A, souls, length, mode, result, match ID. |
| `/deadlock match id:<…> [player]` | One match by its ID (`/deadlock matches` shows it at the end of each line): mode, length, winner, bans; both teams with hero, player, K/D/A, souls and damage; the timeline of lost objectives and the Rejuvenator; for one player (typed, else your linked account in the match) damage, healing, last hits and the item build in buy order. |
| `/deadlock leaderboard` | Every linked account of the server by rank (top 25). |

Links are kept per server.

## Settings

- **Language**: English or German.
- **Embed color** (stats embeds take the color of the rank).
- **Max. Steam accounts per member** (1-5, default 5).
- **Matches in /deadlock matches** (3-15, default 8).

## Blocks

| Block | Config | Results | Ports |
|---|---|---|---|
| **Deadlock link** (`plugin.plugin_deadlock.link`) | action link / unlink, account | `{Var}` (name), `.accountid`, `.count`, `.error` | replied, next, not_found, failed |
| **Deadlock stats** (`plugin.plugin_deadlock.stats`) | player, member | `{Var}` (name), `.accountid`, `.rank`, `.matches`, `.winrate`, `.kda`, `.error` | replied, next, not_found, failed |
| **Deadlock matches** (`plugin.plugin_deadlock.matches`) | player, member | `{Var}` (lines), `.count`, `.error` | replied, next, not_found, failed |
| **Deadlock match** (`plugin.plugin_deadlock.match`) | match, player | `{Var}` (summary), `.winner`, `.duration`, `.error` | replied, next, not_found, failed |
| **Deadlock leaderboard** (`plugin.plugin_deadlock.leaderboard`) | — | `{Var}` (list), `.count`, `.error` | replied, next, failed |

## Notes

- deadlock-api.com only knows players it has seen in matches. A new account
  shows data after its first matches are indexed.
- Linking needs no Steam login: like the Riot ID in the Riot plugin, a
  member says which account is theirs.
- Hero and item names are cached in the plugin storage.
- `/deadlock match` reads the API's stored matches (`/v1/matches/metadata`):
  a match shows up there a while after it ended. The full metadata of one
  match is over 1 MB, the limit of a plugin request.
- Not affiliated with Valve.

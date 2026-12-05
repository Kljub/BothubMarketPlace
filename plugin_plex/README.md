# Plex

Plex for Discord: library search, now playing, random picks, recommendations, Overseerr requests, account linking with a role, and new-content notices.

Version 1.2.0 · developer: BotHub · license: MIT

## Setup

1. **App Store → Plex → Install.** The install dialog lists the SDKs and sets them to "Allow".
2. **App Store → Plex → Sign in with Plex** (up to five servers: "Connect another server" fills `PLEX_TOKEN_2`/`PLEX_URL_2` … `_5`; libraries of server 2 show up as their own entries in the settings). One click: you sign in on plex.tv, BotHub stores the token as secret `PLEX_TOKEN` and your server address as secret `PLEX_URL`, and shares both with the plugin. Without the button: create both by hand under Settings → API / Secrets (address e.g. `http://192.168.1.10:32400`) and switch them on in the App Store. The plugin never sees them: the bot adds them to each request.
   - Optional for requests: secrets `OVERSEERR_URL` = `https://overseerr.example/api/v1` and `OVERSEERR_KEY` (API key); share them on the plugin's App Store page.
3. **Bot → Plugins → Plex**: pick the libraries Discord may see in *Shared libraries* (a dropdown of every library as "Server:Library", refreshed at bot start and every 30 minutes), choose the role and channels.
4. Webhooks (plugin page shows the URLs): Plex → Settings → Webhooks → `media`; Overseerr → Notifications → Webhook → `overseerr`.

The server token stays in the bot: the plugin never sees it, so embeds carry no poster links with the token. Members who run /plex link allow BotHub to edit their watchlist: their own plex.tv token is kept in the plugin's global storage (SDK permission `storage.global`) until /plex unlink. Links hold for every bot of the instance.

## Commands

Every command except /plex link has the option `visibility`: **Public** (everyone in the channel sees the answer) or **Only me**, chosen per use. Without it the default applies; the bot owner sets it per command on the plugin page (link, status, libraries, watchlist and unlink only for the member, the rest public). Errors are always only for the member.

| Command | What it does |
|---|---|
| `/plex link` | A code to enter on plex.tv/link (15 min); the bot confirms by DM and gives the linked role |
| `/plex unlink` | Removes the link and the role |
| `/plex status` | Connection, version, playbacks, shared libraries, your link |
| `/plex nowplaying` | Active playbacks in the shared libraries |
| `/plex search title` | First hit in the shared libraries |
| `/plex random [library] [genre] [unwatched]` | Random title with an "Again" button |
| `/plex recommend` | Unwatched title in your favourite genre (watch history) |
| `/plex request title` | Overseerr request; DM when approved, available or declined |
| `/plex libraries` | Libraries with their IDs (Manage Server) |
| `/plex watchlist list` | Shows your Plex watchlist (needs /plex link) |
| `/plex watchlist add <title>` | Adds a movie or show to your watchlist |
| `/plex watchlist remove <title>` | Removes a title from your watchlist |

All commands are graphs in the Custom Command Builder and can be changed there.

## Develop

```
npm test                          # in this folder

# in Bothub/sdk/market:
npm run validate -- plugin_plex
npm run pack -- plugin_plex
npm run index
```

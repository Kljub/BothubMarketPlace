# BotHub Marketplace

Plugins for [BotHub](https://github.com/Kljub/BotHub), the self-hosted
dashboard for your own Discord bots. BotHub's App Store (Admin → Plugins)
reads `index.json` of this repo and installs the plugins from the release
zips. Every plugin runs in a sandbox and can only do what its SDK
permissions allow; the admin switches those on under **Admin → SDK
Policies**.

## Plugins

| Plugin | What it does | Commands |
|---|---|---|
| 🤖 **AI Chat** | Chat with an AI (OpenAI, Anthropic, Groq, NVIDIA, Ollama, any OpenAI-compatible server): answers to mentions, memory, persona prompts, optional web search | `/ai ask`, `/ai reset` |
| 🔎 **AniSearch** | Anime and manga search, airing schedules and reminders | `/anisearch …` (6) |
| 🎨 **ArcEnCiel** | Image generation with Arc en Ciel: text to image, image to image, auto-tagging; upscale and regenerate buttons | `/arc imagine`, `/arc img2img`, `/arc autotag`, `/arc models` |
| 🧬 **BotLife** | A life simulator like BitLife: school, jobs, love, family, houses, crime and prison, death and the next generation, in a private panel | `/botlife play`, `/botlife profile`, `/botlife top` |
| 🎰 **Casino** | Coinflip, dice, slots, roulette and blackjack with bets; payout rate (RTP) per bot | `/casino …` (5) |
| 🕵️ **Criminal** | Rob another member's wallet, or a member's bank with a crew: chance, loot, fine and cooldown per bot | `/crime steal`, `/crime rob-bank` |
| 🎯 **Deadlock Tracker** | Deadlock stats: members link up to 5 Steam accounts; rank, win rate, KDA, top heroes, recent matches, single matches with teams, timeline and build, server leaderboard (deadlock-api.com, no key) | `/deadlock stats`, `/deadlock matches`, `/deadlock match` … (6) |
| 😀 **Emoji Manager** | Emoji menus and emoji uploads | `/emoji-menu …` (4) |
| 🪼 **Jellyfin** | Jellyfin for Discord: search with posters, now playing, random picks, recommendations, Jellyseerr requests, Quick Connect linking with a role, favorites, music in voice, new-content notices | `/jellyfin …` (13) |
| 🎮 **Minigames** | Dice duels, 5 dice, higher or lower, scratch cards, double or steal, mastermind, hangman, match pairs, lights out, begging, fishing | `/minigame …` (16) |
| 💣 **Minesweeper** | A mine bet on 24 fields with a rising multiplier | `/minesweeper` |
| 🎶 **Music Quiz** | Guess the song: 30 second Deezer clips in the voice channel, four answers as buttons; charts, genres, decades or any Deezer playlist, server leaderboard (needs the Music module) | `/musicquiz start`, `/musicquiz stop`, `/musicquiz top` |
| 🎬 **Plex** | Plex for Discord: library search with posters, now playing, random picks, Overseerr requests, account linking, new-content notices | `/plex …` (13) |
| 🥔 **Potato Pirates** | The coding card game: program ships with loops and if/else, sink crews or collect 7 Potato Kings; multiplayer or vs. bots (3 levels) | `/potatopirates` |
| 🎮 **Riot Games Stats Tracker** | Valorant, League of Legends, TFT and Legends of Runeterra: ranks, recent matches, linked Riot IDs, a tracker for new matches and rank changes, leaderboards (HenrikDev and Riot API keys) | `/riot …` (10) |
| 🧡 **Patreon Linking** | Patreon tiers become Discord roles for patrons who connected Discord in Patreon: tier, patron and former-patron roles, sync plus webhooks, announcements | `/patreon status`, `/patreon sync` |
| 🟥 **Roblox Verification** | Link Roblox accounts with a profile phrase: verified role, rank binds, game pass roles, Roblox nickname, profiles | `/roblox verify`, `/roblox profile`, `/roblox update`, `/roblox unlink` |
| ✂️ **Rock Paper Scissors** | Against the bot or as a duel, optional bets | `/rps play`, `/rps duel` |
| 💾 **Server Backup** | Backups of a whole server by command or schedule; restore or clone into another server | `/backup …` |
| 🔊 **Soundboard** | Sound clips in your voice channel: panel with buttons, uploads in the dashboard | `/soundboard …` (6) |
| 🖌️ **Stable Diffusion Forge** | Images from your own Forge server: text and image to image, upscale and regenerate buttons, progress, model dropdowns | `/forge imagine`, `/forge img2img` |
| 📎 **Temp Attachments** | Files or texts behind an access button: password, dates, max. uses, roles | `/tempfile …` (4) |
| ❌ **Tic Tac Toe** | Against the bot or as a duel, optional bets | `/tictactoe` |
| 🌐 **Translation** | DeepL translations: react with a flag to translate a message into that language, or /translate; channels, roles, daily limit | `/translate` |
| 🎴 **Trading Cards** | Collect cards: packs, collection, trading and gifts | `/cards …` |
| 🌤️ **Weather** | Current weather from OpenWeatherMap | `/weather` |
| 📡 **Website Status Check** | Status board for websites plus a downtime detector for services (AWS, Google Cloud, Azure, Cloudflare, Discord, GitHub, PlayStation, Xbox, Minecraft and Steam game servers …) with down / back-up alerts, user reports from members | `/site status`, `/site report`, `/site check` |
| 🧮 **Steam Calc & Stats** | Account value, profiles, achievements and an achievement tracker (Steam Web API key) | `/steam calc`, `/steam profile`, `/steam achievements` |
| 🎮 **Steam Game Tracker** | Sales, free games and patch notes of Steam games in a channel | `/steam-game` |
| 💼 **Work** | A job system: jobs with pay range and cooldown | `/job list`, `/job accept`, `/job leave`, `/job work` |

A plugin with several commands puts them under one main command with
subcommands (`/riot link`, `/riot valorant`), so it takes one of Discord's
100 command slots of a bot.

Each plugin folder has its own `README.md` with setup, settings and the SDK
permissions it needs. Games with bets use the bot's **Economy** module.

## Install

1. In BotHub: **Admin → Plugins (App Store)** → pick a plugin → Install.
2. Switch on the SDK permissions it asks for (Admin → SDK Policies).
3. API keys and addresses (AI Chat, ArcEnCiel, Forge, Plex, Weather, …) go into **Settings → API /
   Secrets**; every user keeps their own, and a bot uses its owner's keys.
4. On the bot: **Plugins** → the plugin → settings; its commands are Custom
   Commands you switch on there.

## Repository layout

```
index.json            the catalog BotHub reads (written by the market tools)
Template/             the starting point of a new plugin (never packed)
plugin_<name>/        one plugin
  bothub.json         manifest: id, version, SDK permissions, commands, nodes, services
  index.js            entry: joins the layers
  nodes/              builder blocks (<name>.json definition + <name>.js handler)
  commands/           slash commands as Custom Command graphs
  services/           the plugin's logic
  dashboard/          settings page (settings.json)
  lang/               en.json, de.json
  test/               node:test tests with the SDK test kit (test/lib)
```

## Develop

The tools live in the BotHub repo (`sdk/market`) and find this repo next to
it (`BOTHUB_MARKET_DIR`, default `../BothubMarketPlace`):

```
npm run create -- myplugin --features nodes,commands,storage   # new plugin_myplugin/
npm run validate [-- plugin_x]                                  # the checks of the BotHub install
npm test [-- plugin_x]                                          # the plugin's tests
npm run sync-sdk [-- plugin_x]                                  # fresh SDK test kit into test/lib
npm run pack -- plugin_x                                        # dist/<id>-<version>.zip + SHA-256
npm run index                                                   # index.json
npm run check                                                   # validate + test + index --check
```

The SDK reference is `sdk/API.md` and `shared/plugin-format.md` in the BotHub
repo. Plugins never get a database handle, the bot token or direct network
access: every call goes through the SDK manager of the bot.

## Publishing a version

1. Raise `version` in the plugin's `bothub.json`, run `npm run check`.
2. `npm run pack -- plugin_x`, then `npm run index`.
3. GitHub Release `plugin_x-<version>` with the zip as asset; commit
   `index.json`.

## License

Plugins of the BotHub Marketplace by [Kljub](https://github.com/Kljub),
original repository: <https://github.com/Kljub/BothubMarketPlace>, for
[BotHub](https://github.com/Kljub/BothubV3).

Licensed under the [PolyForm Noncommercial License 1.0.0](LICENSE) (the
manifests say `PolyForm-Noncommercial-1.0.0`): free for personal use,
hobby projects, communities, education and non-profit organisations; **no
commercial use**. Copies, forks and derived works must keep the
`Required Notice:` lines of [LICENSE](LICENSE), that is, the name BotHub,
the copyright and the link to this repository as the original. Versions
released before this change stay under MIT.

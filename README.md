<p align="center">
  <img src="src/public/kai.png" alt="Kai the Sage" width="280">
</p>

<h1 align="center">Kai the Sage</h1>

<p align="center">
  <em>A quiet bot that watches the 3D printing world and writes you a postcard three times a week.</em>
</p>

<p align="center">
  <img src="https://img.shields.io/badge/runtime-Node%2022%2B-339933?logo=node.js&logoColor=white" alt="Node 22+">
  <img src="https://img.shields.io/badge/ai-Gemini%202.5%20Flash-4285F4?logo=google&logoColor=white" alt="Gemini 2.5 Flash">
  <img src="https://img.shields.io/badge/typescript-strict-3178C6?logo=typescript&logoColor=white" alt="TypeScript">
</p>

---

## what kai does

Kai is ForgeRealm's printer-news scout. He scrapes the major 3D printing subs (BambuLab, Prusa, Anycubic, FlashForge, Snapmaker, OrcaSlicer, ender3, FixMyPrint, and the general firehose), spots the breakout stories, hands them to Gemini 2.5 Flash for a tight summary, and drops a sub-1000-character digest into a Discord channel.

No dashboards. No noise. No "look at my print" showcases. Just **the top story** and **four lines of news** you can read in 60 seconds.

## the rhythm

- **Three digests per week**, by default Monday, Wednesday, Friday
- **Hot-topic alerts** fire on any day when a post crosses the score threshold or its title hits a keyword like *recall, fire, ddos, lawsuit, launch, ships*
- **Hard cap of 3 runs per ISO week**. Hot topics count toward the cap, so Kai never floods the channel
- **Dedup state** prevents the same post from appearing twice across runs

## quick start

```bash
git clone https://github.com/IshmamDC217/kai-the-sage-bot.git
cd kai-the-sage-bot
npm install
cp .env.example .env
# fill in GEMINI_API_KEY and DISCORD_WEBHOOK_URL
npm run digest
```

You'll need:

- A free [Gemini API key](https://aistudio.google.com/apikey) (250 requests/day free tier, Kai uses 3/week)
- A Discord webhook URL from channel settings → Integrations → Webhooks → New Webhook → Copy URL

## scheduling

Kai is designed to run **daily** via cron. Each invocation decides for itself whether to fire based on the day, the weekly budget, and whether the scrape contains a hot topic.

### Windows (Task Scheduler)

```powershell
$action = New-ScheduledTaskAction -Execute "npm" -Argument "run digest" -WorkingDirectory "A:\Projects\kai-the-sage-bot"
$trigger = New-ScheduledTaskTrigger -Daily -At 9am
Register-ScheduledTask -TaskName "kai-digest" -Action $action -Trigger $trigger
```

### Linux / macOS (cron)

```cron
0 9 * * * cd /path/to/kai-the-sage-bot && npm run digest >> kai.log 2>&1
```

### Manual fire (bypass all gates)

```bash
FORCE=1 npm run digest
```

## configuration

| Variable | Default | Purpose |
|---|---|---|
| `GEMINI_API_KEY` | *required* | Your Google AI Studio key |
| `GEMINI_MODEL` | `gemini-2.5-flash` | Model identifier |
| `DISCORD_WEBHOOK_URL` | *required* | Where digests land |
| `DIGEST_DAYS` | `mon,wed,fri` | Days Kai fires scheduled digests |
| `MAX_RUNS_PER_WEEK` | `3` | Hard cap (hot topics included) |
| `HOT_TOPIC_SCORE` | `2000` | Score that auto-triggers an alert |
| `HOT_TOPIC_KEYWORDS` | *see .env.example* | Title keywords that trigger alerts |
| `FORCE` | *unset* | Set to `1` to bypass schedule + dedup |

## what kai watches

**Subs:** r/3Dprinting · r/BambuLab · r/prusa3d · r/AnycubicMakers · r/FlashForge · r/ender3 · r/Snapmaker · r/OrcaSlicer · r/FixMyPrint

**Keywords:** new 3d printer 2026 · creator 5 · snapmaker u1 · bambu a1 · prusa core one · anycubic kobra · orca slicer update

## sample output

> **Kai's digest · Wednesday 20 May**
>
> 🔥 **top story**
> prusa is reporting massive ddos attacks on printables and the prusa site following josef prusa's public statements on bambu lab's agpl violations.
>
> 📰 **news**
> • bambu lab faces renewed scrutiny over a new a1 fire incident
> • bondtech announces delays for indx founders edition shipments
> • new jetpack chamber heater for the prusa core one is released
> • joseph prusa publicly calls out bambu lab for agpl violations

A hot-topic alert uses a different header (`🚨 Kai's hot-topic alert`) and Gemini is instructed to lead with that specific post.

## architecture

```
src/
├── index.ts          daily decision logic (budget, schedule, hot-topic)
├── config.ts         env config
├── services/
│   ├── reddit.ts     scrape subs + searches, detect hot topics
│   ├── gemini.ts     Gemini 2.5 Flash summariser
│   ├── discord.ts    webhook poster (suppresses preview embeds)
│   └── tandem.ts     optional JS-heavy article fetcher
└── utils/logger.ts
```

Four runtime dependencies: `@google/genai`, `dotenv`, `pino`, `pino-pretty`. No Discord client, no MCP server, no Gmail, no daemon. One CLI, one job.

---

<p align="center">
  <em>kai the sage · quiet bot, sharp ears.</em>
</p>

# Kai the Sage — OpenClaw Setup

Kai is ForgeRealm's operations bot, running as a **native OpenClaw agent** alongside **Pip the Wise** via **Tandem**.

## Prerequisites

- Node.js 22+
- OpenClaw installed globally: `npm install -g openclaw@latest`
- OpenClaw gateway running: `openclaw gateway start`
- [Atomic Bot](https://atomicbot.ai) installed for local Gemma 4 model serving
- Gemma 4 26B MoE (Turbo Quant) downloaded via Atomic Bot — requires ~16 GB RAM
  - For lower-RAM machines: Gemma 4 4B works with ~4 GB RAM

## MCP Server

Kai's tools are exposed via an MCP server that OpenClaw calls:

```bash
npm run mcp
```

## OpenClaw Agent Config

Add Kai as a second agent in `~/.openclaw/openclaw.json`:

```json
{
  "agents": {
    "kai": {
      "name": "Kai the Sage",
      "model": {
        "primary": "atomicbot/gemma-4-26b-moe-tq",
        "fallback": "atomicbot/gemma-4-4b-tq"
      },
      "discord": {
        "enabled": true,
        "channels": ["your-channel-id"]
      },
      "mcpServers": {
        "kai-forgerealm": {
          "command": "tsx",
          "args": ["A:/Projects/kai/src/mcp/server.ts"],
          "env": {
            "GMAIL_CLIENT_ID": "",
            "GMAIL_CLIENT_SECRET": "",
            "GMAIL_REFRESH_TOKEN": "",
            "GOOGLE_SERVICE_ACCOUNT_EMAIL": "",
            "GOOGLE_PRIVATE_KEY": "",
            "ORCA_SLICER_PATH": "",
            "FLASHFORGE_API_URL": "",
            "REDDIT_USER_AGENT": "kai-forgerealm/1.0"
          }
        }
      },
      "tandem": {
        "enabled": true,
        "peers": ["pip"]
      }
    }
  }
}
```

## Local Model Setup (Gemma 4 via Atomic Bot)

Kai runs entirely on local Gemma 4 models — no API keys or cloud costs required.

### Quick Start

1. Download and install [Atomic Bot](https://atomicbot.ai)
2. Open Atomic Bot and download the **Gemma 4 26B MoE (Turbo Quant)** model
   - If your machine has less than 16 GB RAM, use **Gemma 4 4B** instead
3. Start the Atomic Bot local server (it exposes an OpenAI-compatible API)
4. Start OpenClaw gateway: `openclaw gateway start`
5. Kai will automatically connect to the local model

### Model Selection Guide

| Model | RAM Needed | Best For |
|-------|-----------|----------|
| Gemma 4 2B | ~2 GB | Mobile/Raspberry Pi, basic queries |
| Gemma 4 4B | ~4 GB | Lightweight laptops, simple tool calls |
| Gemma 4 26B MoE | ~16 GB | **Recommended** — best balance of speed and capability |
| Gemma 4 31B Dense | ~20 GB | Maximum quality, needs beefy hardware |

The 26B MoE model is recommended for Kai because it handles multi-tool workflows (Gmail + Sheets chaining, Reddit digests) well while staying responsive.

## Tandem with Pip

With Tandem enabled, Kai and Pip can collaborate:

- **Pip → Kai:** "New order came in from POS, log it to the expenses sheet"
- **Kai → Pip:** "Print job failed, check if this affects any pending orders"
- **Kai digest:** Posts weekly Reddit digests and inbox summaries to Discord

## Tools

| Tool | Description |
|------|-------------|
| `gmail_search` | Search Gmail with full query syntax |
| `gmail_read` | Read full email content |
| `gmail_draft` | Create draft emails |
| `gmail_label` | Apply labels to emails |
| `gmail_summarise_inbox` | Daily inbox digest grouped by sender |
| `sheets_create_report` | Create formatted reports with currency/totals |
| `sheets_append_row` | Append data to existing sheets |
| `sheets_read` | Read data from sheets |
| `print_queue_status` | Active printer status and jobs |
| `print_queue_history` | Recent print job history |
| `print_queue_watch` | Monitor a specific print job |
| `reddit_trending` | Top posts from 3D printing subreddits |
| `reddit_search` | Search for specific topics/techniques |
| `reddit_digest` | Weekly 3D printing community digest |

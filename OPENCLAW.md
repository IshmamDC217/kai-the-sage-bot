# Kai the Sage — OpenClaw Setup

Kai is ForgeRealm's operations bot, running as a **native OpenClaw agent** alongside **Pip the Wise** via **Tandem**.

## Prerequisites

- Node.js 22+
- OpenClaw installed globally: `npm install -g openclaw@latest`
- OpenClaw gateway running: `openclaw gateway start`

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
      "model": { "primary": "anthropic/claude-sonnet-4-6" },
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

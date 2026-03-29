#!/usr/bin/env node
/**
 * Kai — MCP Server
 *
 * ForgeRealm operations bot tools:
 *   - Gmail: read, search, draft, label emails
 *   - Sheets: create reports, log data, expense tracking
 *   - Print Queue: monitor Orca Slicer / FlashForge printers
 *   - Reddit: 3D printing news, trends, and popular prints
 */
import { McpServer } from '@modelcontextprotocol/sdk/server/mcp.js';
import { StdioServerTransport } from '@modelcontextprotocol/sdk/server/stdio.js';
import { z } from 'zod';
import { gmailTools } from './tools/gmail.js';
import { sheetsTools } from './tools/sheets.js';
import { printQueueTools } from './tools/print-queue.js';
import { redditTools } from './tools/reddit.js';

const server = new McpServer({
  name: 'kai-forgerealm',
  version: '1.0.0',
});

// ── Gmail Tools ───────────────────────────────────

server.tool(
  'gmail_search',
  'Search Gmail for emails matching a query. Supports Gmail search syntax (from:, subject:, after:, label:, etc).',
  {
    query: z.string().describe('Gmail search query'),
    max_results: z.number().default(10).describe('Max emails to return'),
  },
  gmailTools.search,
);

server.tool(
  'gmail_read',
  'Read the full content of an email by its message ID.',
  { message_id: z.string().describe('Gmail message ID') },
  gmailTools.read,
);

server.tool(
  'gmail_draft',
  'Create a draft email in Gmail.',
  {
    to: z.string().describe('Recipient email address'),
    subject: z.string().describe('Email subject'),
    body: z.string().describe('Email body (plain text)'),
  },
  gmailTools.draft,
);

server.tool(
  'gmail_label',
  'Apply a label to an email for organisation.',
  {
    message_id: z.string().describe('Gmail message ID'),
    label: z.string().describe('Label name to apply'),
  },
  gmailTools.label,
);

server.tool(
  'gmail_summarise_inbox',
  'Get a summary of unread emails grouped by sender/category. Good for daily digests.',
  { hours_back: z.number().default(24).describe('How many hours back to check') },
  gmailTools.summariseInbox,
);

// ── Google Sheets Tools ───────────────────────────

server.tool(
  'sheets_create_report',
  'Create a formatted Google Sheet report with headers, rows, and optional totals. Returns the sheet URL.',
  {
    title: z.string().describe('Spreadsheet title'),
    headers: z.array(z.string()).describe('Column headers'),
    rows: z.array(z.array(z.union([z.string(), z.number()]))).describe('Row data'),
    currency_columns: z.array(z.number()).default([]).describe('0-indexed columns with currency values'),
    include_total: z.boolean().default(false).describe('Add a totals row'),
  },
  sheetsTools.createReport,
);

server.tool(
  'sheets_append_row',
  'Append a row of data to an existing Google Sheet. Useful for logging expenses, print jobs, etc.',
  {
    spreadsheet_id: z.string().describe('Google Sheets spreadsheet ID'),
    sheet_name: z.string().default('Sheet1').describe('Tab name'),
    values: z.array(z.union([z.string(), z.number()])).describe('Row values to append'),
  },
  sheetsTools.appendRow,
);

server.tool(
  'sheets_read',
  'Read data from an existing Google Sheet.',
  {
    spreadsheet_id: z.string().describe('Google Sheets spreadsheet ID'),
    range: z.string().default('A:Z').describe('Cell range to read (e.g. A1:D10)'),
  },
  sheetsTools.read,
);

// ── Print Queue Tools ─────────────────────────────

server.tool(
  'print_queue_status',
  'Get the current status of all monitored printers — active jobs, progress, estimated time remaining.',
  {},
  printQueueTools.status,
);

server.tool(
  'print_queue_history',
  'Get recent print job history — completed, failed, and cancelled prints with duration and material used.',
  { limit: z.number().default(10).describe('Number of recent jobs to return') },
  printQueueTools.history,
);

server.tool(
  'print_queue_watch',
  'Start monitoring a specific print job and report progress updates.',
  { job_id: z.string().describe('Print job ID to watch') },
  printQueueTools.watch,
);

// ── Reddit / 3D Printing News Tools ───────────────

server.tool(
  'reddit_trending',
  'Get trending posts from 3D printing subreddits. Surfaces popular prints, tips, and news.',
  {
    subreddit: z.enum([
      '3Dprinting',
      'functionalprint',
      'PrintedMinis',
      'FixMyPrint',
      'FlashForge',
      'OrcaSlicer',
    ]).default('3Dprinting').describe('Subreddit to check'),
    time_range: z.enum(['day', 'week', 'month']).default('week').describe('Time range for top posts'),
    limit: z.number().default(10).describe('Number of posts to return'),
  },
  redditTools.trending,
);

server.tool(
  'reddit_search',
  'Search across 3D printing subreddits for a specific topic, technique, or filament.',
  {
    query: z.string().describe('Search query'),
    limit: z.number().default(10).describe('Number of results'),
  },
  redditTools.search,
);

server.tool(
  'reddit_digest',
  'Generate a weekly digest of the most interesting 3D printing content — top prints, tricks, and discussions.',
  { time_range: z.enum(['day', 'week']).default('week').describe('Time range for digest') },
  redditTools.digest,
);

// ── Start ─────────────────────────────────────────

async function main() {
  const transport = new StdioServerTransport();
  await server.connect(transport);
}

main().catch((err) => {
  console.error('Kai MCP server error:', err);
  process.exit(1);
});

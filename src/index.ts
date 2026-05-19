/**
 * Kai the Sage — ForgeRealm digest pipeline.
 *
 * Designed to run daily via Task Scheduler. Each run decides whether to
 * fire based on: weekly budget (3 max), scheduled days (Mon/Wed/Fri by
 * default), and hot-topic detection (any day, breakout story).
 */
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname } from 'node:path';
import { config } from './config.js';
import { logger } from './utils/logger.js';
import {
  scrapePrinterNews,
  postsToText,
  detectHotTopic,
  type RedditPost,
} from './services/reddit.js';
import { summariseDigest } from './services/gemini.js';
import { postDigest } from './services/discord.js';

interface RunState {
  lastRunIso: string | null;
  seenPermalinks: string[];
  weekRuns: { isoWeek: string; count: number };
}

const MAX_SEEN = 500;

function getIsoWeek(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const dayNum = d.getUTCDay() || 7;
  d.setUTCDate(d.getUTCDate() + 4 - dayNum);
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1));
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7);
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

async function loadState(): Promise<RunState> {
  const now = new Date();
  const fresh: RunState = {
    lastRunIso: null,
    seenPermalinks: [],
    weekRuns: { isoWeek: getIsoWeek(now), count: 0 },
  };

  try {
    const raw = await readFile(config.STATE_FILE, 'utf-8');
    const parsed = JSON.parse(raw);
    return {
      lastRunIso: parsed.lastRunIso ?? null,
      seenPermalinks: parsed.seenPermalinks ?? [],
      weekRuns: parsed.weekRuns ?? fresh.weekRuns,
    };
  } catch {
    return fresh;
  }
}

async function saveState(state: RunState): Promise<void> {
  await mkdir(dirname(config.STATE_FILE), { recursive: true });
  await writeFile(config.STATE_FILE, JSON.stringify(state, null, 2));
}

function dedupe(posts: RedditPost[], seen: Set<string>): RedditPost[] {
  return posts.filter((p) => !seen.has(p.permalink));
}

function isSameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

function formatDate(d: Date): string {
  return d.toLocaleDateString('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'short',
  });
}

async function run() {
  const now = new Date();
  logger.info({ force: config.FORCE }, 'Starting digest run');

  const state = await loadState();
  const currentWeek = getIsoWeek(now);

  if (state.weekRuns.isoWeek !== currentWeek) {
    logger.info(
      { previous: state.weekRuns, current: currentWeek },
      'New ISO week, resetting run counter',
    );
    state.weekRuns = { isoWeek: currentWeek, count: 0 };
  }

  if (!config.FORCE && state.weekRuns.count >= config.MAX_RUNS_PER_WEEK) {
    logger.info(
      { count: state.weekRuns.count, max: config.MAX_RUNS_PER_WEEK },
      'Weekly run budget exhausted — skipping',
    );
    return;
  }

  if (!config.FORCE && state.lastRunIso) {
    const last = new Date(state.lastRunIso);
    if (isSameDay(last, now)) {
      logger.info({ lastRunIso: state.lastRunIso }, 'Already ran today — skipping');
      return;
    }
  }

  logger.info('Scraping printer news sources');
  const allPosts = await scrapePrinterNews('week');
  const seen = new Set(state.seenPermalinks);
  const fresh = dedupe(allPosts, seen);
  logger.info(
    { total: allPosts.length, fresh: fresh.length, skipped: allPosts.length - fresh.length },
    'Scrape complete',
  );

  if (fresh.length < 5 && !config.FORCE) {
    logger.warn('Fewer than 5 fresh posts — skipping run, will retry next cycle');
    return;
  }

  const hotTopic = detectHotTopic(fresh);
  const scheduled = config.DIGEST_DAYS.has(now.getDay());

  if (!config.FORCE && !scheduled && !hotTopic) {
    logger.info(
      { day: now.getDay(), scheduledDays: [...config.DIGEST_DAYS] },
      'Not a scheduled day and no hot topic — skipping',
    );
    return;
  }

  if (hotTopic) {
    logger.info(
      { title: hotTopic.title, score: hotTopic.score, sub: hotTopic.subreddit },
      'Hot topic detected',
    );
  }

  const rawScrape = postsToText(fresh);
  logger.info({ chars: rawScrape.length, mode: hotTopic ? 'hot-topic' : 'scheduled' }, 'Built scrape for Gemini');

  const digest = await summariseDigest(rawScrape, hotTopic ?? undefined);
  logger.info({ chars: digest.length }, 'Digest generated');

  const header = hotTopic
    ? `**🚨 Kai's hot-topic alert — ${formatDate(now)}**\n\n`
    : `**Kai's digest — ${formatDate(now)}**\n\n`;

  logger.info('Posting to Discord');
  await postDigest(header + digest);

  state.weekRuns.count += 1;
  state.lastRunIso = now.toISOString();
  state.seenPermalinks = [...seen, ...fresh.map((p) => p.permalink)].slice(-MAX_SEEN);
  await saveState(state);

  logger.info(
    { weekRuns: state.weekRuns, mode: hotTopic ? 'hot-topic' : 'scheduled' },
    'Digest run complete',
  );
}

run().catch((err) => {
  logger.error({ err: err.message, stack: err.stack }, 'Digest run failed');
  process.exit(1);
});

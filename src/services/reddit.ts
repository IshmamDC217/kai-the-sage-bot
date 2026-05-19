/**
 * Reddit scraper for the twice-weekly digest.
 *
 * Pulls posts (with bodies) and top comments from curated subs + keyword
 * searches, returns raw structured data for Gemini to synthesise.
 */
import { config } from '../config.js';
import { logger } from '../utils/logger.js';

export interface RedditPost {
  id: string;
  title: string;
  subreddit: string;
  author: string;
  score: number;
  comments: number;
  permalink: string;
  url: string;
  flair?: string;
  created: string;
  selftext: string;
  topComments: string[];
}

const PRINTER_SUBS = [
  '3Dprinting',
  'BambuLab',
  'prusa3d',
  'AnycubicMakers',
  'FlashForge',
  'ender3',
  'Snapmaker',
  'OrcaSlicer',
  'FixMyPrint',
];

const KEYWORD_SEARCHES = [
  'new 3d printer 2026',
  'creator 5',
  'snapmaker u1',
  'bambu a1',
  'prusa core one',
  'anycubic kobra',
  'orca slicer update',
];

const POSTS_PER_SUB = 8;
const POSTS_PER_SEARCH = 5;
const COMMENTS_PER_POST = 3;
const SELFTEXT_LIMIT = 1500;
const COMMENT_LIMIT = 400;

async function fetchJson(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { 'User-Agent': config.REDDIT_USER_AGENT },
  });
  if (!res.ok) throw new Error(`Reddit ${res.status} on ${url}`);
  return res.json();
}

function mapListing(child: any): RedditPost {
  const d = child.data;
  return {
    id: d.id,
    title: d.title,
    subreddit: d.subreddit,
    author: d.author,
    score: d.score,
    comments: d.num_comments,
    permalink: `https://reddit.com${d.permalink}`,
    url: d.url,
    flair: d.link_flair_text ?? undefined,
    created: new Date(d.created_utc * 1000).toISOString(),
    selftext: (d.selftext ?? '').slice(0, SELFTEXT_LIMIT),
    topComments: [],
  };
}

async function fetchTopComments(subreddit: string, id: string): Promise<string[]> {
  try {
    const data = await fetchJson(
      `https://www.reddit.com/r/${subreddit}/comments/${id}.json?limit=${COMMENTS_PER_POST}&sort=top`,
    );
    const comments = data[1]?.data?.children ?? [];
    return comments
      .filter((c: any) => c.kind === 't1' && c.data?.body)
      .slice(0, COMMENTS_PER_POST)
      .map((c: any) => (c.data.body as string).slice(0, COMMENT_LIMIT));
  } catch {
    return [];
  }
}

async function fetchSub(subreddit: string, timeRange: string): Promise<RedditPost[]> {
  try {
    const data = await fetchJson(
      `https://www.reddit.com/r/${subreddit}/top.json?t=${timeRange}&limit=${POSTS_PER_SUB}`,
    );
    return (data.data.children ?? []).map(mapListing);
  } catch (err: any) {
    logger.warn({ subreddit, err: err.message }, 'Failed to fetch sub');
    return [];
  }
}

async function fetchSearch(keyword: string, timeRange: string): Promise<RedditPost[]> {
  try {
    const data = await fetchJson(
      `https://www.reddit.com/search.json?q=${encodeURIComponent(keyword)}&sort=top&t=${timeRange}&limit=${POSTS_PER_SEARCH}`,
    );
    return (data.data.children ?? []).map(mapListing);
  } catch (err: any) {
    logger.warn({ keyword, err: err.message }, 'Failed to fetch search');
    return [];
  }
}

export async function scrapePrinterNews(
  timeRange: 'day' | 'week' = 'week',
): Promise<RedditPost[]> {
  const subResults = await Promise.all(PRINTER_SUBS.map((s) => fetchSub(s, timeRange)));
  const searchResults = await Promise.all(
    KEYWORD_SEARCHES.map((k) => fetchSearch(k, timeRange)),
  );

  const all = [...subResults.flat(), ...searchResults.flat()];

  const byId = new Map<string, RedditPost>();
  for (const p of all) {
    if (!byId.has(p.id)) byId.set(p.id, p);
  }
  const deduped = [...byId.values()].sort((a, b) => b.score - a.score);

  const enriched = await Promise.all(
    deduped.slice(0, 30).map(async (p) => {
      if (p.comments >= 8) {
        p.topComments = await fetchTopComments(p.subreddit, p.id);
      }
      return p;
    }),
  );

  return enriched;
}

const HOT_TOPIC_FLOOR = 500;

export function detectHotTopic(posts: RedditPost[]): RedditPost | null {
  const keywords = config.HOT_TOPIC_KEYWORDS;

  for (const p of posts) {
    if (p.score >= config.HOT_TOPIC_SCORE) return p;
  }

  for (const p of posts) {
    if (p.score < HOT_TOPIC_FLOOR) continue;
    const title = p.title.toLowerCase();
    if (keywords.some((kw) => title.includes(kw))) return p;
  }

  return null;
}

export function postsToText(posts: RedditPost[]): string {
  return posts
    .map((p, i) => {
      const lines = [
        `[${i + 1}] r/${p.subreddit} — ${p.title}`,
        `score: ${p.score} | comments: ${p.comments} | ${p.permalink}`,
      ];
      if (p.flair) lines.push(`flair: ${p.flair}`);
      if (p.selftext.trim()) lines.push(`body: ${p.selftext.trim()}`);
      if (p.topComments.length) {
        lines.push('top comments:');
        for (const c of p.topComments) lines.push(`  - ${c.trim().replace(/\n+/g, ' ')}`);
      }
      return lines.join('\n');
    })
    .join('\n\n');
}

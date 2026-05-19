import 'dotenv/config';

function required(key: string): string {
  const val = process.env[key];
  if (!val) throw new Error(`Missing required env var: ${key}`);
  return val;
}

function optional(key: string, fallback: string): string {
  return process.env[key] || fallback;
}

const DAY_NAMES: Record<string, number> = {
  sun: 0, mon: 1, tue: 2, wed: 3, thu: 4, fri: 5, sat: 6,
};

function parseDays(value: string): Set<number> {
  return new Set(
    value
      .split(',')
      .map((d) => d.trim().toLowerCase().slice(0, 3))
      .map((d) => DAY_NAMES[d])
      .filter((n): n is number => typeof n === 'number'),
  );
}

export const config = {
  GEMINI_API_KEY: required('GEMINI_API_KEY'),
  GEMINI_MODEL: optional('GEMINI_MODEL', 'gemini-2.5-flash'),

  DISCORD_WEBHOOK_URL: required('DISCORD_WEBHOOK_URL'),

  TANDEM_API: optional('TANDEM_API', 'http://127.0.0.1:8765'),
  USE_TANDEM: optional('USE_TANDEM', 'false') === 'true',

  REDDIT_USER_AGENT: optional('REDDIT_USER_AGENT', 'kai-forgerealm/2.0'),

  STATE_FILE: optional('STATE_FILE', 'state/last-run.json'),

  DIGEST_DAYS: parseDays(optional('DIGEST_DAYS', 'mon,wed,fri')),
  MAX_RUNS_PER_WEEK: parseInt(optional('MAX_RUNS_PER_WEEK', '3')),
  HOT_TOPIC_SCORE: parseInt(optional('HOT_TOPIC_SCORE', '2000')),
  HOT_TOPIC_KEYWORDS: optional(
    'HOT_TOPIC_KEYWORDS',
    'recall,fire,ddos,lawsuit,banned,hacked,exploit,launch,releases,announce,ships,shipping,shutting down,leaked',
  )
    .split(',')
    .map((k) => k.trim().toLowerCase())
    .filter(Boolean),

  FORCE: process.env.FORCE === '1' || process.env.FORCE === 'true',
} as const;

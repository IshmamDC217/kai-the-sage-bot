/**
 * Kai the Sage — Reddit Tools
 *
 * 3D printing news, trends, and community highlights.
 * Uses Reddit's public JSON API (no OAuth needed for read-only).
 * For higher rate limits, configure Reddit API credentials.
 */

const SUBREDDITS = ['3Dprinting', 'functionalprint', 'PrintedMinis', 'FixMyPrint', 'FlashForge', 'OrcaSlicer'];

const USER_AGENT = process.env.REDDIT_USER_AGENT ?? 'kai-forgerealm/1.0';

interface RedditPost {
  title: string;
  author: string;
  subreddit: string;
  score: number;
  comments: number;
  url: string;
  permalink: string;
  flair?: string;
  created: string;
}

async function fetchReddit(url: string): Promise<any> {
  const res = await fetch(url, {
    headers: { 'User-Agent': USER_AGENT },
  });

  if (!res.ok) {
    throw new Error(`Reddit API error: ${res.status} ${res.statusText}`);
  }

  return res.json();
}

function mapPost(post: any): RedditPost {
  const d = post.data;
  return {
    title: d.title,
    author: d.author,
    subreddit: d.subreddit,
    score: d.score,
    comments: d.num_comments,
    url: d.url,
    permalink: `https://reddit.com${d.permalink}`,
    flair: d.link_flair_text ?? undefined,
    created: new Date(d.created_utc * 1000).toISOString(),
  };
}

export const redditTools = {
  async trending({
    subreddit,
    time_range,
    limit,
  }: {
    subreddit: string;
    time_range: string;
    limit: number;
  }) {
    try {
      const data = await fetchReddit(
        `https://www.reddit.com/r/${subreddit}/top.json?t=${time_range}&limit=${limit}`,
      );

      const posts = data.data.children.map(mapPost);

      const text = posts
        .map((p: RedditPost, i: number) => `${i + 1}. **${p.title}** (${p.score}↑, ${p.comments} comments)\n   r/${p.subreddit} by u/${p.author}\n   ${p.permalink}`)
        .join('\n\n');

      return { content: [{ type: 'text' as const, text: text || 'No trending posts found.' }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Reddit trending error: ${err.message}` }], isError: true };
    }
  },

  async search({ query, limit }: { query: string; limit: number }) {
    try {
      const subredditFilter = SUBREDDITS.map((s) => `subreddit:${s}`).join(' OR ');
      const fullQuery = `(${query}) (${subredditFilter})`;

      const data = await fetchReddit(
        `https://www.reddit.com/search.json?q=${encodeURIComponent(fullQuery)}&sort=relevance&limit=${limit}`,
      );

      const posts = data.data.children.map(mapPost);

      const text = posts
        .map((p: RedditPost, i: number) => `${i + 1}. **${p.title}** (${p.score}↑)\n   r/${p.subreddit} — ${p.permalink}`)
        .join('\n\n');

      return { content: [{ type: 'text' as const, text: text || `No results for: ${query}` }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Reddit search error: ${err.message}` }], isError: true };
    }
  },

  async digest({ time_range }: { time_range: string }) {
    try {
      const sections: string[] = [];

      for (const sub of SUBREDDITS.slice(0, 4)) {
        const data = await fetchReddit(
          `https://www.reddit.com/r/${sub}/top.json?t=${time_range}&limit=5`,
        );

        const posts = data.data.children.map(mapPost);
        if (posts.length === 0) continue;

        const postList = posts
          .map((p: RedditPost) => `- **${p.title}** (${p.score}↑, ${p.comments} comments) — ${p.permalink}`)
          .join('\n');

        sections.push(`## r/${sub}\n${postList}`);
      }

      const digest = sections.length > 0
        ? `# 3D Printing Digest (${time_range})\n\n${sections.join('\n\n')}`
        : 'No posts found for this time range.';

      return { content: [{ type: 'text' as const, text: digest }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Reddit digest error: ${err.message}` }], isError: true };
    }
  },
};

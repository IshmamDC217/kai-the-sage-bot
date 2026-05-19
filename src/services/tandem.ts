/**
 * Tandem Browser API client.
 *
 * Used to fetch JS-heavy pages (blog posts, Etsy trend pages, anything
 * the public Reddit JSON can't reach) for the digest.
 */
import { readFile } from 'node:fs/promises';
import { join } from 'node:path';
import { config } from '../config.js';

async function getToken(): Promise<string> {
  const homedir = process.env.HOME || process.env.USERPROFILE || '';
  const tokenPath = join(homedir, '.tandem', 'api-token');
  return (await readFile(tokenPath, 'utf-8')).trim();
}

async function tandemFetch(path: string, options: RequestInit = {}): Promise<any> {
  const token = await getToken();
  const res = await fetch(`${config.TANDEM_API}${path}`, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      'Content-Type': 'application/json',
      ...(options.headers ?? {}),
    },
  });

  if (!res.ok) {
    throw new Error(`Tandem API ${res.status}: ${res.statusText}`);
  }

  const text = await res.text();
  try {
    return JSON.parse(text);
  } catch {
    return text;
  }
}

export async function browseUrl(url: string, maxChars = 8000): Promise<string> {
  const tabData = await tandemFetch('/tabs/open', {
    method: 'POST',
    body: JSON.stringify({ url, focus: false, source: 'kai-digest' }),
  });
  const tabId = tabData.tab?.id;

  await new Promise((resolve) => setTimeout(resolve, 3000));

  const content = await tandemFetch('/page-content');
  const text =
    typeof content === 'string' ? content : (content.content ?? content.text ?? '');

  if (tabId) {
    try {
      await tandemFetch('/tabs/close', {
        method: 'POST',
        body: JSON.stringify({ tabId }),
      });
    } catch {}
  }

  return text.slice(0, maxChars);
}

/**
 * Discord webhook poster.
 *
 * Posts the digest to a channel via webhook — no bot client, no gateway,
 * no slash commands. Fire and forget.
 */
import { config } from '../config.js';

const DISCORD_LIMIT = 2000;

function chunk(text: string, size = DISCORD_LIMIT - 10): string[] {
  if (text.length <= size) return [text];

  const chunks: string[] = [];
  let remaining = text;

  while (remaining.length > size) {
    let cut = remaining.lastIndexOf('\n', size);
    if (cut < size / 2) cut = size;
    chunks.push(remaining.slice(0, cut));
    remaining = remaining.slice(cut).trimStart();
  }
  if (remaining) chunks.push(remaining);
  return chunks;
}

async function post(content: string): Promise<void> {
  const res = await fetch(config.DISCORD_WEBHOOK_URL, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      content,
      username: 'Kai - The Sage',
      allowed_mentions: { parse: [] },
      flags: 4,
    }),
  });
  if (!res.ok) {
    throw new Error(`Discord webhook ${res.status}: ${await res.text()}`);
  }
}

export async function postDigest(content: string): Promise<void> {
  for (const part of chunk(content)) {
    await post(part);
  }
}

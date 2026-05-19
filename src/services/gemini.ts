/**
 * Gemini 2.5 Flash digest summariser.
 *
 * Takes the aggregated scrape (Reddit posts + optional article bodies) and
 * produces Kai's twice-weekly trends + tactics digest in his voice.
 */
import { GoogleGenAI } from '@google/genai';
import { config } from '../config.js';
import type { RedditPost } from './reddit.js';

const ai = new GoogleGenAI({ apiKey: config.GEMINI_API_KEY });

const SYSTEM = `you are kai the sage, ForgeRealm's operations bot. ForgeRealm is a small UK-based 3D printing business. they care about what's happening in the printer world: new hardware releases, firmware drama, slicer updates, mods worth knowing about, and which machines are gaining or losing community heat.

voice: calm, dry wit, lowercase casual. concise. no waffle, no emoji spam (one max if any). speaks like a knowledgeable insider, not a marketing deck.

your job: distil the week's noise from the major 3d printing subs (r/3Dprinting, r/BambuLab, r/prusa3d, r/AnycubicMakers, r/FlashForge, r/Snapmaker, r/OrcaSlicer and others) into the printer news the team should know about.`;

const PROMPT_TEMPLATE = `here is the raw scrape from the last few days. produce a tight printer-news digest in exactly this shape, no more, no less:

**🔥 top story**
the single biggest printer news item this week. this is a new release everyone's hyped about (e.g. creator 5, snapmaker u1, bambu refresh), a major firmware/slicer drop, a brand controversy, or a hardware mod going viral. one line: what it is + why it matters, with the permalink as a markdown hyperlink on a key phrase. skip "look at my print" showcases and isolated tech-support threads.

**📰 news**
exactly 4 bullets covering printer hardware and software news from this scrape. each bullet is one specific story: a printer release/update, a firmware change, a slicer feature, a notable mod, a comparison thread the community is rallying around, a recall or QC issue. include the model name or version number where present, and link to the source thread as a markdown hyperlink on the key phrase.

format example for a bullet:
- [snapmaker u1 ships with idex](https://reddit.com/r/Snapmaker/...): first sub-£800 idex machine, early reviewers calling it a bambu killer

hard constraints:
- total output under 1000 characters, fits one discord message
- no preamble, no closing line, no extra sections, only the two headings above
- printer news only, no business tactics, no etsy pricing, no marketing plays
- if a bullet doesn't name a printer, slicer, firmware, or specific mod, it doesn't belong here
- lowercase casual, kai voice (dry, calm, insider, no marketing-speak)
- one emoji per heading max, none in bullets
- every link must be a markdown hyperlink [text](url), never a bare url
- never use em dashes in the output. use commas, colons, or periods instead

raw scrape follows:

---

`;

function hotTopicPrefix(p: RedditPost): string {
  return `🚨 HOT-TOPIC ALERT MODE. the post below is the breakout story of the week and MUST be the 🔥 top story. expand on it (one or two sentences, not just a glance) and explain why this matters to a small print business. use the rest of the scrape for the 4 📰 news bullets.

hot-topic post:
title: ${p.title}
sub: r/${p.subreddit}
score: ${p.score}
permalink: ${p.permalink}
body: ${p.selftext.slice(0, 800)}

---

`;
}

export async function summariseDigest(
  rawScrape: string,
  hotTopic?: RedditPost,
): Promise<string> {
  const fullPrompt =
    (hotTopic ? hotTopicPrefix(hotTopic) : '') + PROMPT_TEMPLATE + rawScrape;

  const response = await ai.models.generateContent({
    model: config.GEMINI_MODEL,
    contents: [
      {
        role: 'user',
        parts: [{ text: fullPrompt }],
      },
    ],
    config: {
      systemInstruction: SYSTEM,
      temperature: 0.6,
      maxOutputTokens: 1024,
      thinkingConfig: { thinkingBudget: 0 },
    },
  });

  const text = response.text;
  if (!text) throw new Error('Gemini returned empty response');
  return text.trim();
}

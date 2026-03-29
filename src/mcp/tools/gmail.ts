/**
 * Kai the Sage — Gmail Tools
 *
 * Full Gmail integration: search, read, draft, label, and inbox summaries.
 * Uses OAuth2 for authentication.
 */
import { google } from 'googleapis';

const oauth2Client = new google.auth.OAuth2(
  process.env.GMAIL_CLIENT_ID,
  process.env.GMAIL_CLIENT_SECRET,
);
oauth2Client.setCredentials({ refresh_token: process.env.GMAIL_REFRESH_TOKEN });

const gmail = google.gmail({ version: 'v1', auth: oauth2Client });

export const gmailTools = {
  async search({ query, max_results }: { query: string; max_results: number }) {
    try {
      const res = await gmail.users.messages.list({
        userId: 'me',
        q: query,
        maxResults: max_results,
      });

      if (!res.data.messages?.length) {
        return { content: [{ type: 'text' as const, text: `No emails found for: ${query}` }] };
      }

      const emails = await Promise.all(
        res.data.messages.map(async (msg) => {
          const full = await gmail.users.messages.get({
            userId: 'me',
            id: msg.id!,
            format: 'metadata',
            metadataHeaders: ['From', 'Subject', 'Date'],
          });
          const headers = full.data.payload?.headers ?? [];
          return {
            id: msg.id,
            from: headers.find((h) => h.name === 'From')?.value ?? 'Unknown',
            subject: headers.find((h) => h.name === 'Subject')?.value ?? '(no subject)',
            date: headers.find((h) => h.name === 'Date')?.value ?? '',
            snippet: full.data.snippet ?? '',
          };
        }),
      );

      return { content: [{ type: 'text' as const, text: JSON.stringify(emails, null, 2) }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Gmail search error: ${err.message}` }], isError: true };
    }
  },

  async read({ message_id }: { message_id: string }) {
    try {
      const res = await gmail.users.messages.get({
        userId: 'me',
        id: message_id,
        format: 'full',
      });

      const headers = res.data.payload?.headers ?? [];
      const parts = res.data.payload?.parts ?? [res.data.payload];
      let body = '';

      for (const part of parts) {
        if (part?.mimeType === 'text/plain' && part.body?.data) {
          body += Buffer.from(part.body.data, 'base64').toString('utf-8');
        }
      }

      const email = {
        id: message_id,
        from: headers.find((h) => h.name === 'From')?.value,
        to: headers.find((h) => h.name === 'To')?.value,
        subject: headers.find((h) => h.name === 'Subject')?.value,
        date: headers.find((h) => h.name === 'Date')?.value,
        body: body || res.data.snippet || '(no text content)',
      };

      return { content: [{ type: 'text' as const, text: JSON.stringify(email, null, 2) }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Gmail read error: ${err.message}` }], isError: true };
    }
  },

  async draft({ to, subject, body }: { to: string; subject: string; body: string }) {
    try {
      const raw = Buffer.from(
        `To: ${to}\r\nSubject: ${subject}\r\nContent-Type: text/plain; charset=utf-8\r\n\r\n${body}`,
      ).toString('base64url');

      const res = await gmail.users.drafts.create({
        userId: 'me',
        requestBody: { message: { raw } },
      });

      return {
        content: [{ type: 'text' as const, text: `Draft created (ID: ${res.data.id})` }],
      };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Gmail draft error: ${err.message}` }], isError: true };
    }
  },

  async label({ message_id, label }: { message_id: string; label: string }) {
    try {
      // Find or create the label
      const labels = await gmail.users.labels.list({ userId: 'me' });
      let labelId = labels.data.labels?.find((l) => l.name === label)?.id;

      if (!labelId) {
        const created = await gmail.users.labels.create({
          userId: 'me',
          requestBody: { name: label, labelListVisibility: 'labelShow', messageListVisibility: 'show' },
        });
        labelId = created.data.id!;
      }

      await gmail.users.messages.modify({
        userId: 'me',
        id: message_id,
        requestBody: { addLabelIds: [labelId] },
      });

      return { content: [{ type: 'text' as const, text: `Label "${label}" applied to message ${message_id}` }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Gmail label error: ${err.message}` }], isError: true };
    }
  },

  async summariseInbox({ hours_back }: { hours_back: number }) {
    try {
      const after = Math.floor((Date.now() - hours_back * 3600000) / 1000);
      const res = await gmail.users.messages.list({
        userId: 'me',
        q: `is:unread after:${after}`,
        maxResults: 50,
      });

      if (!res.data.messages?.length) {
        return { content: [{ type: 'text' as const, text: `No unread emails in the last ${hours_back} hours.` }] };
      }

      const emails = await Promise.all(
        res.data.messages.map(async (msg) => {
          const full = await gmail.users.messages.get({
            userId: 'me',
            id: msg.id!,
            format: 'metadata',
            metadataHeaders: ['From', 'Subject', 'Date'],
          });
          const headers = full.data.payload?.headers ?? [];
          return {
            from: headers.find((h) => h.name === 'From')?.value ?? 'Unknown',
            subject: headers.find((h) => h.name === 'Subject')?.value ?? '(no subject)',
            date: headers.find((h) => h.name === 'Date')?.value ?? '',
            snippet: full.data.snippet ?? '',
          };
        }),
      );

      // Group by sender domain
      const grouped: Record<string, typeof emails> = {};
      for (const email of emails) {
        const domain = email.from.match(/@([\w.-]+)/)?.[1] ?? 'other';
        (grouped[domain] ??= []).push(email);
      }

      const summary = Object.entries(grouped)
        .map(([domain, msgs]) => `## ${domain} (${msgs.length})\n${msgs.map((m) => `- ${m.subject}`).join('\n')}`)
        .join('\n\n');

      return { content: [{ type: 'text' as const, text: summary }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Gmail summary error: ${err.message}` }], isError: true };
    }
  },
};

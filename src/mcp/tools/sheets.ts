/**
 * Kai the Sage — Google Sheets Tools
 *
 * Create reports, append data, and read from Google Sheets.
 * Uses a service account for authentication.
 */
import { google } from 'googleapis';

function getAuth() {
  return new google.auth.GoogleAuth({
    credentials: {
      client_email: process.env.GOOGLE_SERVICE_ACCOUNT_EMAIL,
      private_key: process.env.GOOGLE_PRIVATE_KEY?.replace(/\\n/g, '\n'),
    },
    scopes: ['https://www.googleapis.com/auth/spreadsheets', 'https://www.googleapis.com/auth/drive'],
  });
}

const sheets = google.sheets({ version: 'v4', auth: getAuth() });
const drive = google.drive({ version: 'v3', auth: getAuth() });

export const sheetsTools = {
  async createReport({
    title,
    headers,
    rows,
    currency_columns,
    include_total,
  }: {
    title: string;
    headers: string[];
    rows: (string | number)[][];
    currency_columns: number[];
    include_total: boolean;
  }) {
    try {
      // Create spreadsheet
      const spreadsheet = await sheets.spreadsheets.create({
        requestBody: {
          properties: { title },
          sheets: [{ properties: { title: 'Report' } }],
        },
      });

      const spreadsheetId = spreadsheet.data.spreadsheetId!;
      const allRows: (string | number)[][] = [headers, ...rows];

      // Add totals row if requested
      if (include_total && rows.length > 0) {
        const totalRow: (string | number)[] = headers.map((_, colIdx) => {
          if (colIdx === 0) return 'TOTAL';
          const isNumeric = rows.every((r) => typeof r[colIdx] === 'number');
          if (isNumeric) {
            return rows.reduce((sum, r) => sum + (Number(r[colIdx]) || 0), 0);
          }
          return '';
        });
        allRows.push(totalRow);
      }

      // Write data
      await sheets.spreadsheets.values.update({
        spreadsheetId,
        range: 'Report!A1',
        valueInputOption: 'RAW',
        requestBody: { values: allRows },
      });

      // Format: bold headers, currency columns, auto-resize
      const requests: any[] = [
        {
          repeatCell: {
            range: { sheetId: 0, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: { textFormat: { bold: true }, backgroundColor: { red: 0.9, green: 0.9, blue: 0.9 } } },
            fields: 'userEnteredFormat(textFormat,backgroundColor)',
          },
        },
        {
          autoResizeDimensions: {
            dimensions: { sheetId: 0, dimension: 'COLUMNS', startIndex: 0, endIndex: headers.length },
          },
        },
      ];

      for (const col of currency_columns) {
        requests.push({
          repeatCell: {
            range: { sheetId: 0, startRowIndex: 1, startColumnIndex: col, endColumnIndex: col + 1 },
            cell: { userEnteredFormat: { numberFormat: { type: 'CURRENCY', pattern: '£#,##0.00' } } },
            fields: 'userEnteredFormat.numberFormat',
          },
        });
      }

      await sheets.spreadsheets.batchUpdate({ spreadsheetId, requestBody: { requests } });

      // Make it accessible
      await drive.permissions.create({
        fileId: spreadsheetId,
        requestBody: { role: 'writer', type: 'anyone' },
      });

      const url = `https://docs.google.com/spreadsheets/d/${spreadsheetId}`;
      return { content: [{ type: 'text' as const, text: `Sheet created: ${url}` }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Sheets create error: ${err.message}` }], isError: true };
    }
  },

  async appendRow({
    spreadsheet_id,
    sheet_name,
    values,
  }: {
    spreadsheet_id: string;
    sheet_name: string;
    values: (string | number)[];
  }) {
    try {
      await sheets.spreadsheets.values.append({
        spreadsheetId: spreadsheet_id,
        range: `${sheet_name}!A:A`,
        valueInputOption: 'USER_ENTERED',
        requestBody: { values: [values] },
      });

      return { content: [{ type: 'text' as const, text: `Row appended to ${sheet_name}` }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Sheets append error: ${err.message}` }], isError: true };
    }
  },

  async read({ spreadsheet_id, range }: { spreadsheet_id: string; range: string }) {
    try {
      const res = await sheets.spreadsheets.values.get({
        spreadsheetId: spreadsheet_id,
        range,
      });

      const rows = res.data.values ?? [];
      return { content: [{ type: 'text' as const, text: JSON.stringify(rows, null, 2) }] };
    } catch (err: any) {
      return { content: [{ type: 'text' as const, text: `Sheets read error: ${err.message}` }], isError: true };
    }
  },
};

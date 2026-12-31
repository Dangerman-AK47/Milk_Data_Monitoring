import { HttpError } from '../../middleware/errorHandler.js';

function parseCsvRows(text: string): string[][] {
  const cleaned = text.replace(/^\uFEFF/, '');
  const rows: string[][] = [];
  let row: string[] = [];
  let cell = '';
  let inQuotes = false;

  for (let i = 0; i < cleaned.length; i++) {
    const ch = cleaned[i];
    const next = cleaned[i + 1];

    if (inQuotes) {
      if (ch === '"' && next === '"') {
        cell += '"';
        i += 1;
      } else if (ch === '"') {
        inQuotes = false;
      } else {
        cell += ch;
      }
      continue;
    }

    if (ch === '"') {
      inQuotes = true;
    } else if (ch === ',') {
      row.push(cell.trim());
      cell = '';
    } else if (ch === '\r' && next === '\n') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
      i += 1;
    } else if (ch === '\n' || ch === '\r') {
      row.push(cell.trim());
      if (row.some((c) => c !== '')) rows.push(row);
      row = [];
      cell = '';
    } else {
      cell += ch;
    }
  }

  row.push(cell.trim());
  if (row.some((c) => c !== '')) {
    rows.push(row);
  }

  return rows;
}

function normalizeHeader(header: string): string {
  return header.toLowerCase().replace(/[^a-z0-9]/g, '');
}

function normalizeObjectKeys(obj: Record<string, unknown>): Record<string, unknown> {
  const byNorm = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    byNorm.set(normalizeHeader(k), v);
  }

  const pick = (...keys: string[]): unknown => {
    for (const k of keys) {
      if (byNorm.has(k)) return byNorm.get(k);
    }
    return undefined;
  };

  return {
    stationId: pick('stationid', 'station', 'vlcc'),
    farmerCode: pick('farmercode', 'code', 'idno'),
    farmerName: pick('farmername', 'name'),
    mobileNumber: pick('mobilenumber', 'mobile', 'phone', 'phoneno', 'mobileno') ?? '',
    enable: pick('enable', 'enabled', 'status', 'active') ?? 'Yes',
  };
}

export function parseUploadedFarmerFile(
  buffer: Buffer,
  originalName = '',
  mimeType = ''
): Record<string, unknown>[] {
  const rawText = buffer.toString('utf8').replace(/^\uFEFF/, '').trim();
  if (!rawText) {
    throw new HttpError(400, 'Uploaded file is empty');
  }

  const lowerName = originalName.toLowerCase();
  const isJson =
    lowerName.endsWith('.json') ||
    mimeType.toLowerCase().includes('json') ||
    rawText.startsWith('[') ||
    rawText.startsWith('{');

  if (isJson) {
    let parsed: unknown;
    try {
      parsed = JSON.parse(rawText);
    } catch {
      throw new HttpError(400, 'Uploaded JSON file contains invalid JSON');
    }

    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { farmers?: unknown }).farmers)
        ? (parsed as { farmers: unknown[] }).farmers
        : null;

    if (!rawList) {
      throw new HttpError(400, 'JSON file must contain an array of farmer objects or { "farmers": [...] }');
    }

    return rawList.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new HttpError(400, 'Each item in JSON file must be an object');
      }
      return normalizeObjectKeys(item as Record<string, unknown>);
    });
  }

  const rows = parseCsvRows(rawText);
  if (rows.length < 2) {
    throw new HttpError(400, 'CSV file must include a header row and at least one data row');
  }

  const headers = rows[0].map(normalizeHeader);
  const findCol = (...candidates: string[]) => headers.findIndex((h) => candidates.includes(h));

  const stationIdx = findCol('stationid', 'station', 'vlcc');
  const codeIdx = findCol('farmercode', 'code', 'idno');
  const nameIdx = findCol('farmername', 'name');
  const mobileIdx = findCol('mobilenumber', 'mobile', 'phone', 'phoneno', 'mobileno');
  const enableIdx = findCol('enable', 'enabled', 'status', 'active');

  if (stationIdx === -1 || codeIdx === -1 || nameIdx === -1) {
    throw new HttpError(
      400,
      'CSV header must include columns for Station ID, Farmer Code, and Farmer Name'
    );
  }

  const items: Record<string, unknown>[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    items.push({
      stationId: r[stationIdx] ?? '',
      farmerCode: r[codeIdx] ?? '',
      farmerName: r[nameIdx] ?? '',
      mobileNumber: mobileIdx !== -1 ? (r[mobileIdx] ?? '') : '',
      enable: enableIdx !== -1 && r[enableIdx] !== '' ? r[enableIdx] : 'Yes',
    });
  }

  return items;
}

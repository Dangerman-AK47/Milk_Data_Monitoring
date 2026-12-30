import type { EnableStatus, FarmerInput } from '../types/farmer';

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

function normalizeEnableValue(raw: unknown): EnableStatus {
  if (raw === undefined || raw === null || raw === '') return 'Yes';
  const val = String(raw).trim().toLowerCase();
  if (val === 'no' || val === 'n' || val === 'false' || val === '0' || val === 'inactive' || val === 'disabled') {
    return 'No';
  }
  return 'Yes';
}

function mapObjectToFarmer(obj: Record<string, unknown>): FarmerInput {
  const byNorm = new Map<string, unknown>();
  for (const [k, v] of Object.entries(obj)) {
    byNorm.set(normalizeHeader(k), v);
  }

  const pick = (...keys: string[]): string => {
    for (const k of keys) {
      const val = byNorm.get(k);
      if (val !== undefined && val !== null && String(val).trim() !== '') {
        return String(val).trim();
      }
    }
    return '';
  };

  return {
    stationId: pick('stationid', 'station', 'vlcc'),
    farmerCode: pick('farmercode', 'code', 'idno'),
    farmerName: pick('farmername', 'name'),
    mobileNumber: pick('mobilenumber', 'mobile', 'phone', 'phoneno', 'mobileno'),
    enable: normalizeEnableValue(byNorm.get('enable') ?? byNorm.get('enabled') ?? byNorm.get('status') ?? byNorm.get('active')),
  };
}

export async function parseFarmerImportFile(file: File): Promise<FarmerInput[]> {
  const text = await file.text();
  const lowerName = file.name.toLowerCase();

  if (lowerName.endsWith('.json')) {
    const parsed = JSON.parse(text) as unknown;
    const rawList = Array.isArray(parsed)
      ? parsed
      : parsed && typeof parsed === 'object' && Array.isArray((parsed as { farmers?: unknown }).farmers)
        ? (parsed as { farmers: unknown[] }).farmers
        : null;

    if (!rawList) {
      throw new Error('JSON file must contain an array of farmer objects');
    }
    return rawList.map((item) => {
      if (!item || typeof item !== 'object' || Array.isArray(item)) {
        throw new Error('Each item in JSON file must be an object');
      }
      return mapObjectToFarmer(item as Record<string, unknown>);
    });
  }

  const rows = parseCsvRows(text);
  if (rows.length < 2) {
    throw new Error('CSV file must include a header row and at least one data row');
  }

  const headers = rows[0].map(normalizeHeader);
  const findCol = (...candidates: string[]) => headers.findIndex((h) => candidates.includes(h));

  const stationIdx = findCol('stationid', 'station', 'vlcc');
  const codeIdx = findCol('farmercode', 'code', 'idno');
  const nameIdx = findCol('farmername', 'name');
  const mobileIdx = findCol('mobilenumber', 'mobile', 'phone', 'phoneno', 'mobileno');
  const enableIdx = findCol('enable', 'enabled', 'status', 'active');

  if (stationIdx === -1 || codeIdx === -1 || nameIdx === -1) {
    throw new Error(
      'CSV header must include columns for Station ID, Farmer Code, and Farmer Name (e.g. Station ID,Farmer Code,Farmer Name,Mobile Number,Enable)'
    );
  }

  const results: FarmerInput[] = [];
  for (let i = 1; i < rows.length; i++) {
    const r = rows[i];
    results.push({
      stationId: (r[stationIdx] ?? '').trim(),
      farmerCode: (r[codeIdx] ?? '').trim(),
      farmerName: (r[nameIdx] ?? '').trim(),
      mobileNumber: mobileIdx !== -1 ? (r[mobileIdx] ?? '').trim() : '',
      enable: enableIdx !== -1 ? normalizeEnableValue(r[enableIdx]) : 'Yes',
    });
  }

  return results;
}

export function downloadFarmersTemplateCsv(): void {
  const content = [
    'Station ID,Farmer Code,Farmer Name,Mobile Number,Enable',
    'STATION_001,101,Ramesh Patel,9876543210,Yes',
    'STATION_001,102,Suresh Kumar,9876543211,No',
  ].join('\r\n');

  const blob = new Blob([`\uFEFF${content}\r\n`], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'farmers_template.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

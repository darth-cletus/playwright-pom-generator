// Files the library reads and writes: CSV uploads for data tables, and the ZIP download of an export.
import {idFromName} from './describe';
import type {DataTable} from './types';

/** RFC 4180 CSV: quoted fields may hold commas, quotes ("") and line breaks. A trailing line break is ignored. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [];
  let field = '';
  let quoted = false;
  const source = text.replace(/^\ufeff/, '');
  for (let index = 0; index < source.length; index += 1) {
    const char = source[index];
    if (quoted) {
      if (char === '"' && source[index + 1] === '"') {
        field += '"';
        index += 1;
      } else if (char === '"') quoted = false;
      else field += char;
    } else if (char === '"' && field === '') quoted = true;
    else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && source[index + 1] === '\n') index += 1;
      row.push(field);
      rows.push(row);
      row = [];
      field = '';
    } else field += char;
  }
  if (field !== '' || row.length) {
    row.push(field);
    rows.push(row);
  }
  return rows;
}

export type TableResult = {ok: true; table: DataTable} | {ok: false; message: string};

/** A data table from an uploaded CSV file. The first row names the columns. */
export function tableFromCsv(fileName: string, text: string, takenIds: Iterable<string>): TableResult {
  const [header, ...rows] = parseCsv(text);
  if (!header?.length || header.every((cell) => cell.trim() === '')) return {ok: false, message: 'The file has no header row naming its columns.'};
  const columns: string[] = [];
  for (const cell of header) columns.push(idFromName(cell, columns));
  const short = rows.findIndex((row) => row.length !== columns.length);
  if (short >= 0) {
    return {ok: false, message: `Row ${short + 2} has ${rows[short]?.length ?? 0} cells, but the header has ${columns.length}.`};
  }
  return {ok: true, table: {id: idFromName(fileName.replace(/\.csv$/i, ''), takenIds), columns, rows}};
}

const exportPath = /^(?:conftest\.py|environments\.json|pyproject\.toml|requirements\.txt|(?:pages|flows)\/[a-z_][a-z0-9_]*\.py|tests\/[a-z][a-z0-9_]*\/test_[a-z][a-z0-9_]*\.py|data\/[a-z][a-z0-9_]*\.csv)$/;

function crc32(bytes: Uint8Array): number {
  let crc = 0xffffffff;
  for (const byte of bytes) {
    crc ^= byte;
    for (let bit = 0; bit < 8; bit += 1) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

/** A stored (uncompressed) ZIP of exported files, in path order, with a fixed date so equal exports give equal bytes. */
export function exportZip(files: Readonly<Record<string, string>>, folder = ''): Uint8Array<ArrayBuffer> {
  const encoder = new TextEncoder();
  const parts: Uint8Array[] = [];
  const directory: Uint8Array[] = [];
  let offset = 0;
  for (const path of Object.keys(files).sort()) {
    if (!exportPath.test(path)) throw new Error(`Unexpected export path: ${path}`);
    const name = encoder.encode(folder ? `${folder}/${path}` : path);
    const bytes = encoder.encode(files[path] ?? '');
    const crc = crc32(bytes);
    const local = new DataView(new ArrayBuffer(30));
    local.setUint32(0, 0x04034b50, true);
    local.setUint16(4, 20, true);
    local.setUint16(6, 0x0800, true); // UTF-8 names
    local.setUint16(12, 33, true); // 1980-01-01
    local.setUint32(14, crc, true);
    local.setUint32(18, bytes.length, true);
    local.setUint32(22, bytes.length, true);
    local.setUint16(26, name.length, true);
    const central = new DataView(new ArrayBuffer(46));
    central.setUint32(0, 0x02014b50, true);
    central.setUint16(4, 20, true);
    central.setUint16(6, 20, true);
    central.setUint16(8, 0x0800, true);
    central.setUint16(14, 33, true);
    central.setUint32(16, crc, true);
    central.setUint32(20, bytes.length, true);
    central.setUint32(24, bytes.length, true);
    central.setUint16(28, name.length, true);
    central.setUint32(42, offset, true);
    parts.push(new Uint8Array(local.buffer), name, bytes);
    directory.push(new Uint8Array(central.buffer), name);
    offset += 30 + name.length + bytes.length;
  }
  const size = directory.reduce((total, part) => total + part.length, 0);
  const end = new DataView(new ArrayBuffer(22));
  end.setUint32(0, 0x06054b50, true);
  end.setUint16(8, directory.length / 2, true);
  end.setUint16(10, directory.length / 2, true);
  end.setUint32(12, size, true);
  end.setUint32(16, offset, true);
  const all = [...parts, ...directory, new Uint8Array(end.buffer)];
  const out = new Uint8Array(all.reduce((total, part) => total + part.length, 0));
  let at = 0;
  for (const part of all) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

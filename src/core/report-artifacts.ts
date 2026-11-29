import {openReportDatabase, reportStore, artifactStore} from './report-history';
import {exportJUnit, exportReportText, reportCounts, type RunReport} from './report';
import {reportBundleZip} from './python-package';

export const artifactFileLimit = 8 * 1024 * 1024;
export const artifactStorageLimit = 32 * 1024 * 1024;
export const artifactCountLimit = 40;
const artifactRecordLimit = 120;
const bundleByteLimit = 16 * 1024 * 1024;

const formats = {
  png: {kind: 'screenshot', magic: [0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]},
  zip: {kind: 'trace', magic: [0x50, 0x4b, 0x03, 0x04]},
  webm: {kind: 'video', magic: [0x1a, 0x45, 0xdf, 0xa3]},
  pdf: {kind: 'document', magic: [0x25, 0x50, 0x44, 0x46, 0x2d]},
  xlsx: {kind: 'document', magic: [0x50, 0x4b, 0x03, 0x04]},
} as const;

type Format = keyof typeof formats;
export interface ArtifactMetadata {
  schemaVersion: 1;
  id: string;
  runId: string;
  kind: typeof formats[Format]['kind'];
  format: Format;
  bytes: number;
  sha256: string;
  addedAt: string;
  state: 'available' | 'expired';
  protected: boolean;
}

type Operation = {kind: 'list'; runId: string} | {kind: 'save'; metadata: ArtifactMetadata; content: Blob} |
  {kind: 'get' | 'delete'; runId: string; id: string} |
  {kind: 'protect'; runId: string; id: string; protected: boolean} |
  {kind: 'expire'; runId: string; ids: string[]; cutoff: string};
interface ArtifactResult {items: ArtifactMetadata[]; bytes: number; count: number; content?: Blob}

export async function registerArtifact(runId: string, file: File) {
  const extension = file.name.split('.').at(-1)?.toLowerCase();
  if (!extension || !Object.hasOwn(formats, extension)) throw Error('Use a PNG, ZIP, WebM, PDF or XLSX file.');
  const format = extension as Format;
  if (!file.size || file.size > artifactFileLimit) throw Error('Attachments must be between 1 byte and 8 MiB.');
  const bytes = await file.arrayBuffer();
  const magic = formats[format].magic;
  const prefix = new Uint8Array(bytes, 0, Math.min(bytes.byteLength, magic.length));
  if (!magic.every((byte, index) => prefix[index] === byte)) throw Error('The attachment header does not match its file extension.');
  const sha256 = await artifactDigest(bytes);
  const metadata: ArtifactMetadata = {schemaVersion: 1, id: `${runId}:${format}:${sha256}`, runId,
    kind: formats[format].kind, format, bytes: file.size, sha256, addedAt: new Date().toISOString(),
    state: 'available', protected: false};
  return artifacts({kind: 'save', metadata, content: new Blob([bytes], {type: 'application/octet-stream'})});
}

async function artifactDigest(bytes: ArrayBuffer) {
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

export function expirationCandidates(items: ArtifactMetadata[], cutoff: string) {
  return items.filter(item => item.state === 'available' && !item.protected && item.addedAt < cutoff);
}

export async function artifacts(operation: Operation): Promise<ArtifactResult> {
  const database = await openReportDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const mutable = operation.kind !== 'list' && operation.kind !== 'get';
      const transaction = database.transaction([reportStore, artifactStore, 'artifact-content'], mutable ? 'readwrite' : 'readonly');
      const metadata = transaction.objectStore(artifactStore);
      const contents = transaction.objectStore('artifact-content');
      const runId = operation.kind === 'save' ? operation.metadata.runId : operation.runId;
      const result: ArtifactResult = {items: [], bytes: 0, count: 0};
      let failure: string | undefined;
      const abort = (message: string) => {failure = message; transaction.abort();};
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(Error(failure ?? 'Could not access local artifacts.'));
      const run = transaction.objectStore(reportStore).count(runId);
      run.onsuccess = () => {
        if (!run.result) {abort('The saved run no longer exists.'); return;}
        const inventory = metadata.getAll();
        inventory.onsuccess = () => {
          let items = inventory.result as ArtifactMetadata[];
          if (operation.kind === 'save') {
            const existing = items.find(item => item.id === operation.metadata.id);
            if (existing?.state !== 'available') {
              const available = items.filter(item => item.state === 'available');
              if ((!existing && items.length >= artifactRecordLimit) || available.length >= artifactCountLimit ||
                  available.reduce((sum, item) => sum + item.bytes, 0) + operation.metadata.bytes > artifactStorageLimit) {
                abort('Artifact storage is full. Expire or delete an attachment before adding another.');
                return;
              }
              metadata.put(operation.metadata);
              contents.put(operation.content, operation.metadata.id);
              items = [...items.filter(item => item.id !== operation.metadata.id), operation.metadata];
            }
          } else if (operation.kind === 'expire') {
            const selected = new Set(operation.ids);
            const expiring = new Set(expirationCandidates(items.filter(item => item.runId === runId), operation.cutoff)
              .filter(item => selected.has(item.id)).map(item => item.id));
            items = items.map(item => {
              if (!expiring.has(item.id)) return item;
              contents.delete(item.id);
              const expired: ArtifactMetadata = {...item, state: 'expired'};
              metadata.put(expired);
              return expired;
            });
          } else if (operation.kind !== 'list') {
            const item = items.find(candidate => candidate.id === operation.id && candidate.runId === runId);
            if (!item) {
              abort('The attachment is unavailable for this run.');
              return;
            }
            if (operation.kind === 'get') {
              if (item.state === 'expired') {abort('The attachment has expired.'); return;}
              const read = contents.get(operation.id);
              read.onsuccess = () => {if (read.result instanceof Blob) result.content = read.result;};
            } else if (operation.kind === 'protect') {
              const updated = {...item, protected: operation.protected};
              metadata.put(updated);
              items = items.map(candidate => candidate.id === item.id ? updated : candidate);
            } else {
              metadata.delete(operation.id);
              contents.delete(operation.id);
              items = items.filter(item => item.id !== operation.id);
            }
          }
          result.items = items.filter(item => item.runId === runId).sort((a, b) => b.addedAt.localeCompare(a.addedAt));
          const available = items.filter(item => item.state === 'available');
          result.bytes = available.reduce((sum, item) => sum + item.bytes, 0);
          result.count = available.length;
        };
      };
    });
  } finally {
    database.close();
  }
}

export async function retrieveArtifact(metadata: ArtifactMetadata) {
  const result = await artifacts({kind: 'get', runId: metadata.runId, id: metadata.id});
  const registered = result.items.find(item => item.id === metadata.id);
  const file = result.content;
  if (!registered || !file || file.size !== registered.bytes || file.size > artifactFileLimit ||
      await artifactDigest(await file.arrayBuffer()) !== registered.sha256) {
    throw Error('The attachment is missing or its integrity check failed.');
  }
  return file;
}

export async function exportRunBundle(report: RunReport, ids: string[]) {
  const selected = new Set(ids);
  const {items} = await artifacts({kind: 'list', runId: report.id});
  const attachments = items.filter(item => selected.has(item.id) && item.state === 'available');
  if (!attachments.length || attachments.length !== selected.size) throw Error('Select available attachments for this run.');
  if (attachments.reduce((sum, item) => sum + item.bytes, 0) > bundleByteLimit) {
    throw Error('Select up to 16 MiB of attachments per bundle.');
  }
  const files: Record<string, string | ArrayBuffer> = {
    'report.json': JSON.stringify({...report, counts: reportCounts(report), artifacts: attachments}, null, 2),
    'report.xml': exportJUnit(report),
    'summary.txt': exportReportText(report),
  };
  const manifest = [];
  for (const item of attachments) {
    const path = `artifacts/${item.sha256}.${item.format}`;
    files[path] = await (await retrieveArtifact(item)).arrayBuffer();
    manifest.push({path, kind: item.kind, bytes: item.bytes, sha256: item.sha256});
  }
  files['artifact-manifest.json'] = JSON.stringify({schemaVersion: 1, runId: report.id, artifacts: manifest}, null, 2);
  return reportBundleZip(files);
}

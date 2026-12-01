import {useEffect, useState} from 'react';
import {artifactCountLimit, artifactStorageLimit, artifacts, expirationCandidates, exportRunBundle, registerArtifact, retrieveArtifact,
  type ArtifactMetadata} from '../core/report-artifacts';
import type {RunReport} from '../core/report';

export function ArtifactControls({report, download}: {
  report: RunReport;
  download: (name: string, data: Blob) => void;
}) {
  const runId = report.id;
  const [inventory, setInventory] = useState<{items: ArtifactMetadata[]; count: number; bytes: number}>();
  const [busy, setBusy] = useState(false);
  const [status, setStatus] = useState('');
  const [remove, setRemove] = useState('');
  const [age, setAge] = useState(30);
  const [cleanup, setCleanup] = useState<{cutoff: string; ids: string[]; bytes: number}>();
  const [bundle, setBundle] = useState<string[]>([]);
  const availableSelection = bundle.filter(id => inventory?.items.some(item => item.id === id && item.state === 'available'));
  useEffect(() => {
    let active = true;
    void artifacts({kind: 'list', runId}).then(result => {
      if (active) setInventory(result);
    }).catch(() => {
      if (active) setStatus('Could not load local attachments.');
    });
    return () => {active = false;};
  }, [runId]);
  async function update(operation: () => Promise<void>) {
    setBusy(true);
    try {await operation();}
    catch (error) {setStatus(error instanceof Error ? error.message : 'Attachment operation failed.');}
    finally {setBusy(false);}
  }
  const mib = (bytes: number) => (bytes / (1024 * 1024)).toFixed(2);
  return <details>
    <summary>Run attachments</summary>
    <p>Attach a local file you intend to retain. Attachments can contain credentials or private application data.</p>
    {inventory && <p>All runs use {inventory.count}/{artifactCountLimit} attachments and {mib(inventory.bytes)}/{mib(artifactStorageLimit)} MiB.</p>}
    <label>Attach run artifact <input type="file" accept=".png,.zip,.webm,.pdf,.xlsx" disabled={busy || !inventory}
      onChange={event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        void update(async () => {
          setInventory(await registerArtifact(runId, file));
          setCleanup(undefined);
          setStatus('Attachment registered.');
        });
      }}/></label>
    <p role="status">{status}</p>
    {!!inventory?.items.length && <>
      <label>Expire unprotected attachments older than <select value={age} onChange={event => {
        setAge(Number(event.target.value)); setCleanup(undefined);
      }}>{[7, 30, 90].map(days => <option value={days} key={days}>{days} days</option>)}</select></label>
      <button disabled={busy} onClick={() => {
        const cutoff = new Date(Date.now() - age * 86_400_000).toISOString();
        const candidates = expirationCandidates(inventory.items, cutoff);
        setCleanup({cutoff, ids: candidates.map(item => item.id), bytes: candidates.reduce((sum, item) => sum + item.bytes, 0)});
      }}>Preview attachment cleanup</button>
      {cleanup && <>
        <p>{cleanup.ids.length} attachments eligible · {cleanup.bytes} bytes</p>
        <button disabled={busy || !cleanup.ids.length} onClick={() => void update(async () => {
          setInventory(await artifacts({kind: 'expire', runId, ids: cleanup.ids, cutoff: cleanup.cutoff}));
          setBundle(current => current.filter(id => !cleanup.ids.includes(id)));
          setCleanup(undefined);
          setStatus('Cleanup finished. Expired attachments retain metadata.');
        })}>Confirm attachment cleanup</button>
        <button onClick={() => setCleanup(undefined)}>Cancel attachment cleanup</button>
      </>}
    </>}
    <ul>{inventory?.items.map(item => <li key={item.id}>
      <p>{item.kind} · {item.format.toUpperCase()} · {item.bytes} bytes · SHA-256 {item.sha256.slice(0, 12)}…</p>
      <p>{item.state}{item.protected ? ' · protected from cleanup' : ''}</p>
      {item.state === 'available' && <>
      <label><input type="checkbox" checked={availableSelection.includes(item.id)} disabled={busy}
        onChange={event => setBundle(event.target.checked ? [...availableSelection, item.id] : availableSelection.filter(id => id !== item.id))}/>
        Include {item.format.toUpperCase()} {item.sha256.slice(0, 12)} in bundle</label>
      <button disabled={busy} onClick={() => void update(async () => {
        const file = await retrieveArtifact(item);
        download(`artifact-${item.sha256.slice(0, 12)}.${item.format}`, file);
        setStatus('Attachment integrity verified.');
      })}>Download attachment</button>
      <button disabled={busy} onClick={() => void update(async () => {
        setInventory(await artifacts({kind: 'protect', runId, id: item.id, protected: !item.protected}));
        setCleanup(undefined);
      })}>{item.protected ? 'Remove attachment protection' : 'Protect attachment'}</button>
      </>}
      {remove === item.id ? <>
        <button disabled={busy} onClick={() => void update(async () => {
          setInventory(await artifacts({kind: 'delete', runId, id: item.id}));
          setBundle(current => current.filter(id => id !== item.id));
          setRemove('');
          setCleanup(undefined);
          setStatus('Attachment deleted.');
        })}>Confirm delete attachment</button>
        <button onClick={() => setRemove('')}>Cancel attachment deletion</button>
      </> : <button disabled={busy} onClick={() => setRemove(item.id)}>Delete attachment</button>}
    </li>)}</ul>
    {!!availableSelection.length && <>
      <p>The bundle includes the run report and the selected files. Review sensitive content before sharing it.</p>
      <button disabled={busy} onClick={() => void update(async () => {
        download(`run-${runId.slice(0, 12)}-artifacts.zip`, await exportRunBundle(report, availableSelection));
        setStatus('Report and selected attachments exported.');
      })}>Export selected attachment bundle</button>
    </>}
  </details>;
}

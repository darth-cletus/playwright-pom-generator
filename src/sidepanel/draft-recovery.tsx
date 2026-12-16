import {useRef, useState} from 'react';
import type {DraftInventory} from '../application/projects';
import type {Project} from '../core/project';
import {projectsApplication} from '../infrastructure/projects';

export function DraftRecovery({project, inventory, orphaned, refresh, resume}: {
  project?: Project; inventory: DraftInventory; orphaned: DraftInventory['recoverable']; refresh: () => void;
  resume?: (draft: string) => void;
}) {
  const [selected, select] = useState('');
  const [confirmation, confirm] = useState(false);
  const [pending, setPending] = useState(false);
  const [unreadableAction, setUnreadableAction] = useState<{id: string; pending: boolean; error?: string}>();
  const [result, setResult] = useState<{draft: string; version: number; message: string; error: boolean}>();
  const request = useRef(0);
  const drafts = [...inventory.recoverable.filter(item => item.draft.project === project?.id), ...orphaned];
  const checkpoint = drafts.find(item => item.draft.id === selected);
  const orphanedWithCapture = !!checkpoint?.draft.capture && orphaned.some(item => item.draft.id === selected);
  const currentResult = result?.draft === selected && result?.version === checkpoint?.version ? result : undefined;

  const name = (target: typeof drafts[number]['draft']['target']) => target.kind === 'new' ? target.name
    : project?.tests.find(test => test.id === target.test)?.definition.name ?? 'Unavailable test';

  async function run(discard: boolean) {
    if (!checkpoint || pending) return;
    const {draft, version} = checkpoint;
    const ticket = ++request.current;
    setPending(true);
    const response = discard
      ? await projectsApplication.discardDraft({project: draft.project, draft: draft.id, version})
      : await projectsApplication.validateDraft(draft.project, draft.id, version);
    if (ticket !== request.current) return;
    setPending(false);
    if (response.ok && discard) {
      select('');
      confirm(false);
      refresh();
    } else {
      setResult({draft: draft.id, version, error: !response.ok,
        message: response.ok ? 'Draft validation passed.' : response.error.diagnostics?.[0]?.message ?? response.error.message});
    }
  }

  async function removeUnreadable(id: string) {
    setUnreadableAction({id, pending: true});
    const response = await projectsApplication.removeUnreadableDraft(id);
    if (response.ok) {
      setUnreadableAction(undefined);
      refresh();
    } else {
      setUnreadableAction({id, pending: false, error: response.error.message});
    }
  }

  return <section aria-labelledby="recovery-heading">
    <h3 id="recovery-heading">Draft recovery</h3>
    {!drafts.length && <p>No recoverable drafts in this view.</p>}
    {!!drafts.length && <label>Recoverable draft
      <select aria-label="Recoverable draft" disabled={pending} value={checkpoint?.draft.id ?? ''} onChange={event => {
        request.current++;
        select(event.target.value);
        confirm(false);
      }}>
        <option value="">Choose a draft to inspect</option>
        {drafts.map(item => <option key={item.draft.id} value={item.draft.id}>{name(item.draft.target)} · {item.draft.status}</option>)}
      </select>
    </label>}
    {checkpoint && <div className="shell-card" aria-label="Draft checkpoint">
      <strong>{name(checkpoint.draft.target)}</strong>
      <dl className="shell-facts">
        <dt>Project</dt><dd>{checkpoint.draft.project === project?.id ? project.name : 'Unavailable · ' + checkpoint.draft.project}</dd>
        <dt>Status</dt><dd>{checkpoint.draft.status}</dd>
        <dt>Checkpoint</dt><dd>{checkpoint.version} · base revision {checkpoint.draft.baseRevision}</dd>
        <dt>Draft ID</dt><dd>{checkpoint.draft.id}</dd>
        <dt>Staged steps</dt><dd>{checkpoint.draft.steps.length}</dd>
        <dt>Discoveries</dt><dd>{checkpoint.draft.discoveries.length}</dd>
      </dl>
      {checkpoint.diagnostics.map(item => <p key={item.code}>{item.message}</p>)}
      <div className="shell-actions">
        {resume && checkpoint.draft.project === project?.id && <button onClick={() => resume(checkpoint.draft.id)}>Resume in Tests</button>}
        <button disabled={pending || checkpoint.draft.status === 'created'} onClick={() => void run(false)}>Validate checkpoint</button>
        <button disabled={pending} onClick={() => confirm(true)}>Discard checkpoint</button>
        {confirmation && <>
          {orphanedWithCapture && <p>Discarding this checkpoint also discards its recording.</p>}
          <button disabled={pending} onClick={() => void run(true)}>Confirm checkpoint discard</button>
          <button disabled={pending} onClick={() => confirm(false)}>Cancel discard</button>
        </>}
      </div>
      {pending && <p role="status">{confirmation ? 'Discarding checkpoint…' : 'Validating checkpoint…'}</p>}
      {currentResult && <p role={currentResult.error ? 'alert' : 'status'}>{currentResult.message}</p>}
    </div>}
    {!!inventory.unreadable.length && <details>
      <summary>Unreadable checkpoints ({inventory.unreadable.length})</summary>
      {inventory.unreadable.map((item, index) => <div className="shell-card" key={item.id || index}>
        {item.id && <small>{item.id}</small>}
        <p>{item.error.message}</p>
        {item.id && (unreadableAction?.id === item.id
          ? <div className="shell-actions">
            <button disabled={unreadableAction.pending} onClick={() => void removeUnreadable(item.id)}>Confirm unreadable checkpoint removal</button>
            <button disabled={unreadableAction.pending} onClick={() => setUnreadableAction(undefined)}>Cancel removal</button>
            {unreadableAction.error && <p role="alert">{unreadableAction.error}</p>}
          </div>
          : <button disabled={unreadableAction?.pending}
            onClick={() => setUnreadableAction({id: item.id, pending: false})}>Remove unreadable checkpoint</button>)}
      </div>)}
    </details>}
  </section>;
}

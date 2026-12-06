import {useEffect, useRef, useState} from 'react';
import type {ApplicationError, ApplicationResult, DraftCheckpoint} from '../application/projects';
import {expandTestSequence, newArtifactId, testSequence, type Project, type SavedTest, type TestSequenceStep} from '../core/project';
import {applyTestSequence, stageDiscoveries, testBindingImpact, type CheckRebinding, type DraftMetadata, type SequenceOperation, type TargetReview} from '../core/test-draft';
import type {CaptureInsertion, CaptureStart} from '../core/test-capture';
import {projectsApplication} from '../infrastructure/projects';
import {stepLabel, TestStepForm} from './test-step-form';
import {CaptureReview} from './capture-review';

export interface EditorBuffer {
  version: number;
  metadata: DraftMetadata;
  markerInput?: string;
  dataset: string;
  sequence: TestSequenceStep[];
  rebindings: CheckRebinding[];
  targets: TargetReview[];
}

function draftBuffer(project: Project, checkpoint: DraftCheckpoint): EditorBuffer {
  const {draft, version} = checkpoint;
  const test = project.tests.find(item => item.id === draft.target.test);
  const base = test ? testSequence(test) : [];
  const projected = applyTestSequence(base, draft.operation, draft.steps);
  return {version, sequence: projected.ok ? projected.value : draft.steps,
    metadata: draft.metadata ?? {name: draft.target.kind === 'new' ? draft.target.name : test?.definition.name ?? '', markers: test?.definition.markers ?? []},
    dataset: draft.target.kind === 'new' ? draft.target.datasetMode === 'new' ? '' : draft.target.dataset
      : draft.target.dataset ?? test?.dataset ?? '',
    rebindings: draft.rebindings ?? [], targets: draft.targets};
}

function editOperation(test: SavedTest | undefined): SequenceOperation {
  const base = test ? testSequence(test) : [];
  return base.length ? {kind: 'replace', first: base[0].id, last: base[base.length - 1].id} : {kind: 'append'};
}

export function IntegratedTestEditor({project, selectedTest, revision, checkpoints, active, activate, buffers, saveBuffer,
  refresh, onCommit, openPage, trackEntry, canRecord, startRecording, liveCapture, captureFinished}: {
  project: Project; selectedTest?: SavedTest; revision: number; checkpoints: DraftCheckpoint[];
  active?: string; activate: (draft?: string) => void; buffers: Readonly<Record<string, EditorBuffer>>;
  saveBuffer: (draft: string, buffer?: EditorBuffer) => void; refresh: () => void;
  onCommit: (test: string) => void; openPage: (page?: string, element?: string) => void;
  trackEntry: (open: boolean) => void;
  canRecord: boolean; startRecording: (request: CaptureStart) => void;
  liveCapture?: string; captureFinished: (id: string) => void;
}) {
  const [entry, editEntry] = useState<{step?: TestSequenceStep; insertion: 'append' | 'before' | 'after'; anchor?: string}>();
  const [selected, select] = useState('');
  const [remove, confirmRemove] = useState('');
  const [discard, confirmDiscard] = useState(false);
  const [previousSequence, setPreviousSequence] = useState<Pick<EditorBuffer, 'sequence' | 'rebindings' | 'targets'>>();
  const [feedback, notify] = useState<{text: string; error?: ApplicationError; draft?: string}>();
  const [pending, setPending] = useState('');
  const [position, setPosition] = useState('append');
  const inFlight = useRef(false);
  const sequenceList = useRef<HTMLOListElement>(null);
  const addEntry = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    editEntry(undefined);
    select('');
    confirmRemove('');
    confirmDiscard(false);
    setPreviousSequence(undefined);
    setPosition('append');
  }, [active]);
  useEffect(() => {
    trackEntry(Boolean(entry));
    return () => trackEntry(false);
  }, [entry, trackEntry]);
  const owned = checkpoints.filter(item => item.draft.project === project.id);
  const checkpoint = owned.find(item => item.draft.id === active);
  const savedTestDraft = owned.find(item => item.draft.target.test === selectedTest?.id);
  const draft = checkpoint?.draft;
  const test = project.tests.find(item => item.id === draft?.target.test);
  const dirty = active ? buffers[active] : undefined;
  const buffer = dirty ?? (checkpoint ? draftBuffer(project, checkpoint) : undefined);
  const stale = !!draft && draft.baseRevision !== revision;
  const outdated = !!dirty && dirty.version !== checkpoint?.version;
  const draftFeedback = feedback?.draft === active ? feedback : undefined;
  const entries = buffer?.sequence ?? [];
  const staged = draft?.discoveries.length ? stageDiscoveries(project, draft) : undefined;
  const authoringProject = staged?.ok ? staged.value : project;
  const targetMissing = draft?.target.kind === 'existing' && !test;
  const projected = draft && applyTestSequence(test ? testSequence(test) : [], draft.operation, draft.steps);
  const projectionLost = projected && !projected.ok;
  const availableEntries = entries.filter(item => item.kind !== 'workflow' || project.workflows.some(workflow => workflow.id === item.workflow));
  const expanded = expandTestSequence(project, availableEntries);
  const impact = test && draft && !stale && availableEntries.length === entries.length ? testBindingImpact(project, test, entries) : [];
  const missingWorkflow = availableEntries.length !== entries.length;
  const pages = new Set(expanded.flatMap(step => 'page' in step.action ? [step.action.page] : []));
  for (const step of entries) if (step.kind === 'assertion' && 'page' in step.assertion) pages.add(step.assertion.page);
  const variantData = project.datasets.find(item => item.id === buffer?.dataset);
  const parameters = [...new Set([...expanded.flatMap(step => 'parameter' in step.action && step.action.parameter ? [step.action.parameter] : []),
    ...Object.keys(variantData?.variants[0]?.variables ?? {})])];
  const selectedEntry = entries.find(item => item.id === selected);
  const selectedIndex = entries.findIndex(item => item.id === selected);
  const firstAssertion = entries.findIndex(item => item.kind === 'assertion');
  const beforeSelected = selectedIndex >= 0 && (firstAssertion < 0 || selectedIndex <= firstAssertion);
  const afterSelected = selectedIndex >= 0 && (firstAssertion < 0 || selectedIndex < firstAssertion);

  function open(id?: string) {
    editEntry(undefined);
    select('');
    confirmRemove('');
    confirmDiscard(false);
    notify(undefined);
    activate(id);
  }

  async function run<T>(label: string, request: () => Promise<ApplicationResult<T>>, success: (value: T) => void) {
    if (inFlight.current) return;
    inFlight.current = true;
    setPending(label);
    notify(undefined);
    try {
      const result = await request();
      if (result.ok) success(result.value);
      else notify({text: result.error.message, error: result.error, draft: active});
    } finally {
      inFlight.current = false;
      setPending('');
      refresh();
    }
  }

  function record(checkpoint: DraftCheckpoint, insertion: CaptureInsertion) {
    const {draft, version} = checkpoint;
    startRecording({project: project.id, draft: draft.id, test: draft.target.test, version, insertion});
  }

  function start(existing?: SavedTest, recordNew = false) {
    void run('Creating draft', () => projectsApplication.createDraft({project: project.id, expectedRevision: revision, editor: true,
      target: existing ? {kind: 'existing', test: existing.id} :
        {kind: 'new', test: newArtifactId(), name: 'new_test', dataset: newArtifactId(), datasetMode: 'new'}}),
    next => {
      open(next.draft.id);
      if (recordNew) record(next, {kind: 'append'});
    });
  }

  function change(patch: Partial<EditorBuffer>) {
    if (!buffer || !active) return;
    saveBuffer(active, {...buffer, ...patch});
    notify(undefined);
  }

  function closeEntry() {
    editEntry(undefined);
    window.requestAnimationFrame(() => (sequenceList.current?.querySelector<HTMLInputElement>('input:checked') ?? addEntry.current)?.focus());
  }

  function sequenceEdit(operation: SequenceOperation, staged: TestSequenceStep[], targetChange?: TestSequenceStep, removed?: string) {
    if (!buffer) return false;
    const next = applyTestSequence(entries, operation, staged);
    if (!next.ok) {
      notify({draft: active, text: next.diagnostics[0].message});
      return false;
    }
    setPreviousSequence({sequence: buffer.sequence, rebindings: buffer.rebindings, targets: buffer.targets});
    const targets = buffer.targets.flatMap(review => {
      if (review.step === removed) return [];
      if (!targetChange || targetChange.id !== review.step) return [review];
      const spec = targetChange.kind === 'action' ? targetChange.action : targetChange.kind === 'assertion' ? targetChange.assertion : undefined;
      return spec && 'page' in spec ? [{step: review.step, kind: 'assigned' as const,
        target: {page: spec.page, element: spec.element}, observation: review.observation}] : [];
    });
    change({sequence: next.value, rebindings: [], targets});
    return true;
  }

  function save() {
    if (!draft || !buffer || !checkpoint || outdated || stale) return;
    const newDataset = draft.target.kind === 'new' && !buffer.dataset;
    const dataset = buffer.dataset || (draft.target.kind === 'new' && draft.target.datasetMode === 'existing'
      ? newArtifactId() : draft.target.dataset);
    void run('Saving checkpoint', () => projectsApplication.updateDraft({kind: 'save-editor', project: project.id, draft: draft.id,
      version: checkpoint.version, changes: {operation: editOperation(test), steps: buffer.sequence, metadata: buffer.metadata,
        dataset, ...(draft.target.kind === 'new' ? {datasetMode: newDataset ? 'new' as const : 'existing' as const} : {}),
        rebindings: buffer.rebindings, targets: buffer.targets}}), next => {
      // Use the acknowledged version while the authoritative invalidation arrives.
      saveBuffer(draft.id);
      setPreviousSequence(undefined);
      notify({draft: draft.id, text: 'Draft checkpoint saved (version ' + next.version + ').'});
    });
  }

  function refreshBase() {
    if (!draft || !checkpoint || outdated) return;
    void run('Rebasing draft', () => projectsApplication.updateDraft({kind: 'rebase', project: project.id, draft: draft.id,
      version: checkpoint.version}), next => {
      if (dirty) saveBuffer(draft.id, {...dirty, version: next.version});
      notify({draft: draft.id, text: 'Draft rebased. Review the current targets before saving.'});
    });
  }

  const busy = Boolean(pending);
  let insertion: CaptureInsertion = {kind: 'append'};
  if (position === 'beginning' && entries[0]) insertion = {kind: 'before', anchor: entries[0].id};
  if ((position === 'before' || position === 'after') && selectedEntry) insertion = {kind: position, anchor: selectedEntry.id};
  return <section className="test-editor" aria-label="Integrated test editor">
    <h3>Test editor</h3>
    <div className="shell-actions">
      <button disabled={busy || !!entry} onClick={() => start()}>New test</button>
      <button disabled={!canRecord || busy || !!entry} onClick={() => start(undefined, true)}>New and record test</button>
      <button disabled={!selectedTest || busy || !!entry} onClick={() => savedTestDraft ? open(savedTestDraft.draft.id) : start(selectedTest)}>
        {savedTestDraft ? 'Resume selected test draft' : 'Edit selected test'}
      </button>
    </div>
    {!!owned.length && <label>Open test draft <select value={checkpoint ? active : ''} disabled={busy || !!entry}
      onChange={event => open(event.target.value || undefined)}>
      <option value="">Choose a checkpoint</option>
      {owned.map(item => <option key={item.draft.id} value={item.draft.id}>
        {item.draft.metadata?.name ?? (item.draft.target.kind === 'new' ? item.draft.target.name
          : project.tests.find(candidate => candidate.id === item.draft.target.test)?.definition.name ?? 'Unavailable test')}
        {' — '}{item.draft.status}</option>)}
    </select></label>}
    {!active && selectedTest && <details><summary>Committed sequence</summary>
      <ol>{testSequence(selectedTest).map(item => {
        const target = item.kind === 'action' ? item.action : item.kind === 'assertion' ? item.assertion : undefined;
        return <li key={item.id}>{stepLabel(project, item)}
          {target && 'page' in target && <button onClick={() => openPage(target.page, target.element)}>Open shared element</button>}
        </li>;
      })}</ol>
    </details>}
    {active && !checkpoint && <p role="status">The checkpoint is loading or unavailable.</p>}
    {active && <button disabled={busy || !!entry} onClick={() => open()}>Close draft editor</button>}
    {pending && <div role="status">{pending}…</div>}
    {draftFeedback && <div role={draftFeedback.error ? 'alert' : 'status'} className="shell-feedback">
      <span>{draftFeedback.text}</span>
      {draftFeedback.error?.diagnostics?.map((item, index) => <small key={index}>{item.message}</small>)}
    </div>}
    {draft?.capture && checkpoint && <>
      {stale && draft.capture.status === 'review' && <button disabled={busy || targetMissing} onClick={refreshBase}>Rebase draft to current project</button>}
      <CaptureReview key={draft.capture.id} project={authoringProject} checkpoint={checkpoint}
        live={liveCapture === draft.capture.id} refresh={refresh} applied={() => captureFinished(draft.capture!.id)}/>
    </>}
    {draft && !draft.capture && checkpoint && buffer && <>
      <p role="status">{dirty ? 'Local changes not checkpointed' : 'Checkpoint version ' + checkpoint.version + ' · ' + draft.status}
        {' · catalog revision '}{revision}</p>
      <p>Automation output uses committed tests.</p>
      {checkpoint.diagnostics.map(item => <p key={item.code}>{item.message}</p>)}
      {projectionLost && <p role="alert">The original insertion point is unavailable. The saved entries remain in the checkpoint.</p>}
      {outdated && <div role="alert">A newer checkpoint exists. Your local edits are still displayed.
        {' '}<button onClick={() => {saveBuffer(draft.id); editEntry(undefined);}}>Discard local edits and load checkpoint</button>
      </div>}
      {stale && <button disabled={busy || outdated || targetMissing} onClick={refreshBase}>Rebase draft to current project</button>}
      <div className="shell-actions">
        <label>Recording position <select value={position} disabled={busy} onChange={event => setPosition(event.target.value)}>
          <option value="append">At end</option>
          <option value="beginning">At beginning</option>
          <option value="before" disabled={!beforeSelected}>Before selected entry</option>
          <option value="after" disabled={!afterSelected}>After selected entry</option>
        </select></label>
        <button disabled={!canRecord || !!dirty || !!entry || busy || stale || targetMissing || !!projectionLost ||
          (position === 'before' && !beforeSelected) || (position === 'after' && !afterSelected)}
          onClick={() => record(checkpoint, insertion)}>Record test</button>
      </div>
      <fieldset disabled={busy || targetMissing}>
        <legend>Draft details</legend>
        <label>Draft test name <input value={buffer.metadata.name} maxLength={100}
          onChange={event => change({metadata: {...buffer.metadata, name: event.target.value}})}/></label>
        <label>Pytest markers <input value={buffer.markerInput ?? buffer.metadata.markers.join(', ')}
          onChange={event => change({markerInput: event.target.value,
            metadata: {...buffer.metadata, markers: event.target.value.split(',').map(item => item.trim()).filter(Boolean)}})}/></label>
        <label>Draft dataset <select value={buffer.dataset} onChange={event => change({dataset: event.target.value})}>
          {draft.target.kind === 'new' && <option value="">Create environment-backed dataset</option>}
          {project.datasets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        {variantData && <details><summary>Dataset variants ({variantData.variants.length})</summary>
          <ul>{variantData.variants.map(variant => <li key={variant.id}>{variant.id}: {Object.entries(variant.variables)
            .map(([name, reference]) => name + ' → ' + reference).join(', ') || 'No input bindings'}</li>)}</ul>
        </details>}
        {!!parameters.length && <p>Parameters: {parameters.join(', ')}</p>}
      </fieldset>

      <fieldset disabled={busy || targetMissing}>
        <legend>Test sequence</legend>
        {!entries.length && <p>Add an action or reference a reusable workflow to build the test.</p>}
        <ol ref={sequenceList} className="editor-sequence">
          {entries.map(step => <li key={step.id}>
            <label><input type="radio" name="editor-entry" checked={selected === step.id} onChange={() => select(step.id)}/>
              {' '}{stepLabel(authoringProject, step)}</label>
          </li>)}
        </ol>
        <div className="shell-actions">
          <button ref={addEntry} onClick={() => editEntry({insertion: 'append'})}>Append entry</button>
          <button disabled={!selectedEntry} onClick={() => editEntry({insertion: 'before', anchor: selected})}>Insert before</button>
          <button disabled={!selectedEntry} onClick={() => editEntry({insertion: 'after', anchor: selected})}>Insert after</button>
          <button disabled={!selectedEntry} onClick={() => editEntry({insertion: 'append', step: selectedEntry})}>Edit entry</button>
          <button disabled={selectedIndex < 1} onClick={() => sequenceEdit({kind: 'move', step: selected,
            anchor: entries[selectedIndex - 1].id, position: 'before'}, [])}>Move entry up</button>
          <button disabled={selectedIndex < 0 || selectedIndex === entries.length - 1} onClick={() => sequenceEdit({kind: 'move', step: selected,
            anchor: entries[selectedIndex + 1].id, position: 'after'}, [])}>Move entry down</button>
          <button disabled={!selectedEntry} onClick={() => confirmRemove(selected)}>Remove entry</button>
          <button disabled={!previousSequence || !!entry || outdated} onClick={() => {
            if (!previousSequence) return;
            change(previousSequence);
            setPreviousSequence(undefined);
          }}>Undo sequence change</button>
        </div>
        {remove && <div className="shell-actions">
          <button onClick={() => {sequenceEdit({kind: 'remove', first: remove, last: remove}, [], undefined, remove); confirmRemove('');}}>
            Confirm entry removal</button>
          <button onClick={() => confirmRemove('')}>Cancel entry removal</button>
        </div>}
        {entry && <TestStepForm key={[entry.step?.id, entry.insertion, entry.anchor].join('/')} project={authoringProject}
          existing={entry.step} parameters={parameters} onCancel={closeEntry} onApply={item => {
            const operation: SequenceOperation = entry.step ? {kind: 'replace', first: entry.step.id, last: entry.step.id}
              : entry.insertion !== 'append' && entry.anchor ? {kind: entry.insertion, anchor: entry.anchor} : {kind: 'append'};
            if (sequenceEdit(operation, [item], entry.step ? item : undefined)) {
              select(item.id);
              closeEntry();
            }
          }}/>}
      </fieldset>

      <details>
        <summary>Dependencies and test checks</summary>
        <div className="shell-actions">
          {selectedEntry && selectedEntry.kind !== 'workflow' && (() => {
            const spec = selectedEntry.kind === 'action' ? selectedEntry.action : selectedEntry.assertion;
            return 'page' in spec && project.pages.some(page => page.id === spec.page &&
              page.model.elements.some(element => element.id === spec.element)) ?
              <button onClick={() => openPage(spec.page, spec.element)}>Open selected shared element</button> : null;
          })()}
          {[...pages].map(id => <button key={id} onClick={() => openPage(id)}>
            {project.pages.find(item => item.id === id)?.name ?? 'Unavailable page'}
          </button>)}
          <button onClick={() => openPage()}>Open shared Pages</button>
        </div>
        {missingWorkflow && <p role="alert">One or more referenced workflows are unavailable.</p>}
        {test?.definition.checks?.map((check, index) => <p key={index}>Check {index + 1}: {check.kind}
          {'step' in check ? ' on action ' + check.step : ''}</p>)}
        {test?.definition.download && <p>Terminal download validation{test.definition.download.pdf ? ' · PDF' : test.definition.download.xlsx ? ' · XLSX' : ''}</p>}
        {test?.definition.crossDocument && <p>Cross-document validation ({test.definition.crossDocument.artifacts.length} downloads)</p>}
        {draft.discoveries.length > 0 && <p>{draft.discoveries.length} staged page or element discoveries</p>}
        {buffer.targets.some(item => item.kind !== 'confirmed' && item.kind !== 'assigned') &&
          <p>Unresolved recording evidence remains in the checkpoint and must be reviewed before commit.</p>}
      </details>
      {!!impact.length && <fieldset>
        <legend>Binding review</legend>
        {impact.map((item, index) => item.check === undefined
          ? <p key={index}>Action {item.position} affects {item.label ?? 'a download binding'}. Restore that position to save the test.</p>
          : <label key={index}>Rebind {item.label} check {item.check + 1} (previous action {item.position})
            <select value={buffer.rebindings.find(binding => binding.check === item.check)?.source ??
              (buffer.rebindings.some(binding => binding.check === item.check) ? 'remove' : '')} onChange={event => {
              const next = buffer.rebindings.filter(binding => binding.check !== item.check);
              if (event.target.value) next.push(event.target.value === 'remove' ? {check: item.check!} : {check: item.check!, source: event.target.value});
              change({rebindings: next});
            }}>
              <option value="">Choose an explicit resolution</option>
              {expanded.map((step, position) => 'page' in step.action
                ? <option key={step.id} value={step.id}>{position + 1}. {step.action.action} · {
                  project.pages.find(page => 'page' in step.action && page.id === step.action.page)?.name ?? 'Unavailable page'}</option> : null)}
              <option value="remove">Remove this check</option>
            </select>
          </label>)}
      </fieldset>}
      <div className="shell-actions">
        <button disabled={!dirty || !!entry || outdated || stale || busy || targetMissing || Boolean(projectionLost)}
          onClick={save}>Save checkpoint</button>
        <button disabled={!!dirty || !!entry || stale || busy || draft.status === 'created'} onClick={() =>
          void run('Validating draft', () => projectsApplication.validateDraft(project.id, draft.id, checkpoint.version),
            () => notify({draft: draft.id, text: 'Draft validation passed.'}))}>Validate test draft</button>
        <button disabled={!!dirty || !!entry || stale || busy || !['editing', 'review'].includes(draft.status)} onClick={() =>
          void run('Reviewing draft', () => projectsApplication.updateDraft({kind: 'review', project: project.id, draft: draft.id,
            version: checkpoint.version}), () => notify({draft: draft.id, text: 'Draft ready to commit.'}))}>Review test draft</button>
        <button disabled={!!dirty || !!entry || stale || busy || draft.status !== 'ready'} onClick={() =>
          void run('Committing test', () => projectsApplication.commitDraft({project: project.id, draft: draft.id, version: checkpoint.version,
            expectedRevision: draft.baseRevision}), response => {
            saveBuffer(draft.id);
            open();
            onCommit(response.receipt.test);
          })}>Commit test draft</button>
        <button disabled={busy} onClick={() => confirmDiscard(true)}>Discard test draft</button>
        {discard && <>
          <button disabled={busy} onClick={() => void run('Discarding draft', () => projectsApplication.discardDraft({
            project: project.id, draft: draft.id, version: checkpoint.version}), () => {
              saveBuffer(draft.id);
              open();
            })}>Confirm test draft discard</button>
          <button onClick={() => confirmDiscard(false)}>Cancel draft discard</button>
        </>}
      </div>
    </>}
  </section>;
}

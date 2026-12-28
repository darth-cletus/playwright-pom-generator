import {required} from '../core/required';
import {useEffect, useRef, useState} from 'react';
import type {ApplicationError, ApplicationResult, DraftCheckpoint} from '../application/projects';
import {artifactUsage, datasetDefaults, downloadArtifacts, duplicateRuntimeArtifact, expandTestSequence, isArtifactId, newArtifactId,
  testSequence, workflowInputSlots, type Project, type RuntimeArtifacts,
  type SavedDataset, type SavedParameter, type SavedTest, type TestSequenceStep} from '../core/project';
import {applyTestSequence, stageDiscoveries, testBindingImpact, type CheckRebinding, type DraftMetadata, type SequenceOperation, type TargetReview} from '../core/test-draft';
import type {CaptureInsertion, CaptureStart} from '../core/test-capture';
import {projectsApplication} from '../infrastructure/projects';
import {stepLabel, TestStepForm} from './test-step-form';
import {CaptureReview} from './capture-review';
import {DownloadAssertions} from './download-assertions';
import {DatasetVariants, validDatasetVariants} from './dataset-variants';
import {DocumentComparison} from './document-comparison';
import {TestParameters} from './test-parameters';

export interface EditorBuffer {
  version: number;
  metadata: DraftMetadata;
  markerInput?: string;
  dataset: string;
  sequence: TestSequenceStep[];
  rebindings: CheckRebinding[];
  targets: TargetReview[];
  runtime?: RuntimeArtifacts;
  variants?: SavedDataset['variants'] | null;
  columns?: SavedDataset['columns'];
  inputColumns?: Record<string, string>;
  parameters?: SavedParameter[];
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
    rebindings: draft.rebindings ?? [], targets: draft.targets, runtime: draft.runtime,
    variants: draft.variants, columns: draft.columns, inputColumns: draft.inputColumns, parameters: draft.parameters};
}

function editOperation(test: SavedTest | undefined): SequenceOperation {
  const base = test ? testSequence(test) : [];
  return base.length ? {kind: 'replace', first: required(base[0]).id, last: required(base[base.length - 1]).id} : {kind: 'append'};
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
  const [recordingName, setRecordingName] = useState<string>();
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
  const runtime = buffer?.runtime ?? test?.runtime;
  const bindingTest = test && {...test, runtime};
  const impact = bindingTest && draft && !stale && availableEntries.length === entries.length ?
    testBindingImpact(project, bindingTest, entries) : [];
  const lastAction = expanded.at(-1);
  const validation = runtime?.consumers.find(item => item.kind === 'validate');
  const artifact = validation && runtime?.artifacts.find(item => item.id === validation.artifact);
  const comparisons = runtime?.consumers.filter(item => item.kind === 'compare') ?? [];
  const terminalDownload = lastAction?.action.action === 'download' ? lastAction : undefined;
  const downloads = expanded.flatMap(({id, action}, index) => action.action === 'download' && 'page' in action
    ? [{id, label: `Action ${index + 1} ? ${authoringProject.pages.find(item => item.id === action.page)?.model.elements
      .find(element => element.id === action.element)?.name ?? 'Download'}`}] : []);
  const missingWorkflow = availableEntries.length !== entries.length;
  const pages = new Set(expanded.flatMap(step => 'page' in step.action ? [step.action.page] : []));
  for (const step of entries) if (step.kind === 'assertion' && 'page' in step.assertion) pages.add(step.assertion.page);
  const variantData = project.datasets.find(item => item.id === buffer?.dataset);
  const declarations = buffer?.parameters ?? test?.parameters ?? [];
  const referenced = new Set<string>();
  for (const {action} of expanded) {
    if ('parameter' in action && isArtifactId(action.parameter)) referenced.add(action.parameter);
  }
  for (const entry of entries) {
    if (entry.kind === 'assertion' && 'parameter' in entry.assertion && isArtifactId(entry.assertion.parameter)) {
      referenced.add(entry.assertion.parameter);
    }
  }
  const parameters = workflowInputSlots(expanded.map(item => item.action));
  const columns = buffer?.columns ?? variantData?.columns ?? [];
  const variants = buffer?.variants ?? variantData?.variants ?? [];
  function initializeDataset() {
    change(datasetDefaults([{id: 'default', variables: Object.fromEntries(parameters
      .map(parameter => [parameter, 'POM_' + parameter.toUpperCase()]))}]));
  }
  const selectedEntry = entries.find(item => item.id === selected);
  const selectedIndex = entries.findIndex(item => item.id === selected);
  const hasSelectedEntry = selectedIndex >= 0;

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

  function start(existing?: SavedTest, recordingName?: string) {
    void run('Creating draft', () => projectsApplication.createDraft({project: project.id, expectedRevision: revision, editor: true,
      target: existing ? {kind: 'existing', test: existing.id} :
        {kind: 'new', test: newArtifactId(), name: recordingName ?? 'new_test', dataset: newArtifactId(), datasetMode: 'new'}}),
    next => {
      open(next.draft.id);
      if (recordingName !== undefined) {
        setRecordingName(undefined);
        record(next, {kind: 'append'});
      }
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
        rebindings: buffer.rebindings, targets: buffer.targets, runtime: buffer.runtime,
        variants: buffer.variants, columns: buffer.columns, inputColumns: buffer.inputColumns, parameters: buffer.parameters}}), next => {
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
      <button disabled={!canRecord || busy || !!entry || recordingName !== undefined}
        onClick={() => setRecordingName('')}>New and record test</button>
      <button disabled={!selectedTest || busy || !!entry} onClick={() => savedTestDraft ? open(savedTestDraft.draft.id) : start(selectedTest)}>
        {savedTestDraft ? 'Resume selected test draft' : 'Edit selected test'}
      </button>
    </div>
    {recordingName !== undefined && <form className="shell-form" onSubmit={event => {
      event.preventDefault();
      const name = recordingName.trim();
      if (name && canRecord && !busy && !entry) start(undefined, name);
    }}>
      <label>Test name <input autoFocus required maxLength={100} value={recordingName}
        onChange={event => setRecordingName(event.target.value)}/></label>
      <div className="shell-actions">
        <button type="submit" disabled={!recordingName.trim() || !canRecord || busy || !!entry}>Start test recording</button>
        <button type="button" disabled={busy} onClick={() => setRecordingName(undefined)}>Cancel</button>
      </div>
    </form>}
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
      <CaptureReview key={draft.capture.id} project={project} checkpoint={checkpoint}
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
          <option value="before" disabled={!hasSelectedEntry}>Before selected entry</option>
          <option value="after" disabled={!hasSelectedEntry}>After selected entry</option>
        </select></label>
        <TestParameters parameters={declarations} columns={columns} referenced={referenced}
          change={parameters => change({parameters})}/>
        <button disabled={!canRecord || !!dirty || !!entry || busy || stale || targetMissing || !!projectionLost ||
          ((position === 'before' || position === 'after') && !hasSelectedEntry)}
          onClick={() => record(checkpoint, insertion)}>Record test</button>
      </div>
      <fieldset disabled={busy || targetMissing}>
        <legend>Draft details</legend>
        <label>Draft test name <input value={buffer.metadata.name} maxLength={100}
          onChange={event => change({metadata: {...buffer.metadata, name: event.target.value}})}/></label>
        <label>Pytest markers <input value={buffer.markerInput ?? buffer.metadata.markers.join(', ')}
          onChange={event => change({markerInput: event.target.value,
            metadata: {...buffer.metadata, markers: event.target.value.split(',').map(item => item.trim()).filter(Boolean)}})}/></label>
        <label>Draft dataset <select value={buffer.dataset} onChange={event => change({dataset: event.target.value, variants: null,
          columns: undefined, inputColumns: undefined})}>
          {draft.target.kind === 'new' && <option value="">Create environment-backed dataset</option>}
          {project.datasets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select></label>
        <details onToggle={event => {
          if (event.currentTarget.open && !variants.length) initializeDataset();
        }}><summary>Dataset variants ({variants.length || 1})</summary>
          <DatasetVariants variants={variants} columns={columns} changeColumns={columns => change({columns})}
            change={variants => change({variants})}/>
          {parameters.map(key => {
            const bindings = buffer.inputColumns ?? (test?.dataset === buffer.dataset ? test.inputColumns : undefined) ?? {};
            return <label key={key}>Column for {key} <select value={bindings[key] ?? ''} onChange={event =>
              change({inputColumns: {...bindings, [key]: event.target.value}})}>
              <option value="" disabled>Select a column</option>
              {columns.map(column => <option key={column.id} value={column.id}>{column.name}</option>)}
            </select></label>;
          })}
          {buffer.variants && <button onClick={() => {
            if (variantData) change({variants: null});
            else initializeDataset();
          }}>Discard variant edits</button>}
        </details>
        {!!parameters.length && <p>Parameters: {parameters.join(', ')}</p>}
      </fieldset>

      {(artifact || (terminalDownload && !runtime?.artifacts.length)) && <fieldset disabled={busy || targetMissing}>
        <legend>Download configuration</legend>
        <DownloadAssertions key={artifact?.id ?? terminalDownload?.id} download={artifact && {...artifact, sha256Variable: validation?.sha256Variable}}
          save={value => {
            if (artifact && validation && runtime) {
              const {sha256Variable, ...profile} = value;
              change({runtime: {artifacts: runtime.artifacts.map(item => item.id === artifact.id ?
                {...artifact, pdf: undefined, xlsx: undefined, ...profile} : item),
              consumers: runtime.consumers.map(item => item.id === validation.id ? {...validation, sha256Variable} : item)}});
            } else if (terminalDownload) change({runtime: downloadArtifacts(terminalDownload.id, value)});
            return Promise.resolve(true);
          }}/>
        {artifact && validation && runtime && <button onClick={() => change({runtime: {
          artifacts: runtime.artifacts.filter(item => item.id !== artifact.id ||
            artifactUsage({id: draft.target.test, runtime}, artifact.id).some(item => item.consumer !== validation.id)),
          consumers: runtime.consumers.filter(item => item.id !== validation.id),
        }})}>Remove download configuration</button>}
      </fieldset>}
      {(comparisons.length > 0 || (!runtime?.artifacts.length && downloads.length >= 2)) && <fieldset disabled={busy || targetMissing}>
        <legend>Document comparison</legend>
        {comparisons.length && runtime ? <>
          <p>{comparisons.length} comparison checks across {runtime.artifacts.length} downloads</p>
          <button onClick={() => {
            const consumers = runtime.consumers.filter(item => item.kind !== 'compare');
            const compared = new Set(comparisons.flatMap(item => [item.comparison.left.artifact, item.comparison.right.artifact]));
            change({runtime: {consumers, artifacts: runtime.artifacts.filter(artifact => !compared.has(artifact.id) ||
              consumers.some(consumer => consumer.kind === 'validate' && consumer.artifact === artifact.id))}});
          }}>Remove document comparison</button>
        </> : <DocumentComparison key={downloads.map(item => item.id).join(',')} sources={downloads}
          apply={runtime => change({runtime})}/>}
      </fieldset>}
      {!!runtime?.artifacts.length && <details>
        <summary>Artifact bindings</summary>
        {runtime.artifacts.map(artifact => <fieldset key={artifact.id}>
          <legend>{artifact.name}</legend>
          <label>Artifact name <input value={artifact.name} maxLength={100} onChange={event => change({runtime: {...runtime,
            artifacts: runtime.artifacts.map(item => item.id === artifact.id ? {...item, name: event.target.value} : item)}})}/></label>
          <label>Producer <select value={artifact.source} onChange={event => change({runtime: {...runtime,
            artifacts: runtime.artifacts.map(item => item.id === artifact.id ? {...item, source: event.target.value} : item)}})}>
            {!downloads.some(item => item.id === artifact.source) && <option value={artifact.source}>Missing producer</option>}
            {downloads.map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
          </select></label>
          {downloads.some(item => !runtime.artifacts.some(saved => saved.source === item.id)) &&
            <label>Copy to producer <select value="" onChange={event => {
              const copy = duplicateRuntimeArtifact(artifact, event.target.value);
              change({runtime: {...runtime, artifacts: [...runtime.artifacts, copy]}});
            }}>
              <option value="" disabled>Choose an unused download</option>
              {downloads.filter(item => !runtime.artifacts.some(saved => saved.source === item.id))
                .map(item => <option key={item.id} value={item.id}>{item.label}</option>)}
            </select></label>}
          <button disabled={artifactUsage({id: draft.target.test, runtime}, artifact.id).length > 0}
            onClick={() => change({runtime: {...runtime, artifacts: runtime.artifacts.filter(item => item.id !== artifact.id)}})}>
            Remove unused artifact
          </button>
        </fieldset>)}
        {runtime.consumers.map((consumer, index) => {
          const update = (replacement: typeof consumer) => change({runtime: {...runtime,
            consumers: runtime.consumers.map(item => item.id === consumer.id ? replacement : item)}});
          const references = consumer.kind === 'validate' ? [{label: 'Validated artifact', id: consumer.artifact}]
            : [{label: 'Left artifact', id: consumer.comparison.left.artifact},
              {label: 'Right artifact', id: consumer.comparison.right.artifact}];
          return <fieldset key={consumer.id}>
            <legend>Consumer {index + 1}</legend>
            {references.map(({label, id}, side) => <label key={label}>
              {label}<select value={id} onChange={event => {
                const artifact = event.target.value;
                if (consumer.kind === 'validate') update({...consumer, artifact});
                else {
                  const key = side === 0 ? 'left' : 'right';
                  update({...consumer, comparison: {...consumer.comparison, [key]: {...consumer.comparison[key], artifact}}});
                }
              }}>
                {!runtime.artifacts.some(item => item.id === id) && <option value={id}>Missing artifact</option>}
                {runtime.artifacts.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>
            </label>)}
            <label>Runs after <select value={consumer.after} onChange={event => update({...consumer, after: event.target.value})}>
              {!expanded.some(item => item.id === consumer.after) && <option value={consumer.after}>Missing boundary</option>}
              {expanded.map((item, position) => <option key={item.id} value={item.id}>Action {position + 1} ({item.action.action})</option>)}
            </select></label>
            <button onClick={() => change({runtime: {...runtime, consumers: runtime.consumers.filter(item => item.id !== consumer.id)}})}>
              Remove consumer
            </button>
          </fieldset>;
        })}

      </details>}


      <fieldset disabled={busy || targetMissing}>
        <legend>Test sequence</legend>
        {!entries.length && <p>Add an action or reference a reusable workflow to build the test.</p>}
        <ol ref={sequenceList} className="editor-sequence">
          {entries.map(step => <li key={step.id}>
            <label><input type="radio" name="editor-entry" checked={selected === step.id} onChange={() => select(step.id)}/>
              {' '}{stepLabel(authoringProject, step, declarations)}</label>
          </li>)}
        </ol>
        <div className="shell-actions">
          <button ref={addEntry} onClick={() => editEntry({insertion: 'append'})}>Append entry</button>
          <button disabled={!selectedEntry} onClick={() => editEntry({insertion: 'before', anchor: selected})}>Insert before</button>
          <button disabled={!selectedEntry} onClick={() => editEntry({insertion: 'after', anchor: selected})}>Insert after</button>
          <button disabled={!selectedEntry} onClick={() => editEntry({insertion: 'append', step: selectedEntry})}>Edit entry</button>
          <button disabled={selectedIndex < 1} onClick={() => sequenceEdit({kind: 'move', step: selected,
            anchor: required(entries[selectedIndex - 1]).id, position: 'before'}, [])}>Move entry up</button>
          <button disabled={selectedIndex < 0 || selectedIndex === entries.length - 1} onClick={() => sequenceEdit({kind: 'move', step: selected,
            anchor: required(entries[selectedIndex + 1]).id, position: 'after'}, [])}>Move entry down</button>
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
          existing={entry.step} parameters={parameters} declarations={declarations} onCancel={closeEntry} onApply={item => {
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
        {test?.definition.checks?.map((check, index) => <p key={check.id}>Check {index + 1}: {check.kind}
          {'source' in check ? ' on action ' + (expanded.findIndex(step => step.id === check.source) + 1) : ''}</p>)}
        {test?.runtime?.consumers.some(item => item.kind === 'validate') && <p>Terminal download validation</p>}
        {test?.runtime?.consumers.some(item => item.kind === 'compare') && <p>Cross-document validation ({test.runtime.artifacts.length} downloads)</p>}
        {draft.discoveries.length > 0 && <p>{draft.discoveries.length} staged page or element discoveries</p>}
        {buffer.targets.some(item => item.kind !== 'confirmed' && item.kind !== 'assigned') &&
          <p>Unresolved recording evidence remains in the checkpoint and must be reviewed before commit.</p>}
      </details>
      {!!impact.length && <fieldset>
        <legend>Binding review</legend>
        {impact.map((item, index) => item.check === undefined
          ? <p key={index}>Action {item.position} affects {item.label ?? 'an artifact binding'}. Repair the binding before review.</p>
          : <label key={item.check}>Rebind {item.label} check (previous action {item.position})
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
        <button disabled={!dirty || !!entry || outdated || stale || busy || targetMissing || Boolean(projectionLost) ||
          (!!buffer.variants && !validDatasetVariants(buffer.variants))}
          onClick={save}>Save checkpoint</button>
        <button disabled={!!dirty || !!entry || stale || busy || targetMissing || Boolean(projectionLost) || draft.status === 'created'} onClick={() =>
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

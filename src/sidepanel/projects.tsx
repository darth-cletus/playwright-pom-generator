import {useState, type ReactNode} from 'react';
import {generationProfiles} from '../core/generation-profile';
import type {PageModel} from '../core/model';
import {affectedTests, bindRecording, generateProject, newArtifactId,
  projectLimit, recordingProposal, recordingTargets, resolveWorkflow, testSequence, testWorkflowIds,
  type Project, type SavedTarget, type SavedWorkflow} from '../core/project';
import {generate} from '../core/python';
import {identifier} from '../core/python-names';
import {pytestPackageZip} from '../core/python-package';
import {PageWorkspace} from './page-workspace';
import type {ObserveLocators} from './element-maintenance';
import {workflowModel, type RecordedAction, type Workflow} from '../core/workflow';

import {useProjectWorkspace, type ExecuteProject} from './project-workspace';
import {RecordingContext} from './recording-context';
import {DraftRecovery} from './draft-recovery';
import {IntegratedTestEditor, type EditorBuffer} from './test-editor';
import type {CaptureStart} from '../core/test-capture';
import type {useCaptureCheckpoint} from './capture-checkpoint';

import type {useWorkflow} from './workflow';

type Recording = ReturnType<typeof useWorkflow>;
type Transfer = (name: string, data: Blob) => void;
const noAssignments: Record<number, SavedTarget> = {};
const workspaces = ['Tests', 'Pages', 'Project'] as const;
type Workspace = typeof workspaces[number];
type Commit = (next: Project, message: string) => Promise<boolean>;
type ProjectEdits = {
  definition?: {text: string; source: Project; dirty: boolean};
  dataset?: {id: string; text: string; original: string};
};

function downloadJson(download: Transfer, file: string, value: unknown) {
  download(file, new Blob([JSON.stringify(value, null, 2)], {type: 'application/json'}));
}
export function Projects({scan, observeLocators, workflow, download, recorder, recordingReady, startRecording, openReview,
  startTestRecording, captureCheckpoint, continueCapture, testsTools, pagesTools, projectTools, browserFeedback}: {
  scan: PageModel | null; observeLocators: ObserveLocators; workflow: Workflow; download: Transfer; recorder: Recording; recordingReady: boolean;
  startRecording: (project: string) => void; openReview: () => void;
  startTestRecording: (request: CaptureStart) => void; captureCheckpoint: ReturnType<typeof useCaptureCheckpoint>;
  continueCapture: () => void;
  testsTools: ReactNode; pagesTools: ReactNode; projectTools: ReactNode; browserFeedback: ReactNode;
}) {
  const [workspace, showWorkspace] = useState<Workspace>('Tests');
  const [title, setTitle] = useState('');
  const [confirm, setConfirm] = useState('');
  const [localEdits, setLocalEdits] = useState<Record<string, ProjectEdits>>({});
  const [editorDrafts, setEditorDrafts] = useState<Record<string, string | undefined>>({});
  const [editorBuffers, setEditorBuffers] = useState<Record<string, EditorBuffer>>({});
  const [entryOpen, trackEntry] = useState(false);
  const {snapshot, execute, feedback, loading, pending, refresh, setStatus} = useProjectWorkspace();
  const library = snapshot?.library;
  const project = library?.projects.find(item => item.id === library.active);
  const captureOwner = recorder.testCapture;
  const captureDraft = snapshot?.drafts.recoverable.find(item => item.draft.id === captureOwner?.draft)?.draft;
  const captureTest = library?.projects.find(item => item.id === captureOwner?.project)?.tests.find(item => item.id === captureOwner?.test);
  const canStartRecording = recordingReady && !pending && !recorder.owner &&
    !['connecting', 'recording', 'paused'].includes(recorder.phase);
  const orphaned = snapshot?.drafts.recoverable.filter(item => !library?.projects.some(owner => owner.id === item.draft.project)) ?? [];
  const recoverable = (snapshot?.drafts.recoverable.filter(item => item.draft.project === project?.id).length ?? 0) + orphaned.length;
  const persistence = pending ? 'Saving…' : loading ? 'Loading projects…' : feedback?.error
    ? feedback.error.code === 'revision-conflict' ? 'Revision conflict'
      : feedback.error.code === 'persistence-failed' ? 'Save failed'
      : feedback.error.code === 'recovery-required' ? 'Recovery required' : 'Action needed'
    : project ? 'Saved · revision ' + library?.revision : library ? 'No project selected' : 'Projects unavailable';

  function navigate(next: Workspace) {
    showWorkspace(next);
    window.scrollTo(0, 0);
  }

  const change: ExecuteProject = async (command, message) => {
    if (entryOpen && ['select-project', 'create-project', 'import-project', 'duplicate-project', 'delete-project'].includes(command.kind)) {
      setStatus('Apply or cancel the open sequence entry before changing projects.');
      return;
    }
    const result = await execute(command, message);
    if (result) setConfirm('');
    return result;
  };
  const commit: Commit = async (candidate, message) =>
    !!await change({kind: 'replace-project', project: candidate.id, candidate}, message);
  const projectFields = <fieldset className="shell-form" disabled={!!pending || !library}>
    <label>Project name <input value={title} maxLength={100} onChange={event => setTitle(event.target.value)}/></label>
    <button disabled={!title.trim()} onClick={async () => {
      if (await change({kind: 'create-project', name: title}, 'Project created.')) navigate('Tests');
    }}>Create project</button>
    <label>Import automation project <input type="file" accept=".json" onChange={async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        if (file.size > projectLimit) throw Error('Choose a project JSON file under 4 MB.');
        await change({kind: 'import-project', backup: JSON.parse(await file.text())}, 'Project imported as an independent copy.');
      } catch (error) {setStatus(error instanceof Error ? error.message : String(error));}
    }}/></label>
    {project && <div className="shell-actions">
      <button disabled={!title.trim()} onClick={() => void change({kind: 'configure-project', project: project.id, changes: {name: title}}, 'Project renamed.')}>Rename project</button>
      <button onClick={() => void change({kind: 'duplicate-project', project: project.id, name: title}, 'Project duplicated.')}>Duplicate project</button>
      <button onClick={() => downloadJson(download, 'automation-project.json', {schemaVersion: 1, project})}>Export automation project</button>
      <button onClick={() => setConfirm(project.id)}>Delete project</button>
      {confirm === project.id && <div className="shell-card">
        <p>Delete {project.name} and its saved definitions?</p>
        <button onClick={() => void change({kind: 'delete-project', project: project.id}, 'Project deleted.')}>Confirm project deletion</button>
        <button onClick={() => setConfirm('')}>Cancel</button>
      </div>}
    </div>}
  </fieldset>;

  return <main className="project-shell" aria-label="Automation projects">
    <header className="project-header">
      <h1>Page Object Generator</h1>
      <label>Active project
        <select disabled={!!pending || !library} value={project?.id ?? ''} onChange={async event => {
          const active = event.target.value || undefined;
          if (await change({kind: 'select-project', project: active}, 'Project switched.')) navigate('Tests');
        }}>
          <option value="">Select a project</option>
          {library?.projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>
      <div className="shell-meta">
        <span role="status">{persistence}</span>
        {project && localEdits[project.id]?.definition?.dirty && <span>Unsaved project JSON</span>}
        {Boolean(recoverable) && <button onClick={() => navigate('Project')}>Recoverable drafts ({recoverable})</button>}
      </div>
      <nav aria-label="Workspaces" className="workspace-nav">
        {workspaces.map(item => <button key={item} aria-current={workspace === item ? 'page' : undefined}
          aria-controls={'workspace-' + item.toLowerCase()} onClick={() => navigate(item)}>{item}</button>)}
      </nav>
    </header>
    <RecordingContext library={library} project={project} recorder={recorder} capture={captureCheckpoint} continueCapture={continueCapture}
      testName={captureDraft?.metadata?.name ?? captureTest?.definition.name ??
        (captureDraft?.target.kind === 'new' ? captureDraft.target.name : undefined)}
      review={async () => {
        if (captureOwner) {
          if (entryOpen) {
            setStatus('Apply or cancel the open sequence entry before opening the recording test.');
            return;
          }
          if (project?.id !== captureOwner.project &&
              !await change({kind: 'select-project', project: captureOwner.project}, 'Recording project selected.')) return;
          setEditorDrafts(current => ({...current, [captureOwner.project]: captureOwner.draft}));
        } else window.requestAnimationFrame(openReview);
        navigate('Tests');
      }}/>
    <div className="browser-feedback">{browserFeedback}</div>
    {feedback && <div role={feedback.error ? 'alert' : 'status'} className={'shell-feedback' + (feedback.error ? ' is-error' : '')}>
      <span>{feedback.message}</span>
      {feedback.error?.diagnostics?.map((item, index) => <small key={index}>{item.message}</small>)}
      {feedback.error && <button onClick={() => void refresh()}>Reload projects</button>}
    </div>}
    {!project && library && <section className="shell-card" aria-label="Get started">
      <h2>Start with a project</h2>
      <p>Choose an existing project, create one, or import a project backup.</p>
      {projectFields}
    </section>}
    {project &&
      <ProjectEditor key={project.id} project={project} scan={scan} observeLocators={observeLocators} workflow={workflow} download={download} workspace={workspace}
        revision={snapshot!.library.revision} editorDraft={editorDrafts[project.id]} editorBuffers={editorBuffers} trackEntry={trackEntry}
        selectDraft={draft => {
          if (entryOpen && draft !== editorDrafts[project.id]) {
            setStatus('Apply or cancel the open sequence entry before opening another draft.');
            return;
          }
          setEditorDrafts(current => ({...current, [project.id]: draft}));
        }}
        saveEditorBuffer={(draft, buffer) => setEditorBuffers(current => {
          if (buffer) return {...current, [draft]: buffer};
          const next = {...current};
          delete next[draft];
          return next;
        })}
        projectFields={projectFields} inventory={snapshot!.drafts} orphaned={orphaned} refresh={refresh} navigate={navigate} busy={!!pending}
        edits={localEdits[project.id] ?? {}} updateEdits={patch => setLocalEdits(current =>
          ({...current, [project.id]: {...current[project.id], ...patch}}))}
        commit={commit} execute={change} setStatus={setStatus} recorder={recorder}
        canStartRecording={canStartRecording} startRecording={startRecording} startTestRecording={startTestRecording}
        captureProgress={captureCheckpoint.progress}/>}
    {!project && workspaces.map(item => <h2 key={item} id={'workspace-' + item.toLowerCase()} hidden={workspace !== item}>{item}</h2>)}
    <div data-workspace="Tests" hidden={workspace !== 'Tests'}>{testsTools}</div>
    <div data-workspace="Pages" hidden={workspace !== 'Pages'}>{pagesTools}</div>
    <div data-workspace="Project" hidden={workspace !== 'Project'}>
      {!project && snapshot && <DraftRecovery inventory={snapshot.drafts} orphaned={orphaned} refresh={refresh}/>}
      {projectTools}
    </div>
  </main>;
}

function ProjectEditor({project, scan, observeLocators, workflow, download, commit, execute, setStatus, recorder,
  workspace, projectFields, inventory, orphaned, navigate, busy, refresh, edits, updateEdits,
  revision, editorDraft, editorBuffers, selectDraft, saveEditorBuffer, trackEntry,
  canStartRecording, startRecording, startTestRecording, captureProgress}: {
  project: Project; scan: PageModel | null; observeLocators: ObserveLocators; workflow: Workflow; download: Transfer; commit: Commit; execute: ExecuteProject; setStatus: (message: string) => void;
  recorder: Recording; workspace: Workspace; projectFields: ReactNode;
  inventory: Parameters<typeof DraftRecovery>[0]['inventory']; navigate: (workspace: Workspace) => void; busy: boolean; refresh: () => void;
  orphaned: Parameters<typeof DraftRecovery>[0]['orphaned'];
  edits: ProjectEdits; updateEdits: (patch: Partial<ProjectEdits>) => void;
  revision: number; editorDraft?: string; editorBuffers: Readonly<Record<string, EditorBuffer>>;
  selectDraft: (draft?: string) => void; saveEditorBuffer: (draft: string, buffer?: EditorBuffer) => void;
  trackEntry: (open: boolean) => void;
  canStartRecording: boolean; startRecording: (project: string) => void; startTestRecording: (request: CaptureStart) => void;
  captureProgress: ReturnType<typeof useCaptureCheckpoint>['progress'];
}) {
  const [pageId, selectPage] = useState('');
  const [elementId, selectElement] = useState('');
  const [proposal, setProposal] = useState<{source: Workflow; project: Project;
    review: ReturnType<typeof recordingProposal>; assignments: Record<number, SavedTarget>; title: string}>();
  const activeRecording = ['connecting', 'recording', 'paused'].includes(recorder.phase) || recorder.advancing;
  const ownsRecording = !recorder.testCapture && recorder.owner === project.id;
  const canBindRecording = !activeRecording && (!recorder.owner || ownsRecording);
  const [workflowId, selectWorkflow] = useState('');
  const [workflowName, setWorkflowName] = useState('');
  const [assignments, setAssignments] = useState<{recording: Workflow; targets: Record<number, SavedTarget>}>();
  const targetAssignments = assignments?.recording === workflow ? assignments.targets : noAssignments;
  const [stepAction, setStepAction] = useState<RecordedAction>('click');
  const [parameter, setParameter] = useState('');
  const [editStep, setEditStep] = useState<number>();
  const [preview, setPreview] = useState<{project: Project; target: string; files: Record<string, string>}>();
  const [previewPath, setPreviewPath] = useState('');
  const [testId, selectTest] = useState('');
  const [assertionKind, setAssertionKind] = useState<'visible' | 'hidden' | 'text' | 'count' | 'title' | 'url'>('visible');
  const [expectation, setExpectation] = useState('');
  const [fromParameter, setFromParameter] = useState(false);
  const [testName, setTestName] = useState('');
  const [testFilter, setTestFilter] = useState('');
  const [suiteName, setSuiteName] = useState('');
  const [suiteId, selectSuite] = useState('');
  const [generationTarget, setGenerationTarget] = useState('');
  const page = project.pages.find(item => item.id === pageId);
  const savedWorkflow = project.workflows.find(item => item.id === workflowId);
  const suite = project.suites.find(item => item.id === suiteId);
  const element = page?.model.elements.find(item => item.id === elementId);
  const test = project.tests.find(item => item.id === testId);
  const selectedDataset = project.datasets.find(item => item.id === test?.dataset);
  const datasetEdit = edits.dataset && edits.dataset.id === selectedDataset?.id ? edits.dataset : undefined;
  const datasetChanged = datasetEdit && datasetEdit.original !== JSON.stringify(selectedDataset?.variants, null, 2);
  const draft = edits.definition?.text;
  const draftSource = edits.definition?.source;
  const latestPreview = preview?.project === project && preview.target === generationTarget ? preview.files : undefined;
  function generateSelection() {
    const selected = project.suites.find(item => item.id === generationTarget);
    const test = project.tests.find(item => item.id === generationTarget);
    return generateProject(project, selected ?? (test ? {name: test.definition.name, tests: [test.id]} :
      {name: project.name, tests: project.tests.map(item => item.id)}));
  }
  const requiresElement = !['title', 'url'].includes(assertionKind);
  const updateTest = (next: NonNullable<typeof test>, message: string) =>
    commit({...project, tests: project.tests.map(item => item.id === next.id ? next : item)}, message);
  const run = (action: () => void) => {
    try {action();} catch (error) {setStatus(error instanceof Error ? error.message : String(error));}
  };
  function updateWorkflow(next: SavedWorkflow, message: string) {
    void execute({kind: 'save-workflow', project: project.id, workflow: next}, message);
  }
  return <>
    <PageWorkspace project={project} scan={scan} download={download} execute={execute} setStatus={setStatus}
      visible={workspace === 'Pages'} busy={busy} pageId={pageId} elementId={elementId} selectPage={selectPage}
      selectElement={selectElement} openTest={id => {selectTest(id); navigate('Tests');}} observeLocators={observeLocators}/>
    <fieldset disabled={busy} hidden={workspace !== 'Tests'}><section data-workspace="Tests" id="workspace-tests" aria-label="Tests workspace">
    <h2>Tests</h2>
    {!project.tests.length && <p>Start a test draft, or create a test from a saved workflow.</p>}
    <h3>Test library</h3>
    <label>Saved test case <select value={test?.id ?? ''} onChange={event => selectTest(event.target.value)}>
      <option value="">Select test case</option>
      {project.tests.filter(item => item.id === testId || item.definition.name.toLowerCase().includes(testFilter.toLowerCase()))
        .map(item => <option key={item.id} value={item.id}>{item.definition.name}</option>)}
    </select></label>
    <IntegratedTestEditor project={project} selectedTest={test} revision={revision} checkpoints={inventory.recoverable}
      active={editorDraft} activate={selectDraft} buffers={editorBuffers} saveBuffer={saveEditorBuffer} refresh={refresh} trackEntry={trackEntry}
      canRecord={canStartRecording} startRecording={startTestRecording}
      liveCapture={recorder.testCapture?.id === captureProgress?.id && captureProgress?.terminal ? undefined : recorder.testCapture?.id}
      captureFinished={id => {if (recorder.testCapture?.id === id) recorder.clear();}}
      onCommit={id => {selectTest(id); setGenerationTarget(id); setStatus('Test draft committed.');}}
      openPage={(id, element) => {if (id) {selectPage(id); selectElement(element ?? '');} navigate('Pages');}}/>
    <div hidden={Boolean(editorDraft)} className="legacy-test-authoring">
    <h3>Workflow-based authoring</h3>
    <label>Test case name <input value={testName} maxLength={48} onChange={event => setTestName(event.target.value)}/></label>
    <button disabled={!savedWorkflow?.steps.length || !testName.trim()} onClick={async () => {
      const result = await execute({kind: 'create-test', project: project.id, workflow: workflowId, name: testName}, 'Test case saved.');
      const selected = result?.projects.find(item => item.id === project.id)?.tests.at(-1);
      if (selected) {
        selectTest(selected.id);
        setGenerationTarget(selected.id);
      }
    }}>Create test from selected workflow</button>
    {project.tests.length > 6 && <label>Filter saved tests <input value={testFilter}
      onChange={event => setTestFilter(event.target.value)}/></label>}
    {test && <>
      <div className="shell-card" aria-label="Selected test summary">
        <strong>{test.definition.name}</strong>
        <small>{testSequence(test).length} sequence entries · {selectedDataset?.variants.length ?? 0} variants</small>
        <small>Shared pages: {project.pages.filter(item => affectedTests(project, item.id).some(candidate => candidate.id === test.id))
          .map(item => item.name).join(', ') || 'None'}</small>
        <small>Workflows: {testWorkflowIds(test).map(key => project.workflows.find(item => item.id === key)?.name).join(', ') || 'None'}</small>
        {inventory.recoverable.some(item => item.draft.project === project.id && item.draft.target.test === test.id) &&
          <button onClick={() => navigate('Project')}>Inspect draft checkpoint</button>}
      </div>
      <button disabled={!testName.trim()} onClick={() => void execute({kind: 'update-test', project: project.id, test: test.id,
        changes: {definition: {...test.definition, name: identifier(testName)}}}, 'Test case renamed.')}>Rename saved test</button>
      <button disabled={project.suites.some(item => item.tests.includes(test.id))} onClick={() => void execute({kind: 'delete-test', project: project.id, test: test.id}, 'Test case deleted.')}>Delete saved test</button>
      <button disabled={!testName.trim()} onClick={async () => {
        const result = await execute({kind: 'duplicate-test', project: project.id, test: test.id, name: testName}, 'Test case duplicated.');
        const selected = result?.projects.find(item => item.id === project.id)?.tests.at(-1);
        if (selected) selectTest(selected.id);
      }}>Duplicate saved test</button>
      <label>Test dataset <select value={test.dataset} onChange={event => void execute({
        kind: 'update-test', project: project.id, test: test.id, changes: {dataset: event.target.value}}, 'Test dataset assigned.')}>
        {project.datasets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button onClick={() => {
        if (!selectedDataset) return;
        const text = JSON.stringify(selectedDataset.variants, null, 2);
        updateEdits({dataset: {id: selectedDataset.id, text, original: text}});
      }}>Edit dataset variants</button>
      {datasetEdit && <label>Dataset variants JSON <textarea value={datasetEdit.text} maxLength={50000}
        onChange={event => updateEdits({dataset: {...datasetEdit, text: event.target.value}})}/></label>}
      {datasetChanged && <p>The saved dataset changed. Copy your edits before reopening the variants.</p>}
      {datasetEdit && <button disabled={datasetChanged} onClick={() => run(() => {
        const variants = JSON.parse(datasetEdit.text);
        void commit({...project, datasets: project.datasets.map(item => item.id === datasetEdit.id ? {...item, variants} : item)},
          'Dataset variants saved.').then(saved => {if (saved) updateEdits({dataset: undefined});});
      })}>Save dataset variants</button>}
      <label>Test assertion <select value={assertionKind} onChange={event => setAssertionKind(event.target.value as typeof assertionKind)}>
        {(['visible', 'hidden', 'text', 'count', 'title', 'url'] as const).map(kind => <option key={kind}>{kind}</option>)}
      </select></label>
      {assertionKind === 'text' && <label><input type="checkbox" checked={fromParameter}
        onChange={event => setFromParameter(event.target.checked)}/> Compare to a workflow parameter</label>}
      {['count', 'text', 'title', 'url'].includes(assertionKind) && <label>
         {assertionKind === 'count' ? 'Expected element count' : assertionKind === 'text' && fromParameter
          ? 'Expected workflow parameter' : 'Expected value environment variable'}
        <input value={expectation} maxLength={64} onChange={event => setExpectation(event.target.value)}/>
      </label>}
      <button disabled={requiresElement && (!page || !element)} onClick={() => {
        const target = {page: page?.id ?? '', element: element?.id ?? ''};
        const check = assertionKind === 'title' || assertionKind === 'url' ? {kind: assertionKind, variable: expectation}
          : assertionKind === 'count' ? {...target, kind: assertionKind, count: expectation.trim() ? Number(expectation) : NaN}
          : assertionKind === 'text' ? {...target, kind: assertionKind, ...(fromParameter ? {parameter: expectation} : {variable: expectation})}
          : {...target, kind: assertionKind};
        const next = test.sequence ? {...test, sequence: [...test.sequence, {id: newArtifactId(), kind: 'assertion' as const, assertion: check}]}
          : {...test, assertions: [...(test.assertions ?? []), check]};
        void updateTest(next, 'Test assertion saved.');
      }}>Add test assertion</button>
      <ol>{testSequence(test).filter(step => step.kind === 'assertion').map(({id, assertion}, index) => <li key={id}>
        {assertion.kind} {'element' in assertion && project.pages.find(item => item.id === assertion.page)?.model.elements
          .find(item => item.id === assertion.element)?.name}
        <button aria-label={`Remove test assertion ${index + 1}`} onClick={() => {
          const next = test.sequence ? {...test, sequence: test.sequence.filter(step => step.id !== id)}
            : {...test, assertions: test.assertions?.filter((_, position) => position !== index)};
          void updateTest(next, 'Test assertion removed.');
        }}>Remove</button>
      </li>)}</ol>
    </>}
    </div>
    <label>Test suite name <input value={suiteName} maxLength={48} onChange={event => setSuiteName(event.target.value)}/></label>
    <button disabled={!suiteName.trim()} onClick={() => {
      const next = {id: newArtifactId(), name: suiteName, tests: []};
      selectSuite(next.id);
      void commit({...project, suites: [...project.suites, next]}, 'Test suite created.');
    }}>Create test suite</button>
    <label>Saved test suite <select value={suiteId} onChange={event => selectSuite(event.target.value)}>
      <option value="">Select suite</option>
      {project.suites.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    {suite && <fieldset><legend>Suite test cases</legend>{project.tests.map(test => <label key={test.id}>
      <input type="checkbox" checked={suite.tests.includes(test.id)} onChange={event => void commit({...project,
        suites: project.suites.map(item => item.id !== suite.id ? item : {...item, tests: event.target.checked
          ? [...item.tests, test.id] : item.tests.filter(key => key !== test.id)})}, 'Suite membership saved.')}/>
      {test.definition.name}
    </label>)}</fieldset>}
    <label>Python generation profile <select aria-label="Project Python profile" value={project.profile.id}
      onChange={event => {
        const profile = generationProfiles.find(item => item.id === event.target.value);
        if (profile) void execute({kind: 'configure-project', project: project.id, changes: {profile}}, 'Project generation profile saved.');
      }}>
      {!generationProfiles.some(item => item.id === project.profile.id) && <option value={project.profile.id}>{project.profile.name}</option>}
      {generationProfiles.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <label>Generate test or suite <select value={generationTarget} onChange={event => setGenerationTarget(event.target.value)}>
      <option value="">Complete project</option>
      {project.tests.map(item => <option key={item.id} value={item.id}>{item.definition.name}</option>)}
      {project.suites.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <button disabled={!project.tests.length} onClick={() => run(() => {
      const files = generateSelection();
      setPreview({project, target: generationTarget, files});
      setPreviewPath(Object.keys(files).find(path => path.startsWith('tests/test_')) ?? 'README.md');
      setStatus('Automation preview generated.');
    })}>Preview pytest automation</button>
    <button disabled={!project.tests.length} onClick={() => run(() => {
      download('automation-project.zip', pytestPackageZip(latestPreview ?? generateSelection()));
      setStatus('Automation package generated.');
    })}>Export pytest automation</button>
    {latestPreview && <>
      <label>Generated automation file <select value={previewPath} onChange={event => setPreviewPath(event.target.value)}>
        {Object.keys(latestPreview).sort().map(path => <option key={path}>{path}</option>)}
      </select></label>
      <textarea aria-label="Generated automation preview" value={latestPreview[previewPath]} readOnly/>
    </>}
    <h3 id="reusable-workflows" tabIndex={-1}>Reusable workflows</h3>
    <button disabled={!canStartRecording} onClick={() => startRecording(project.id)}>Start project recording</button>
    {recorder.owner && !recorder.testCapture && !ownsRecording && <p>Open the project that owns the recording to save its reviewed changes.</p>}
    <label>Workflow name <input value={workflowName} maxLength={100} onChange={event => setWorkflowName(event.target.value)}/></label>
    <button disabled={!workflowName.trim()} onClick={() => {
      const next = {id: newArtifactId(), name: workflowName, steps: []};
      selectWorkflow(next.id);
      updateWorkflow(next, 'Workflow created.');
    }}>Create workflow</button>
    <button disabled={!!recorder.owner || !canBindRecording || !workflowName.trim() || !workflow.steps.length} onClick={() => run(() => {
      const next = bindRecording(project, workflow, workflowName, targetAssignments);
      selectWorkflow(next.id);
      updateWorkflow(next, 'Recording saved with page object references.');
    })}>Save reviewed recording as workflow</button>
    {ownsRecording && <button disabled={!canBindRecording || !workflowName.trim() || !workflow.steps.length}
      onClick={() => run(() => {
        const reviewed = recordingProposal(project, workflow, workflowName, targetAssignments);
        setProposal({source: workflow, project, review: reviewed, assignments: targetAssignments, title: workflowName});
        setStatus('Review the proposed library changes before saving.');
      })}>Review recorded library changes</button>}
    {proposal?.source === workflow && proposal.project === project && proposal.assignments === targetAssignments && proposal.title === workflowName && ownsRecording &&
      <section aria-label="Proposed recording library changes">
        <p>{proposal.review.changes.length ? 'Proposed page and element additions' : 'All recorded targets reuse saved elements'}</p>
        <ul>{proposal.review.changes.map(change => <li key={change.page + change.route}>
          {change.added ? 'New page ' : 'Add to '}{change.page} · {change.route} · {change.elements.join(', ')}
        </li>)}</ul>
        <button disabled={!canBindRecording} onClick={async () => {
          const review = proposal.review;
          if (await commit(review.project, 'Recording and reviewed library changes saved.')) {
            selectWorkflow(review.workflow.id);
            recorder.clear();
          }
        }}>Accept changes and save reusable workflow</button>
      </section>}
    {workflow.steps.length > 0 && <details>
      <summary>Review recording targets</summary>
      {workflow.steps.map((step, index) => {
        if (step.action === 'navigation') return null;
        const matches = recordingTargets(project, step);
        const current = targetAssignments[index] ?? (matches.length === 1 ? matches[0] : undefined);
        return <label key={index}>Recorded step {index + 1} · {step.action} · {matches.length} matches
          <select value={current ? current.page + '/' + current.element : ''} onChange={event => {
            const targets = {...targetAssignments};
            const [page, element] = event.target.value.split('/');
            if (page && element) targets[index] = {page, element};
            else delete targets[index];
            setAssignments({recording: workflow, targets});
          }}>
            <option value="">Choose saved target</option>
            {project.pages.map(item => <optgroup key={item.id} label={item.name}>
              {item.model.elements.map(target => <option key={target.id} value={item.id + '/' + target.id}>{target.name}</option>)}
            </optgroup>)}
          </select>
        </label>;
      })}
    </details>}
    <label>Saved workflow <select value={savedWorkflow?.id ?? ''} onChange={event => {selectWorkflow(event.target.value); setEditStep(undefined);}}>
      <option value="">Select workflow</option>
      {project.workflows.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    {savedWorkflow && <>
      <button disabled={!workflowName.trim()} onClick={() => updateWorkflow({...savedWorkflow, name: workflowName},
        'Workflow renamed.')}>Rename saved workflow</button>
      <button disabled={!savedWorkflow.steps.length} onClick={() => run(() => {
        const code = generate(workflowModel(resolveWorkflow(project, savedWorkflow)), 'browser', project.profile);
        download('automation_workflow.py', new Blob([code], {type: 'text/plain'}));
      })}>Export saved workflow Python</button>
      <button disabled={project.tests.some(item => testWorkflowIds(item).includes(savedWorkflow.id))}
        onClick={() => void execute({kind: 'delete-workflow', project: project.id, workflow: savedWorkflow.id}, 'Workflow deleted.')}>Delete saved workflow</button>
      <label>Step action <select value={stepAction} onChange={event => setStepAction(event.target.value as RecordedAction)}>
        {(['click', 'dblclick', 'fill', 'clear', 'check', 'uncheck', 'select', 'upload', 'download', 'assert', 'key'] as const)
          .map(action => <option key={action}>{action}</option>)}
      </select></label>
      <label>Step parameter <input value={parameter} onChange={event => setParameter(event.target.value)} maxLength={48}/></label>
      <p className="target-context">{page && element ? 'Target: ' + page.name + ' ? ' + element.name : 'Choose a saved page and element to use as the target.'}
        {' '}<button onClick={() => navigate('Pages')}>Choose target on Pages</button>
      </p>
      <button disabled={!page || !element} onClick={() => {
        const next = {action: stepAction, page: page!.id, element: element!.id,
          ...(['fill', 'select', 'upload'].includes(stepAction) && parameter ? {parameter} : {}),
          ...(stepAction === 'key' ? {key: 'Enter' as const} : {})};
        const steps = [...savedWorkflow.steps];
        if (editStep === undefined) steps.push(next);
        else steps[editStep] = next;
        updateWorkflow({...savedWorkflow, steps}, editStep === undefined ? 'Workflow step added.' : 'Workflow step updated.');
        setEditStep(undefined);
      }}>{editStep === undefined ? 'Add step using saved element' : 'Update selected workflow step'}</button>
      {editStep !== undefined && <button onClick={() => setEditStep(undefined)}>Cancel step edit</button>}
      <ol>{savedWorkflow.steps.map((step, index) => <li key={index}>
        {step.action}{'page' in step && ` · ${project.pages.find(item => item.id === step.page)?.name} · ${
          project.pages.find(item => item.id === step.page)?.model.elements.find(item => item.id === step.element)?.name}`}
        {'page' in step && <button aria-label={`Edit workflow step ${index + 1}`} onClick={() => {
          selectPage(step.page);
          selectElement(step.element);
          setStepAction(step.action);
          setParameter(step.parameter ?? '');
          setEditStep(index);
        }}>Edit</button>}
        <button disabled={index === 0 || editStep !== undefined} aria-label={`Move workflow step ${index + 1} up`} onClick={() => {
          const steps = [...savedWorkflow.steps];
          [steps[index - 1], steps[index]] = [steps[index], steps[index - 1]];
          updateWorkflow({...savedWorkflow, steps}, 'Workflow step moved.');
        }}>↑</button>
        <button disabled={editStep !== undefined} aria-label={`Remove workflow step ${index + 1}`} onClick={() => updateWorkflow({...savedWorkflow,
          steps: savedWorkflow.steps.filter((_, position) => position !== index)}, 'Workflow step removed.')}>Remove</button>
      </li>)}</ol>
    </>}
    </section></fieldset>
    <fieldset disabled={busy} hidden={workspace !== 'Project'}><section data-workspace="Project" id="workspace-project" aria-label="Project workspace">
    <h2>Project</h2>
    {projectFields}
    <dl className="shell-facts">
      <dt>Tests</dt><dd>{project.tests.length}</dd>
      <dt>Shared pages</dt><dd>{project.pages.length}</dd>
      <dt>Elements</dt><dd>{project.pages.reduce((count, page) => count + page.model.elements.length, 0)}</dd>
      <dt>Workflows</dt><dd>{project.workflows.length}</dd>
      <dt>Datasets</dt><dd>{project.datasets.length}</dd>
    </dl>
    <div className="shell-actions">
      <button onClick={() => {
        navigate('Tests');
        window.requestAnimationFrame(() => document.getElementById('reusable-workflows')?.focus());
      }}>Open reusable workflows</button>
      <button onClick={() => navigate('Tests')}>Open test suites and output</button>
      <button onClick={() => navigate('Pages')}>Open inspection and page generation tools</button>
    </div>
    <DraftRecovery project={project} inventory={inventory} orphaned={orphaned} refresh={refresh}
      resume={id => {selectDraft(id); navigate('Tests');}}/>
    <details>
      <summary>Edit project definitions as JSON</summary>
      <button onClick={() => updateEdits({definition: {text: JSON.stringify(project, null, 2), source: project, dirty: false}})}>Open project definitions</button>
      <label>Project definition JSON <textarea aria-label="Project definition JSON" value={draft ?? ''} maxLength={projectLimit} onChange={event =>
        updateEdits({definition: {text: event.target.value, source: draftSource ?? project, dirty: true}})}/></label>
      <button disabled={!draft || draftSource !== project} onClick={() => run(() => {
        if (!draft) return;
        const edited: Project = JSON.parse(draft);
        if (edited.id !== project.id) throw Error('The project identifier cannot be changed in the editor.');
        void commit(edited, 'Project definitions saved.').then(saved => {if (saved) updateEdits({definition: undefined});});
      })}>Apply project definitions</button>
      {draft && draftSource !== project && <p>The saved project changed. Copy any unsaved edits before reopening the definitions.</p>}
    </details>
    </section></fieldset>
  </>;
}

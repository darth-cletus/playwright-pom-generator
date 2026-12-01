import {useEffect, useState} from 'react';
import {generationProfiles} from '../core/generation-profile';
import {serializePage, type PageModel} from '../core/model';
import {affectedTests, bindRecording, emptyLibrary, generateProject, newArtifactId, newProject, newProjectTest,
  pageDependents, pageMatchesUrl, projectLimit, projectStorageKey, readLibrary, readProject, recordingProposal, recordingTargets, resolveWorkflow, savePageSnapshot, updateSavedElement,
  type Project, type ProjectLibrary, type SavedTarget, type SavedWorkflow} from '../core/project';
import {generate} from '../core/python';
import {identifier} from '../core/python-names';
import {pytestPackageZip} from '../core/python-package';
import {readPageModel} from '../core/review';
import {workflowModel, type RecordedAction, type Workflow} from '../core/workflow';

import type {useWorkflow} from './workflow';

type Recording = ReturnType<typeof useWorkflow>;
type Transfer = (name: string, data: Blob) => void;
const noAssignments: Record<number, SavedTarget> = {};
type Commit = (next: Project, message: string) => Promise<boolean>;

function downloadJson(download: Transfer, file: string, value: unknown) {
  download(file, new Blob([JSON.stringify(value, null, 2)], {type: 'application/json'}));
}
async function loadLibrary() {
  const result = await chrome.storage.local.get(projectStorageKey);
  return result[projectStorageKey] === undefined ? emptyLibrary : readLibrary(result[projectStorageKey]);
}

export function Projects({scan, workflow, download, recorder, startRecording}: {
  scan: PageModel | null; workflow: Workflow; download: Transfer; recorder: Recording; startRecording: (project: string) => void;
}) {
  const [library, setLibrary] = useState<ProjectLibrary>();
  const [title, setTitle] = useState('');
  const [confirm, setConfirm] = useState('');
  const [status, setStatus] = useState('');
  const [busy, setBusy] = useState(false);
  const project = library?.projects.find(item => item.id === library.active);

  useEffect(() => {
    let disposed = false;
    function receive(value: ProjectLibrary) {
      if (!disposed) setLibrary(current => !current || value.revision >= current.revision ? value : current);
    }
    function announce(error: unknown) {
      if (!disposed) setStatus(error instanceof Error ? error.message : String(error));
    }
    function changed(changes: Record<string, chrome.storage.StorageChange>, area: string) {
      if (area !== 'local' || !changes[projectStorageKey]) return;
      try {receive(readLibrary(changes[projectStorageKey].newValue ?? emptyLibrary));}
      catch (error) {announce(error);}
    }
    chrome.storage.onChanged.addListener(changed);
    void loadLibrary().then(receive, announce);
    return () => {disposed = true; chrome.storage.onChanged.removeListener(changed);};
  }, []);

  async function change(edit: (current: ProjectLibrary) => ProjectLibrary, message: string) {
    if (!library) return false;
    setBusy(true);
    try {
      await navigator.locks.request(projectStorageKey, async () => {
        const current = await loadLibrary();
        if (current.revision !== library.revision) {
          setLibrary(current);
          throw Error('The project library changed in another panel. Review the current project and try again.');
        }
        const next = readLibrary({...edit(current), revision: current.revision + 1});
        await chrome.storage.local.set({[projectStorageKey]: next});
        setLibrary(next);
      });
      setStatus(message);
      setConfirm('');
      return true;
    } catch (error) {
      setStatus(error instanceof Error ? error.message : String(error));
      return false;
    } finally {setBusy(false);}
  }
  function add(next: Project, message: string) {
    return change(current => ({...current, active: next.id, projects: [...current.projects, next]}), message);
  }
  const commit: Commit = (next, message) => change(current => ({...current,
    projects: current.projects.map(item => item.id === next.id ? next : item)}), message);

  return <details>
    <summary>Automation projects</summary>
    <p role="status">{status || (library ? '' : 'Loading local projects…')}</p>
    <fieldset disabled={busy || !library}>
      <label>Project name <input value={title} maxLength={100} onChange={event => setTitle(event.target.value)}/></label>
      <button disabled={!title.trim()} onClick={() => void add(newProject(title), 'Project created.')}>Create project</button>
      <label>Active project <select value={project?.id ?? ''} onChange={event => {
        const active = event.target.value || undefined;
        void change(current => ({...current, active}), 'Project switched.');
      }}>
        <option value="">Select a project</option>
        {library?.projects.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Import automation project <input type="file" accept=".json" onChange={async event => {
        const file = event.target.files?.[0];
        event.target.value = '';
        if (!file) return;
        try {
          if (file.size > projectLimit) throw Error('Choose a project JSON file under 4 MB.');
          const data = JSON.parse(await file.text());
          if (data.schemaVersion !== 1) throw Error('Unsupported project export version.');
          const next = readProject(data.project);
          await add({...next, id: newArtifactId()}, 'Project imported as an independent copy.');
        } catch (error) {setStatus(error instanceof Error ? error.message : String(error));}
      }}/></label>
      {project && <>
        <button disabled={!title.trim()} onClick={() => void commit({...project, name: title}, 'Project renamed.')}>Rename project</button>
        <button onClick={() => void add({...project, id: newArtifactId(), name: title.trim() || project.name}, 'Project duplicated.')}>Duplicate project</button>
        <button onClick={() => downloadJson(download, 'automation-project.json', {schemaVersion: 1, project})}>Export automation project</button>
        <button onClick={() => setConfirm(project.id)}>Delete project</button>
        {confirm === project.id && <div>
          <p>Delete {project.name} and its saved definitions?</p>
          <button onClick={() => void change(current => ({...current, active: undefined,
            projects: current.projects.filter(item => item.id !== project.id)}), 'Project deleted.')}>Confirm project deletion</button>
          <button onClick={() => setConfirm('')}>Cancel</button>
        </div>}
      </>}
    </fieldset>
    {project && <fieldset disabled={busy}>
      <ProjectEditor key={project.id} project={project} scan={scan} workflow={workflow} download={download}
        commit={commit} setStatus={setStatus} recorder={recorder} startRecording={startRecording}/>
    </fieldset>}
  </details>;
}

function ProjectEditor({project, scan, workflow, download, commit, setStatus, recorder, startRecording}: {
  project: Project; scan: PageModel | null; workflow: Workflow; download: Transfer; commit: Commit; setStatus: (message: string) => void;
  recorder: Recording; startRecording: (project: string) => void;
}) {
  const [pageId, selectPage] = useState('');
  const [pageName, setPageName] = useState('');
  const [pattern, setPattern] = useState('');
  const [filter, setFilter] = useState('');
  const [elementId, selectElement] = useState('');
  const [elementName, setElementName] = useState('');
  const [scanElement, setScanElement] = useState('');
  const [proposal, setProposal] = useState<{source: Workflow; project: Project;
    review: ReturnType<typeof recordingProposal>; assignments: Record<number, SavedTarget>; title: string}>();
  const activeRecording = ['connecting', 'recording', 'paused'].includes(recorder.phase) || recorder.advancing;
  const ownsRecording = recorder.owner === project.id;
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
  const [dataJson, setDataJson] = useState('');
  const [datasetId, setDatasetId] = useState('');
  const [assertionKind, setAssertionKind] = useState<'visible' | 'hidden' | 'text' | 'count' | 'title' | 'url'>('visible');
  const [expectation, setExpectation] = useState('');
  const [fromParameter, setFromParameter] = useState(false);
  const [testName, setTestName] = useState('');
  const [suiteName, setSuiteName] = useState('');
  const [suiteId, selectSuite] = useState('');
  const [generationTarget, setGenerationTarget] = useState('');
  const [draft, setDraft] = useState('');
  const [draftSource, setDraftSource] = useState<Project>();
  const page = project.pages.find(item => item.id === pageId);
  const savedWorkflow = project.workflows.find(item => item.id === workflowId);
  const suite = project.suites.find(item => item.id === suiteId);
  const element = page?.model.elements.find(item => item.id === elementId);
  const scanned = scan?.elements.find(item => item.id === scanElement);
  const affected = page ? pageDependents(project, page.id) : [];
  const dependentTests = page ? affectedTests(project, page.id) : [];
  const test = project.tests.find(item => item.id === testId);
  const selectedDataset = project.datasets.find(item => item.id === test?.dataset);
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
  function updatePage(next: NonNullable<typeof page>, message: string) {
    void commit({...project, pages: project.pages.map(item => item.id === next.id ? next : item)}, message);
  }
  function updateWorkflow(next: SavedWorkflow, message: string) {
    void commit({...project, workflows: project.workflows.map(item => item.id === next.id ? next : item)}, message);
  }
  function addPage(next: NonNullable<typeof page>) {
    selectPage(next.id);
    setPattern(next.routePattern ?? '');
    selectElement('');
    void commit({...project, pages: [...project.pages, next]}, 'Page object saved.');
  }
  return <>
    <h2>{project.name}</h2>
    <h3>Page object library</h3>
    <label>Page object name <input value={pageName} maxLength={100} onChange={event => setPageName(event.target.value)}/></label>
    <button disabled={!scan || !pageName.trim()} onClick={() => run(() => addPage(savePageSnapshot(pageName, scan!)))}>Save current scan as new page object</button>
    <label>Filter saved pages <input value={filter} onChange={event => setFilter(event.target.value)}/></label>
    <label>Saved page object <select value={pageId} onChange={event => {
      selectPage(event.target.value);
      setPattern(project.pages.find(item => item.id === event.target.value)?.routePattern ?? '');
      selectElement('');
    }}>
      <option value="">Select saved page</option>
      {project.pages.filter(item => item.id === pageId || item.name.toLowerCase().includes(filter.toLowerCase()))
        .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <label>Import page object JSON <input type="file" accept=".json" onChange={async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        if (file.size > 1_000_000) throw Error('Choose a page object JSON file under 1 MB.');
        const model = readPageModel(await file.text());
        addPage(savePageSnapshot(pageName.trim() || model.className, model));
      } catch (error) {setStatus(error instanceof Error ? error.message : String(error));}
    }}/></label>
    {scan && project.pages.some(item => pageMatchesUrl(item, scan.url)) && <p>
      Saved pages for this URL {project.pages.filter(item => pageMatchesUrl(item, scan.url)).map(item => item.name).join(', ')}
    </p>}
    {page && <>
      <p>{page.name} · {page.model.elements.length} elements</p>
      <button disabled={!pageName.trim()} onClick={() => updatePage({...page, name: pageName}, 'Page object renamed.')}>Rename saved page</button>
      <button onClick={() => run(() => addPage(savePageSnapshot(pageName.trim() || page.name, page.model)))}>Duplicate saved page</button>
      <button onClick={() => run(() => download('page-object.json', new Blob([serializePage(page.model)], {type: 'application/json'})))}>Export saved page JSON</button>
      <button onClick={() => run(() => download('page_object.py', new Blob([generate(page.model, 'browser', project.profile)], {type: 'text/plain'})))}>Export saved page Python</button>
      <button disabled={affected.length > 0 || dependentTests.length > 0} onClick={() => void commit({...project,
        pages: project.pages.filter(item => item.id !== page.id)}, 'Page object deleted.')}>Delete saved page</button>
      {affected.length > 0 && <p>Referenced by {affected.map(item => item.name).join(', ')}.</p>}
      {dependentTests.length > 0 && <>
        <p>Used by {dependentTests.map(item => item.definition.name).join(', ')}.</p>
        <button onClick={() => run(() => {
          download('affected-automation.zip', pytestPackageZip(generateProject(project,
            {name: 'affected_automation', tests: dependentTests.map(item => item.id)})));
          setStatus('Affected automation package generated.');
        })}>Export affected automation</button>
      </>}
      <label>Saved element <select value={elementId} onChange={event => selectElement(event.target.value)}>
        <option value="">Select element</option>
        {page.model.elements.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Scanned replacement element <select value={scanElement} onChange={event => setScanElement(event.target.value)}>
        <option value="">Select scanned element</option>
        {scan?.elements.filter(item => !item.stale).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button disabled={!element || !scanned} onClick={() => run(() =>
        updatePage(updateSavedElement(page, element!.id, scanned!), 'Saved element locator updated.'))}>Update saved element locator</button>
      <label>Saved element name <input value={elementName} onChange={event => setElementName(event.target.value)} maxLength={100}/></label>
      <button disabled={!element || !elementName.trim()} onClick={() => updatePage({...page, model: {...page.model,
        elements: page.model.elements.map(item => item.id === elementId ? {...item, name: elementName} : item)}}, 'Saved element renamed.')}>Rename saved element</button>
      <button disabled={!element || pageDependents(project, page.id, elementId).length > 0 || affectedTests(project, page.id, elementId).length > 0} onClick={() => updatePage({...page,
        model: {...page.model, elements: page.model.elements.filter(item => item.id !== elementId)}}, 'Saved element removed.')}>Remove saved element</button>
      <button disabled={!scan?.elements.some(item => item.selected && !item.stale)} onClick={() => run(() => {
        const saved = savePageSnapshot(page.name, scan!);
        updatePage({...page, model: {...page.model, elements: [...page.model.elements, ...saved.model.elements]}},
          'Selected scanned elements added.');
      })}>Add selected scanned elements</button>
    </>}
    <h3>Reusable workflows</h3>
    <button disabled={activeRecording || !!recorder.owner} onClick={() => startRecording(project.id)}>Start project recording</button>
    {recorder.owner && !ownsRecording && <p>The recording belongs to another project. Open that project to review it.</p>}
    {ownsRecording && <>
      <p role="status">Project recording {recorder.phase} · {workflow.steps.length} steps</p>
      {recorder.message && <p role="status">{recorder.message}</p>}
      {recorder.phase === 'recording' && <button onClick={() => recorder.send('pause')}>Pause project recording</button>}
      {recorder.phase === 'recording' && !recorder.popupAttached && <button disabled={recorder.advancing}
        onClick={() => void recorder.attachPopup()}>Attach newly opened popup</button>}
      {recorder.popupAttached && <button disabled={recorder.advancing}
        onClick={() => void recorder.closePopup()}>Close recorded popup and return</button>}
      {recorder.phase === 'paused' && <button onClick={() => recorder.send('resume')}>Resume project recording</button>}
      {(activeRecording || recorder.phase === 'interrupted') &&
        <button onClick={() => recorder.send('stop')}>Stop project recording</button>}
      {!activeRecording && <button onClick={() => {recorder.clear(); setProposal(undefined);}}>Discard project recording</button>}
      {!activeRecording && <p>Open Record workflow to approve targets and name input parameters.</p>}
    </>}
    <label>Workflow name <input value={workflowName} maxLength={100} onChange={event => setWorkflowName(event.target.value)}/></label>
    <button disabled={!workflowName.trim()} onClick={() => {
      const next = {id: newArtifactId(), name: workflowName, steps: []};
      selectWorkflow(next.id);
      void commit({...project, workflows: [...project.workflows, next]}, 'Workflow created.');
    }}>Create workflow</button>
    <button disabled={!!recorder.owner || !canBindRecording || !workflowName.trim() || !workflow.steps.length} onClick={() => run(() => {
      const next = bindRecording(project, workflow, workflowName, targetAssignments);
      selectWorkflow(next.id);
      void commit({...project, workflows: [...project.workflows, next]}, 'Recording saved with page object references.');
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
    <label>Saved workflow <select value={workflowId} onChange={event => {selectWorkflow(event.target.value); setEditStep(undefined);}}>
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
      <button disabled={project.tests.some(item => item.workflow === savedWorkflow.id || item.additionalWorkflows?.includes(savedWorkflow.id))}
        onClick={() => void commit({...project, workflows: project.workflows.filter(item => item.id !== savedWorkflow.id)},
          'Workflow deleted.')}>Delete saved workflow</button>
      <label>Step action <select value={stepAction} onChange={event => setStepAction(event.target.value as RecordedAction)}>
        {(['click', 'dblclick', 'fill', 'clear', 'check', 'uncheck', 'select', 'upload', 'download', 'assert', 'key'] as const)
          .map(action => <option key={action}>{action}</option>)}
      </select></label>
      <label>Step parameter <input value={parameter} onChange={event => setParameter(event.target.value)} maxLength={48}/></label>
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
          setPattern(project.pages.find(item => item.id === step.page)?.routePattern ?? '');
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
    <h3>Tests and suites</h3>
    <label>Test case name <input value={testName} maxLength={48} onChange={event => setTestName(event.target.value)}/></label>
    <button disabled={!savedWorkflow?.steps.length || !testName.trim()} onClick={() => run(() => {
      const {test, dataset} = newProjectTest(project, workflowId, testName);
      selectTest(test.id);
      setGenerationTarget(test.id);
      void commit({...project, tests: [...project.tests, test], datasets: [...project.datasets, dataset]}, 'Test case saved.');
    })}>Create test from selected workflow</button>
    <label>Saved test case <select value={testId} onChange={event => selectTest(event.target.value)}>
      <option value="">Select test case</option>
      {project.tests.map(item => <option key={item.id} value={item.id}>{item.definition.name}</option>)}
    </select></label>
    {test && <>
      <button disabled={!testName.trim()} onClick={() => void updateTest({...test,
        definition: {...test.definition, name: identifier(testName)}}, 'Test case renamed.')}>Rename saved test</button>
      <button disabled={project.suites.some(item => item.tests.includes(test.id))} onClick={() => void commit({...project,
        tests: project.tests.filter(item => item.id !== test.id)}, 'Test case deleted.')}>Delete saved test</button>
      <button disabled={!testName.trim()} onClick={() => run(() => {
        const next = {...test, id: newArtifactId(), definition: {...test.definition, name: identifier(testName)}};
        if (project.tests.some(item => item.definition.name === next.definition.name)) throw Error('Choose a distinct test case name.');
        selectTest(next.id);
        void commit({...project, tests: [...project.tests, next]}, 'Test case duplicated.');
      })}>Duplicate saved test</button>
      <label>Test dataset <select value={test.dataset} onChange={event => void updateTest({...test,
        dataset: event.target.value}, 'Test dataset assigned.')}>
        {project.datasets.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button onClick={() => {
        setDataJson(JSON.stringify(selectedDataset?.variants, null, 2));
        setDatasetId(selectedDataset?.id ?? '');
      }}>Edit dataset variants</button>
      {datasetId === selectedDataset?.id && <label>Dataset variants JSON <textarea value={dataJson} maxLength={50000}
        onChange={event => setDataJson(event.target.value)}/></label>}
      {datasetId === selectedDataset?.id && <button onClick={() => run(() => {
        const variants = JSON.parse(dataJson);
        void commit({...project, datasets: project.datasets.map(item => item.id === datasetId ? {...item, variants} : item)},
          'Dataset variants saved.');
        setDatasetId('');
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
        void updateTest({...test, assertions: [...(test.assertions ?? []), check]}, 'Test assertion saved.');
      }}>Add test assertion</button>
      <ol>{test.assertions?.map((assertion, index) => <li key={index}>
        {assertion.kind} {'element' in assertion && project.pages.find(item => item.id === assertion.page)?.model.elements
          .find(item => item.id === assertion.element)?.name}
        <button aria-label={`Remove test assertion ${index + 1}`} onClick={() => void updateTest({...test,
          assertions: test.assertions?.filter((_, position) => position !== index)}, 'Test assertion removed.')}>Remove</button>
      </li>)}</ol>
    </>}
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
        if (profile) void commit({...project, profile}, 'Project generation profile saved.');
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
    <details>
      <summary>Edit project definitions as JSON</summary>
      <button onClick={() => {setDraft(JSON.stringify(project, null, 2)); setDraftSource(project);}}>Open project definitions</button>
      <label>Project definition JSON <textarea value={draft} maxLength={projectLimit} onChange={event => setDraft(event.target.value)}/></label>
      <button disabled={!draft || draftSource !== project} onClick={() => run(() => {
        const edited = readProject(JSON.parse(draft));
        if (edited.id !== project.id) throw Error('The project identifier cannot be changed in the editor.');
        void commit(edited, 'Project definitions saved.');
      })}>Apply project definitions</button>
      {draft && draftSource !== project && <p>The saved project changed. Copy any unsaved edits before reopening the definitions.</p>}
    </details>
  </>;
}

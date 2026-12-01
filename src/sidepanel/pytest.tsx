import {useState} from 'react';
import {defaultTestCase, generatePytest, readTestSuite, type TestSuite} from '../core/pytest';
import {pytestPackageZip} from '../core/python-package';
import {CrossDocumentControls} from './cross-document';
import {DocumentProfileControls} from './document-profile';
import type {GenerationProfile} from '../core/generation-profile';
import type {Workflow} from '../core/workflow';

const initial: TestSuite = {schemaVersion: 1, name: 'workflow_suite', baseUrlVariable: 'POM_BASE_URL',
  mode: 'standalone', fixture: 'workflow_page', cases: []};
const draftKey = 'pom.pytest.draft.v1';

export function PytestControls({workflow, profile, download}: {
  workflow: Workflow;
  profile: GenerationProfile;
  download: (name: string, data: Blob) => void;
}) {
  const [draft, setDraft] = useState(() => JSON.stringify(initial, null, 2));
  const [open, setOpen] = useState(false);
  const [ci, setCi] = useState(false);
  const [terminalDownload, setTerminalDownload] = useState(false);
  const [message, setMessage] = useState('');
  const [file, setFile] = useState('');
  const [preview, setPreview] = useState<{draft: string; ci: boolean; profile: GenerationProfile; files: Record<string, string>}>();
  const files = preview?.draft === draft && preview.ci === ci && preview.profile === profile ? preview.files : undefined;
  const update = (suite: TestSuite) => setDraft(JSON.stringify(suite, null, 2));
  function perform(operation: () => void) {
    try {operation(); setMessage('');}
    catch (error) {setMessage(error instanceof Error ? error.message : String(error));}
  }
  async function storage(operation: 'save' | 'load' | 'delete') {
    try {
      const local = globalThis.chrome?.storage?.local;
      if (!local) throw Error('Local drafts are available in the installed extension.');
      if (operation === 'save') await local.set({[draftKey]: readTestSuite(JSON.parse(draft))});
      else if (operation === 'delete') await local.remove(draftKey);
      else {
        const saved = (await local.get(draftKey))[draftKey];
        if (saved === undefined) throw Error('No saved test suite draft.');
        update(readTestSuite(saved));
      }
      setMessage({save: 'Test suite draft saved.', load: 'Test suite draft loaded.', delete: 'Saved test suite draft deleted.'}[operation]);
    } catch (error) {setMessage(error instanceof Error ? error.message : String(error));}
  }
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Generate pytest suite</summary>
    {open && <>
    <p>Add reviewed workflows, then edit case names, markers, variants and environment variable names. Use the active Python generation profile.</p>
    {workflow.steps.at(-1)?.action === 'download' && <label>
      <input type="checkbox" checked={terminalDownload} onChange={event => setTerminalDownload(event.target.checked)}/>
      Use the terminal download link as a test action
    </label>}
    <button disabled={!workflow.steps.length} onClick={() => perform(() => {
      const current = readTestSuite(JSON.parse(draft));
      update(readTestSuite({...current, cases: [...current.cases,
        defaultTestCase(workflow, terminalDownload && workflow.steps.at(-1)?.action === 'download')]}));
    })}>Add reviewed workflow as test</button>
    <label>Test suite JSON
      <textarea maxLength={750000} value={draft} onChange={event => setDraft(event.target.value)}/>
    </label>
    <DocumentProfileControls format="pdf" draft={draft} update={update} download={download}/>
    <DocumentProfileControls format="xlsx" draft={draft} update={update} download={download}/>
    <CrossDocumentControls workflow={workflow} draft={draft} update={update}/>
    <button onClick={() => void storage('save')}>Save test suite draft</button>
    <button onClick={() => void storage('load')}>Load test suite draft</button>
    <button onClick={() => void storage('delete')}>Delete saved test suite draft</button>
    <label>Import test suite
      <input type="file" accept=".json" onChange={async event => {
        const input = event.currentTarget;
        const file = input.files?.[0];
        input.value = '';
        if (!file) return;
        try {
          if (file.size > 750000) throw Error('Use a test suite file under 750 KB.');
          update(readTestSuite(JSON.parse(await file.text())));
          setMessage('Test suite imported. Review the cases before generating.');
        } catch (error) {setMessage(error instanceof Error ? error.message : String(error));}
      }}/>
    </label>
    <label><input type="checkbox" checked={ci} onChange={event => setCi(event.target.checked)}/> Include GitHub Actions collection workflow</label>
    <button onClick={() => perform(() => {
      const generated = generatePytest(readTestSuite(JSON.parse(draft)), profile, ci);
      setPreview({draft, ci, profile, files: generated});
      setFile(Object.keys(generated).find(path => path.startsWith('tests/test_'))!);
    })}>Preview pytest project</button>
    <button onClick={() => perform(() => download('test-suite.json', new Blob(
      [JSON.stringify(readTestSuite(JSON.parse(draft)), null, 2)], {type: 'application/json'})))}>Export test suite JSON</button>
    {message && <p role="status">{message}</p>}
    {files && <>
      <label>Pytest output file <select value={file} onChange={event => setFile(event.target.value)}>
        {Object.keys(files).sort().map(path => <option key={path}>{path}</option>)}
      </select></label>
      <textarea aria-label="Pytest file preview" value={files[file] ?? ''} readOnly/>
      <button onClick={() => download(file.split('/').at(-1)!, new Blob([files[file] ?? ''], {type: 'text/plain'}))}>Export pytest file</button>
      <button onClick={() => perform(() => download('pytest-project.zip', pytestPackageZip(files)))}>Export pytest project</button>
    </>}
    </>}
  </details>;
}

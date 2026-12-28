// Wireframe 05 (import and export): X1 to X6. The preview and the download come from the one exporter.
import {useMemo, useState} from 'react';
import {countText, exportProject, exportZip, idFromName, withDefaultEnvironment, type Project} from '../core/library';
import type {Library} from './store';
import {act, download, Field} from './ui';

export function TransferView({library, project}: {library: Library; project: Project}) {
  const [suites, setSuites] = useState<string[]>(() => project.suites.map((suite) => suite.id));
  const [env, setEnv] = useState(project.project.defaultEnvironment);
  const [readyOnly, setReadyOnly] = useState(true);
  const [format, setFormat] = useState<'pytest' | 'json'>('pytest');
  const [previewing, setPreviewing] = useState(false);
  const chosen = suites.filter((id) => project.suites.some((suite) => suite.id === id));
  const folder = idFromName(project.project.name);

  const scoped = useMemo(() => withDefaultEnvironment({...project, tests: project.tests.filter((test) => chosen.includes(test.suite))},
    project.environments.some((item) => item.id === env) ? env : project.project.defaultEnvironment), [project, chosen, env]);
  const result = useMemo(() => exportProject(scoped, {readyOnly}), [scoped, readyOnly]);
  const names = new Map(project.tests.map((test) => [test.id, test.name]));
  const notReady = result.ok ? result.report.leftOut.filter((item) => !item.reason.startsWith('archived')) : [];

  const save = act(async () => {
    if (format === 'json') {
      const text = await library.backup();
      if (text === null) return;
      download(`${folder}.json`, text, 'application/json');
      library.notify({tone: 'success', text: `Downloaded ${folder}.json.`});
      return;
    }
    if (!result.ok) return;
    download(`${folder}.zip`, exportZip(result.files, folder), 'application/zip');
    library.notify({tone: 'success', text: `Downloaded ${folder}.zip with ${countText(result.report.included.length, 'test')}.`});
  });

  return <>
    <div className="page-head">
      <div><h1>Import and export</h1><p className="muted">Bring tests in, or export finished tests as Python code.</p></div>
    </div>
    <ImportCard library={library} />
    <section className="card" aria-labelledby="export-title">
      <h2 id="export-title">Export tests</h2>
      <div className="layout" style={{gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))'}}>
        <div>
          <fieldset disabled={format === 'json'}>
            <legend>Suites</legend>
            {project.suites.map((suite) => <label key={suite.id} className="check">
              <input type="checkbox" checked={chosen.includes(suite.id)} onChange={() => setSuites((current) => current.includes(suite.id) ? current.filter((id) => id !== suite.id) : [...current, suite.id])} />
              {suite.name}
            </label>)}
          </fieldset>
          <fieldset disabled={format === 'json'}>
            <Field label="Default environment" id="export-env" hint="Tests run against this one unless pytest is given --env.">
              {(id) => <select id={id} value={env} onChange={(event) => setEnv(event.target.value)}>
                {project.environments.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
              </select>}
            </Field>
            <label className="check"><input type="checkbox" checked={readyOnly} onChange={(event) => setReadyOnly(event.target.checked)} />Ready tests only</label>
          </fieldset>
        </div>
        <fieldset>
          <legend>File format</legend>
          <label className="check" style={{alignItems: 'flex-start'}}>
            <input type="radio" name="format" checked={format === 'pytest'} onChange={() => setFormat('pytest')} />
            <span><strong>pytest project</strong><br /><span className="muted">Python tests that use Playwright, ready to add to a repository</span></span>
          </label>
          <label className="check" style={{alignItems: 'flex-start'}}>
            <input type="radio" name="format" checked={format === 'json'} onChange={() => setFormat('json')} />
            <span><strong>JSON backup</strong><br /><span className="muted">Keeps status, tags and history of the whole project, and can be imported again</span></span>
          </label>
        </fieldset>
        <div aria-live="polite">
          <h3>Your file</h3>
          {format === 'json'
            ? <p>The whole project: {countText(project.tests.length, 'test')}, with versions and archived tests.</p>
            : !result.ok
              ? <div className="error"><p>The project cannot be exported until these are fixed:</p><ul>{result.errors.map((error) => <li key={error}>{error}</li>)}</ul></div>
              : <>
                <p><strong style={{fontSize: 28}}>{result.report.included.length}</strong> {result.report.included.length === 1 ? 'test' : 'tests'}</p>
                {notReady.length > 0 && <>
                  <p className="warning">{countText(notReady.length, 'test')} will be left out:</p>
                  <ul>{notReady.map((item) => <li key={item.test}>{names.get(item.test) ?? item.test}: {item.reason}</li>)}</ul>
                </>}
                {result.report.warnings.length > 0 && <>
                  <p className="warning">Check before running:</p>
                  <ul>{result.report.warnings.map((warning) => <li key={warning}>{warning}</li>)}</ul>
                </>}
                <p className="muted">Tags become pytest markers, pages become classes and flows become functions.</p>
              </>}
        </div>
      </div>
      <div className="row" style={{marginTop: 12}}>
        <button className="primary" disabled={format === 'pytest' && (!result.ok || !result.report.included.length)} onClick={save}>
          {format === 'json' ? 'Download backup' : 'Download project'}
        </button>
        {format === 'pytest' && <button aria-expanded={previewing} onClick={() => setPreviewing(!previewing)}>{previewing ? 'Hide the code' : 'Preview the code'}</button>}
      </div>
    </section>
    {previewing && format === 'pytest' && <Preview project={scoped} />}
    <ProjectCard library={library} project={project} />
  </>;
}

function ImportCard({library}: {library: Library}) {
  const choose = act(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    if (!/\.json$/i.test(file.name)) {
      library.notify({tone: 'error', text: `${file.name} is not a JSON backup. Selenium IDE files and Playwright recordings cannot be imported yet.`});
      return;
    }
    await library.importBackup(await file.text());
  });
  return <section className="card" aria-labelledby="import-title">
    <h2 id="import-title">Import tests</h2>
    <p>Add a JSON backup from this tool. It becomes a new project, with its status, tags and history.</p>
    <label className="button" htmlFor="import-file" style={{margin: 0, display: 'inline-flex'}}>Choose file</label>
    <input id="import-file" className="visually-hidden" type="file" accept=".json,application/json" onChange={choose} />
    <p className="muted" style={{marginTop: 8}}>Selenium IDE files and Playwright recordings in Python cannot be imported yet.</p>
  </section>;
}

function Preview({project}: {project: Project}) {
  // The preview shows drafts too, so a draft can be checked before it is marked ready.
  const result = useMemo(() => exportProject(project, {readyOnly: false}), [project]);
  const paths = result.ok ? Object.keys(result.files).sort((a, b) => Number(b.startsWith('tests/')) - Number(a.startsWith('tests/')) || a.localeCompare(b)) : [];
  const [path, setPath] = useState<string | null>(null);
  if (!result.ok) return null;
  const shown = path && path in result.files ? path : paths[0];
  const drafts = project.tests.filter((test) => !test.archived && test.status !== 'ready').map((test) => test.name);
  return <section className="card" aria-labelledby="preview-title">
    <h2 id="preview-title">Preview the code</h2>
    <p className="muted">Each export replaces these files. Keep hand-written tests in a separate folder.
      {drafts.length > 0 && ` ${drafts.join(', ')} ${drafts.length === 1 ? 'is' : 'are'} not ready, so ${drafts.length === 1 ? 'it' : 'they'} can be previewed here but ${drafts.length === 1 ? 'is' : 'are'} left out of a ready-only download.`}</p>
    <ul className="files" aria-label="Files">{paths.map((item) => <li key={item}>
      <button aria-pressed={item === shown} onClick={() => setPath(item)}><code>{item}</code></button>
    </li>)}</ul>
    {shown && <>
      <p className="mono">{shown}</p>
      <pre className="code" tabIndex={0} aria-label={`Contents of ${shown}`}>{result.files[shown]}</pre>
    </>}
  </section>;
}

function ProjectCard({library, project}: {library: Library; project: Project}) {
  const [name, setName] = useState(project.project.name);
  const [confirm, setConfirm] = useState(false);
  const key = library.open?.key;
  return <section className="card" aria-labelledby="project-title">
    <h2 id="project-title">Project</h2>
    <form className="row" onSubmit={act(async (event: React.FormEvent) => {
      event.preventDefault();
      if (name.trim() && name.trim() !== project.project.name) {
        await library.edit({type: 'settings', change: (settings) => ({...settings, project: {...settings.project, name: name.trim()}})}, 'Renamed the project.');
      }
    })}>
      <Field label="Project name" id="project-name">{(id) => <input id={id} type="text" value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <button type="submit" disabled={!name.trim() || name.trim() === project.project.name}>Rename</button>
    </form>
    <div className="row" style={{marginTop: 16}}>
      {confirm
        ? <>
          <span className="error">Delete {project.project.name} with all its tests and history? Download a JSON backup first if you may need it.</span>
          <button className="danger" onClick={act(async () => {
            if (key) await library.remove(key);
          })}>Delete project</button>
          <button onClick={() => setConfirm(false)}>Cancel</button>
        </>
        : <button className="danger" onClick={() => setConfirm(true)}>Delete project</button>}
    </div>
  </section>;
}

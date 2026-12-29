// Wireframe 05 (import and export): X1 to X6. The preview and the download come from the one exporter.
import {useMemo, useState} from 'react';
import {
  countText, exportProject, exportZip, idFromName, planImport, readImport, valuesOf, walk, withDefaultEnvironment,
  type ImportChoice, type ImportFormat, type ImportRead, type Project,
} from '../core/library';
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
    <ImportCard key={library.open?.key} library={library} project={project} />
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

const formats: Record<ImportFormat, string> = {backup: 'JSON backup', selenium: 'Selenium IDE file', playwright: 'Playwright recording'};
const newSuite = '\u0000new';

/**
 * Import tests (SPEC X7, user scenario 4): list the tests a file holds and how many steps convert, ask
 * for a suite, and add the chosen tests as drafts. A JSON backup can still become a new project (X6).
 */
function ImportCard({library, project}: {library: Library; project: Project}) {
  const [file, setFile] = useState<{name: string; text: string; read: Extract<ImportRead, {ok: true}>} | null>(null);
  const [selected, setSelected] = useState<number[]>([]);
  const [choices, setChoices] = useState<Record<number, ImportChoice>>({});
  const [suiteId, setSuiteId] = useState(project.suites[0]?.id ?? newSuite);
  const [suiteName, setSuiteName] = useState('');
  const plan = useMemo(() => (file ? planImport(project, file.read) : null), [project, file]);

  const choose = act(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const chosen = input.files?.[0];
    input.value = '';
    if (!chosen) return;
    const text = await chosen.text();
    const read = readImport(chosen.name, text);
    if (!read.ok) {
      setFile(null);
      library.notify({tone: 'error', text: read.error});
      return;
    }
    library.notify(null);
    setFile({name: chosen.name, text, read});
    setSelected(read.tests.map((_test, index) => index));
    setChoices({});
  });

  const cancel = () => {
    setFile(null);
    setSelected([]);
  };

  const chosenTests = plan ? selected.filter((index) => (choices[index] ?? 'both') !== 'skip' && plan.tests[index]) : [];
  const usedPages = new Set<string>();
  const usedElements = new Set<string>();
  const usedVariables = new Set<string>();
  for (const index of chosenTests) {
    for (const step of walk(plan?.tests[index]?.steps ?? [])) {
      if (step.action === 'open') usedPages.add(step.page);
      if ('element' in step) {
        usedElements.add(step.element);
        usedPages.add(step.element.split('.')[0] ?? '');
      }
      for (const value of valuesOf(step)) if ('var' in value) usedVariables.add(value.var);
    }
  }
  const newPages = plan?.pages.filter((page) => usedPages.has(page.id)) ?? [];
  const newElements = plan?.elements.filter((element) => usedElements.has(`${element.page}.${element.id}`)) ?? [];
  const newVariables = plan?.variables.filter((id) => usedVariables.has(id)) ?? [];
  const needsName = suiteId === newSuite;
  const ready = chosenTests.length > 0 && (needsName ? !!suiteName.trim() : !!suiteId);

  const importTests = act(async () => {
    if (!plan || !ready) return;
    let suite = suiteId;
    if (needsName) {
      suite = idFromName(suiteName, project.suites.map((item) => item.id));
      if (!await library.edit({type: 'settings', change: (settings) => ({...settings, suites: [...settings.suites, {id: suite, name: suiteName.trim()}]})})) return;
    }
    const gaps = chosenTests.reduce((total, index) => total + (plan.tests[index]?.unconverted ?? 0), 0);
    const message = `Imported ${countText(chosenTests.length, 'test')} as drafts.${gaps ? ` ${countText(gaps, 'step was', 'steps were')} not converted: replace ${gaps === 1 ? 'it' : 'them'} in the editor.` : ''}`;
    if (await library.edit({type: 'apply-import', plan, options: {suite, selected: chosenTests, choices}}, message)) cancel();
  });

  return <section className="card" aria-labelledby="import-title">
    <h2 id="import-title">Import tests</h2>
    <p>Add a JSON backup, a Selenium IDE file or a Playwright recording in Python. New tests arrive as drafts so you can check each step.</p>
    <label className="button" htmlFor="import-file" style={{margin: 0, display: 'inline-flex'}}>Choose file</label>
    <input id="import-file" className="visually-hidden" type="file" accept=".json,.side,.py,application/json,text/x-python" onChange={choose} />
    {file && plan && <div className="stack" style={{marginTop: 16}} role="group" aria-label={`Tests in ${file.name}`}>
      <h3>{file.name}: {formats[plan.format]} with {countText(plan.tests.length, 'test')}</h3>
      {plan.tests.length === 0 && <p className="muted">This backup has no tests to add. It can still become a new project.</p>}
      <ul className="import-list">
        {plan.tests.map((test, index) => {
          const checked = selected.includes(index);
          const id = `import-test-${index}`;
          return <li key={index}>
            <label className="check" htmlFor={id}>
              <input id={id} type="checkbox" checked={checked} onChange={() => setSelected((current) => current.includes(index) ? current.filter((item) => item !== index) : [...current, index])} />
              <strong>{test.name}</strong>
            </label>
            <p className={test.unconverted ? 'warning' : 'muted'} style={{margin: '2px 0 0 28px'}}>
              {countText(test.converted, 'step')} {test.converted === 1 ? 'converts' : 'convert'}
              {test.unconverted > 0 && `, ${test.unconverted} cannot be converted`}
              {test.ignored > 0 && `. ${countText(test.ignored, 'command')} left out, such as window sizes and mouse moves`}
            </p>
            {test.flags.length > 0 && <ul className="warning" style={{marginLeft: 28}}>{test.flags.map((flag) => <li key={flag}>{flag}</li>)}</ul>}
            {test.existing && checked && <div style={{marginLeft: 28, maxWidth: 420}}>
              <Field label={`A test named ${test.name} exists`} id={`import-choice-${index}`}>
                {(fieldId) => <select id={fieldId} value={choices[index] ?? 'both'} onChange={(event) => setChoices((current) => ({...current, [index]: event.target.value as ImportChoice}))}>
                  <option value="both">Keep both</option>
                  <option value="replace">Replace its steps (a new draft version)</option>
                  <option value="skip">Skip this test</option>
                </select>}
              </Field>
            </div>}
          </li>;
        })}
      </ul>
      {plan.tests.length > 0 && <>
        <div className="row" style={{maxWidth: 640}}>
          <Field label="Suite" id="import-suite" hint="Every imported test goes into this suite. A replaced test stays in its own.">
            {(id) => <select id={id} value={suiteId} onChange={(event) => setSuiteId(event.target.value)}>
              {project.suites.map((suite) => <option key={suite.id} value={suite.id}>{suite.name}</option>)}
              <option value={newSuite}>New suite</option>
            </select>}
          </Field>
          {needsName && <Field label="Name of the new suite" id="import-suite-name">
            {(id) => <input id={id} type="text" value={suiteName} onChange={(event) => setSuiteName(event.target.value)} />}
          </Field>}
        </div>
        {(newPages.length > 0 || newElements.length > 0) && <p className="muted">
          Adds {[newPages.length ? countText(newPages.length, 'page') : '', newElements.length ? countText(newElements.length, 'element') : ''].filter(Boolean).join(' and ')} to Components. Known elements are reused when their first selector matches.
        </p>}
        {newVariables.length > 0 && <p className="warning">
          Adds {newVariables.join(', ')} to Test data with no environment variable yet. Typed passwords are never kept.
        </p>}
      </>}
      <div className="row">
        {plan.tests.length > 0 && <button className="primary" disabled={!ready} onClick={importTests}>Import {countText(chosenTests.length, 'test')}</button>}
        {plan.format === 'backup' && <button onClick={act(async () => {
          if (await library.importBackup(file.text)) cancel();
        })}>Import as a new project</button>}
        <button onClick={cancel}>Cancel</button>
      </div>
    </div>}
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

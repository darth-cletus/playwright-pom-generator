// The test library page (app.html), opened in a full tab from the side panel.
import {useEffect, useState} from 'react';
import {createRoot} from 'react-dom/client';
import type {ProjectLibrary} from '../application/library';
import {idFromName} from '../core/library';
import {libraryApplication} from '../infrastructure/library';
import {ComponentsView} from './components-view';
import {DataView} from './data-view';
import {useLibrary, type Library} from './store';
import {TestsView} from './tests-view';
import {TransferView} from './transfer-view';
import {act, Field, NoticeBox} from './ui';

const views = [
  {id: 'tests', label: 'Tests'},
  {id: 'components', label: 'Components'},
  {id: 'data', label: 'Test data'},
  {id: 'transfer', label: 'Import and export'},
] as const;
type View = (typeof views)[number]['id'];

/** The view and the path after it: #tests/guest_checkout/history gives tests and [guest_checkout, history]. */
function routeInAddress(): {view: View; rest: string[]} {
  const [id = '', ...rest] = location.hash.slice(1).split('/').map((part) => decodeURIComponent(part));
  const view = views.find((item) => item.id === id)?.id;
  return view ? {view, rest} : {view: 'tests', rest: []};
}

export function App({app}: {app: ProjectLibrary}) {
  const library = useLibrary(app);
  const [route, setRoute] = useState(routeInAddress);
  const {view, rest} = route;
  const [creating, setCreating] = useState(false);

  useEffect(() => {
    const follow = () => setRoute(routeInAddress());
    addEventListener('hashchange', follow);
    return () => removeEventListener('hashchange', follow);
  }, []);

  const label = views.find((item) => item.id === view)?.label ?? 'Tests';
  const project = library.open?.project;
  useEffect(() => {
    document.title = project ? `${label} \u2013 ${project.project.name}` : 'Test library';
  }, [label, project]);

  const showCreate = creating || (library.projects !== null && library.projects.length === 0);
  return <>
    <header className="bar">
      <span className="brand">Test library</span>
      <nav aria-label="Main">
        <ul>{views.map((item) => <li key={item.id}>
          <a href={`#${item.id}`} aria-current={!showCreate && item.id === view ? 'page' : undefined} onClick={() => setCreating(false)}>{item.label}</a>
        </li>)}</ul>
      </nav>
      {!!library.projects?.length && <div className="project">
        <label htmlFor="project-choice">Project:</label>
        <select id="project-choice" value={showCreate ? '*new' : library.open?.key ?? ''} onChange={act(async (event: React.ChangeEvent<HTMLSelectElement>) => {
          const key = event.target.value;
          if (key === '*new') {
            setCreating(true);
            return;
          }
          setCreating(false);
          library.notify(null);
          await library.select(key);
        })}>
          {!library.open && !showCreate && <option value="">Choose a project</option>}
          {library.projects.map((item) => <option key={item.key} value={item.key}>{item.name}</option>)}
          <option value="*new">New project{'\u2026'}</option>
        </select>
      </div>}
    </header>
    <main>
      <NoticeBox notice={library.notice} onClose={() => library.notify(null)} />
      {library.projects === null
        ? <p className="muted">Opening the library{'\u2026'}</p>
        : showCreate
          ? <CreateProject library={library} first={library.projects.length === 0} onDone={() => setCreating(false)} />
          : !project
            ? <p className="muted">Choose a project above.</p>
            : view === 'tests' ? <TestsView key={library.open?.key} library={library} project={project} route={rest} />
              : view === 'components' ? <ComponentsView key={`${library.open?.key ?? ''}/${rest.join('/')}`} library={library} project={project} route={rest} />
                : view === 'data' ? <DataView key={library.open?.key} library={library} project={project} />
                  : <TransferView key={library.open?.key} library={library} project={project} />}
    </main>
  </>;
}

function CreateProject({library, first, onDone}: {library: Library; first: boolean; onDone: () => void}) {
  const [name, setName] = useState('');
  const [environment, setEnvironment] = useState('Staging');
  const [variable, setVariable] = useState('');
  const [edited, setEdited] = useState(false);
  const suggested = `${idFromName(name || 'site').replace(/_$/, '')}_${idFromName(environment || 'staging').replace(/_$/, '')}_BASE_URL`.toUpperCase();
  const baseUrl = edited ? variable : suggested;
  const valid = !!name.trim() && !!environment.trim() && /^[A-Z_][A-Z0-9_]*$/.test(baseUrl);

  const importFile = act(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (file && await library.importBackup(await file.text())) onDone();
  });

  return <>
    <div className="page-head">
      <div>
        <h1>{first ? 'Start a test library' : 'New project'}</h1>
        <p className="muted">A project holds the tests, pages, flows and test data for one site.</p>
      </div>
      {!first && <div className="actions"><button onClick={onDone}>Cancel</button></div>}
    </div>
    <div className="layout" style={{gridTemplateColumns: 'minmax(0, 2fr) minmax(0, 1fr)'}}>
      <form className="card stack" aria-labelledby="create-title" onSubmit={act(async (event: React.FormEvent) => {
        event.preventDefault();
        if (!valid) return;
        if (await library.create({name: name.trim(), environment: {id: idFromName(environment), name: environment.trim()}, baseUrlVariable: baseUrl})) onDone();
      })}>
        <h2 id="create-title">Create a project</h2>
        <Field label="Project name" id="new-project-name">{(id) => <input id={id} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}</Field>
        <Field label="First environment" id="new-project-env" hint="Such as Staging. You can add more later.">
          {(id) => <input id={id} type="text" value={environment} onChange={(event) => setEnvironment(event.target.value)} />}
        </Field>
        <Field label="Environment variable that holds its site address" id="new-project-url"
          hint="The tests read the address from this variable when they run. The library stores only the name.">
          {(id) => <input id={id} type="text" className="mono" value={baseUrl} aria-invalid={!/^[A-Z_][A-Z0-9_]*$/.test(baseUrl)} onChange={(event) => {
            setEdited(true);
            setVariable(event.target.value.toUpperCase());
          }} />}
        </Field>
        <div><button className="primary" type="submit" disabled={!valid}>Create project</button></div>
      </form>
      <section className="card">
        <h2>Or import a backup</h2>
        <p className="muted">A JSON backup from this tool becomes a new project.</p>
        <label className="button" htmlFor="create-import" style={{margin: 0, display: 'inline-flex'}}>Choose file</label>
        <input id="create-import" className="visually-hidden" type="file" accept=".json,application/json" onChange={importFile} />
      </section>
    </div>
  </>;
}

const root = document.getElementById('root');
if (root) createRoot(root).render(<App app={libraryApplication} />);

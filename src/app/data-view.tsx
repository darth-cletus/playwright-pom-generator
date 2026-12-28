// Wireframe 04 (test data): D1 to D4 with environment references (option A). Only names are stored, never values.
import {useState} from 'react';
import {countText, idFromName, tableFromCsv, variablesUsed, type Project, type Variable} from '../core/library';
import type {Library} from './store';
import {act, ExportsAs, Field, Missing} from './ui';

type EnvVariable = Extract<Variable, {kind: 'env'}>;
const envName = /^[A-Z_][A-Z0-9_]*$/;

function testsUsing(project: Project, id: string): string[] {
  const flows = new Map(project.flows.map((flow) => [flow.id, flow]));
  return project.tests.filter((test) => !test.archived && (id === 'base_url' || [...variablesUsed(test.steps, flows)].includes(id))).map((test) => test.id);
}

export function DataView({library, project}: {library: Library; project: Project}) {
  const [changing, setChanging] = useState<string | null>(null);
  const [adding, setAdding] = useState<'variable' | 'environment' | null>(null);
  const defaultEnv = project.project.defaultEnvironment;
  const environments = [...project.environments].sort((a, b) => Number(b.id === defaultEnv) - Number(a.id === defaultEnv));
  const defaultName = project.environments.find((env) => env.id === defaultEnv)?.name ?? defaultEnv;

  const cell = (variable: Variable, env: string) => {
    if (variable.kind === 'generated') return env === defaultEnv ? 'Generated: email and password' : <span className="muted">Same as {defaultName}</span>;
    if (env !== defaultEnv && !(env in variable.names)) return <span className="muted">Same as {defaultName}</span>;
    const name = variable.names[env];
    return name ? <code>{name}</code> : <Missing>Missing</Missing>;
  };

  return <>
    <div className="page-head">
      <div>
        <h1>Test data</h1>
        <p className="muted">Values that tests refer to by name, so one test suits every environment.</p>
      </div>
    </div>
    <section className="card" aria-labelledby="variables-title">
      <header>
        <h2 id="variables-title">Variables by environment</h2>
        <div className="row">
          <button onClick={() => setAdding('environment')}>Add environment</button>
          <button className={changing || adding ? undefined : 'primary'} onClick={() => setAdding('variable')}>Add variable</button>
        </div>
      </header>
      <p className="muted">Each cell names an environment variable. Set its value on the computer or CI job that runs the tests: the library stores only the name.</p>
      <div className="table-box">
        <table>
          <caption className="visually-hidden">Variables by environment</caption>
          <thead><tr>
            <th scope="col">Name</th>
            {environments.map((env) => <th key={env.id} scope="col">{env.name}{env.id === defaultEnv ? ' (default)' : ''}</th>)}
            <th scope="col">Used in</th><th scope="col"><span className="visually-hidden">Change</span></th>
          </tr></thead>
          <tbody>{project.variables.map((variable) => <tr key={variable.id} className={changing === variable.id ? 'selected' : undefined}>
            <td><code>{variable.id}</code></td>
            {environments.map((env) => <td key={env.id}>{cell(variable, env.id)}</td>)}
            <td>{countText(testsUsing(project, variable.id).length, 'test')}</td>
            <td><button aria-label={`Change ${variable.id}`} onClick={() => {
              setChanging(variable.id);
              setAdding(null);
            }}>Change</button></td>
          </tr>)}</tbody>
        </table>
      </div>
      <div className="row" style={{marginTop: 16}}>
        <div>
          <label htmlFor="default-env">Default environment</label>
          <select id="default-env" value={defaultEnv} onChange={act((event: React.ChangeEvent<HTMLSelectElement>) => {
            const id = event.target.value;
            return library.edit({type: 'settings', change: (settings) => ({...settings, project: {...settings.project, defaultEnvironment: id}})},
              'Changed the default environment.');
          })}>
            {project.environments.map((env) => <option key={env.id} value={env.id}>{env.name}</option>)}
          </select>
        </div>
      </div>
      <ExportsAs><code>environments.json</code>, which holds the names. Generated accounts are new each time a test runs.</ExportsAs>
    </section>
    {adding === 'environment' && <AddEnvironment library={library} project={project} onDone={() => setAdding(null)} />}
    {adding === 'variable' && <AddVariable library={library} project={project} onDone={(id) => {
      setAdding(null);
      if (id) setChanging(null);
    }} />}
    {changing && project.variables.some((variable) => variable.id === changing) && <ChangeVariable key={changing} library={library} project={project}
      variable={project.variables.find((variable) => variable.id === changing)!} onDone={() => setChanging(null)} />}
    <DataTables library={library} project={project} />
  </>;
}

function ChangeVariable({library, project, variable, onDone}: {library: Library; project: Project; variable: Variable; onDone: () => void}) {
  const defaultEnv = project.project.defaultEnvironment;
  const defaultName = project.environments.find((env) => env.id === defaultEnv)?.name ?? defaultEnv;
  const [names, setNames] = useState<Record<string, string | null>>(variable.kind === 'env' ? variable.names : {});
  const [generated, setGenerated] = useState(variable.kind === 'generated' ? variable : null);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const users = testsUsing(project, variable.id);
  const bad = Object.values(names).filter((name): name is string => typeof name === 'string' && !envName.test(name));
  const valid = variable.kind === 'env' ? typeof names[defaultEnv] === 'string' && !bad.length
    : !!generated?.emailPrefix && !!generated.emailDomain && !!generated.passwordPrefix;

  const save = act(async () => {
    const next: Variable = variable.kind === 'env' ? {...variable, names} : generated!;
    const affected = users.length ? ` ${countText(users.length, 'test')} use it.` : '';
    if (await library.edit({type: 'settings', change: (settings) => ({...settings, variables: settings.variables.map((item) => item.id === variable.id ? next : item)})},
      `Updated ${variable.id}.${affected}`)) onDone();
  });

  const remove = act(async () => {
    if (await library.edit({type: 'settings', change: (settings) => ({...settings, variables: settings.variables.filter((item) => item.id !== variable.id)})},
      `Removed ${variable.id}.`)) onDone();
  });

  return <section className="card focus" aria-labelledby="variable-title">
    <h2 id="variable-title">Change <code>{variable.id}</code></h2>
    {variable.kind === 'env'
      ? <div className="stack">
        {project.environments.map((env) => {
          const isDefault = env.id === defaultEnv;
          const mode = isDefault ? 'name' : !(env.id in names) ? 'same' : names[env.id] === null ? 'missing' : 'name';
          const setMode = (next: string) => setNames((current) => {
            const copy = {...current};
            if (next === 'same') delete copy[env.id];
            else if (next === 'missing') copy[env.id] = null;
            else copy[env.id] = current[defaultEnv] ?? '';
            return copy;
          });
          return <fieldset key={env.id}>
            <legend><strong>{env.name}</strong>{isDefault ? ' (default)' : ''}</legend>
            <div className="row">
              {!isDefault && <div>
                <label className="visually-hidden" htmlFor={`mode-${env.id}`}>How {env.name} gets {variable.id}</label>
                <select id={`mode-${env.id}`} value={mode} onChange={(event) => setMode(event.target.value)}>
                  <option value="same">Same as {defaultName}</option>
                  <option value="name">Its own environment variable</option>
                  <option value="missing">Missing</option>
                </select>
              </div>}
              {mode === 'name' && <div className="grow">
                <label className="visually-hidden" htmlFor={`name-${env.id}`}>Environment variable for {env.name}</label>
                <input id={`name-${env.id}`} type="text" className="mono" value={names[env.id] ?? ''} placeholder="SHOP_STAGING_PASSWORD"
                  aria-invalid={!envName.test(names[env.id] ?? '')} onChange={(event) => setNames((current) => ({...current, [env.id]: event.target.value.toUpperCase()}))} />
              </div>}
              {mode === 'missing' && <p className="muted grow" style={{margin: 0}}>Tests that use {variable.id} are left out of exports for {env.name}.</p>}
            </div>
          </fieldset>;
        })}
        {bad.length > 0 && <p className="error">Use capital letters, digits and underscores, starting with a letter or underscore: {bad.map((name) => name || '(empty)').join(', ')}</p>}
      </div>
      : generated && <div className="row">
        <Field label="Email starts with" id="gen-email">{(id) => <input id={id} type="text" value={generated.emailPrefix} onChange={(event) => setGenerated({...generated, emailPrefix: event.target.value})} />}</Field>
        <Field label="Email domain" id="gen-domain">{(id) => <input id={id} type="text" value={generated.emailDomain} onChange={(event) => setGenerated({...generated, emailDomain: event.target.value})} />}</Field>
        <Field label="Password starts with" id="gen-password">{(id) => <input id={id} type="text" value={generated.passwordPrefix} onChange={(event) => setGenerated({...generated, passwordPrefix: event.target.value})} />}</Field>
      </div>}
    <p style={{marginTop: 12}}><strong>{users.length ? `This updates ${countText(users.length, 'test')}.` : 'No test uses this yet.'}</strong></p>
    <div className="row">
      <button className="primary" disabled={!valid} onClick={save}>Save</button>
      <button onClick={onDone}>Cancel</button>
      {variable.id !== 'base_url' && !users.length && (confirmDelete
        ? <><span className="error">Remove {variable.id}?</span><button className="danger" onClick={remove}>Remove variable</button></>
        : <button className="danger" onClick={() => setConfirmDelete(true)}>Remove</button>)}
    </div>
  </section>;
}

function AddVariable({library, project, onDone}: {library: Library; project: Project; onDone: (id?: string) => void}) {
  const [name, setName] = useState('');
  const [kind, setKind] = useState<Variable['kind']>('env');
  const [variableName, setVariableName] = useState('');
  const id = idFromName(name, project.variables.map((variable) => variable.id));
  const valid = !!name.trim() && (kind === 'generated' || envName.test(variableName));
  const defaultEnv = project.project.defaultEnvironment;
  return <form className="card focus stack" aria-labelledby="add-variable-title" onSubmit={act(async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    const variable: Variable = kind === 'env'
      ? {id, kind: 'env', names: {[defaultEnv]: variableName} satisfies EnvVariable['names']}
      : {id, kind: 'generated', emailPrefix: 'test', emailDomain: 'example.com', passwordPrefix: 'Pw-'};
    if (await library.edit({type: 'settings', change: (settings) => ({...settings, variables: [...settings.variables, variable]})}, `Added ${id}.`)) onDone(id);
  })}>
    <h2 id="add-variable-title">Add variable</h2>
    <Field label="Name" id="variable-name" hint={name.trim() ? <>Tests refer to it as <code>{id}</code>.</> : 'Such as customer email.'}>
      {(fieldId) => <input id={fieldId} type="text" value={name} autoFocus onChange={(event) => {
        setName(event.target.value);
        setVariableName(idFromName(event.target.value).replace(/_$/, '').toUpperCase());
      }} />}
    </Field>
    <fieldset>
      <legend>Kind</legend>
      <label className="check"><input type="radio" name="kind" checked={kind === 'env'} onChange={() => setKind('env')} />Read from an environment variable</label>
      <label className="check"><input type="radio" name="kind" checked={kind === 'generated'} onChange={() => setKind('generated')} />Generated email and password, new each run</label>
    </fieldset>
    {kind === 'env' && <Field label={`Environment variable for ${project.environments.find((env) => env.id === defaultEnv)?.name ?? defaultEnv}`} id="variable-env"
      hint="Other environments use the same name until you change them.">
      {(fieldId) => <input id={fieldId} type="text" className="mono" value={variableName} aria-invalid={!!variableName && !envName.test(variableName)}
        onChange={(event) => setVariableName(event.target.value.toUpperCase())} />}
    </Field>}
    <div className="row"><button type="submit" disabled={!valid}>Add variable</button><button type="button" onClick={() => onDone()}>Cancel</button></div>
  </form>;
}

function AddEnvironment({library, project, onDone}: {library: Library; project: Project; onDone: () => void}) {
  const [name, setName] = useState('');
  const id = idFromName(name, project.environments.map((env) => env.id));
  return <form className="card focus stack" aria-labelledby="add-environment-title" onSubmit={act(async (event: React.FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    if (await library.edit({type: 'settings', change: (settings) => ({...settings, environments: [...settings.environments, {id, name: name.trim()}]})},
      `Added ${name.trim()}. Every variable uses the same name as the default environment until you change it.`)) onDone();
  })}>
    <h2 id="add-environment-title">Add environment</h2>
    <Field label="Name" id="environment-name" hint={name.trim() ? <>Exported as <code>--env {id}</code>.</> : 'Such as Production.'}>
      {(fieldId) => <input id={fieldId} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}
    </Field>
    <div className="row"><button type="submit" disabled={!name.trim()}>Add environment</button><button type="button" onClick={onDone}>Cancel</button></div>
  </form>;
}

function DataTables({library, project}: {library: Library; project: Project}) {
  const [confirm, setConfirm] = useState<string | null>(null);
  const upload = act(async (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    const result = tableFromCsv(file.name, await file.text(), project.dataTables.map((table) => table.id));
    if (!result.ok) {
      library.notify({tone: 'error', text: `${file.name} was not added. ${result.message}`});
      return;
    }
    const {table} = result;
    await library.edit({type: 'settings', change: (settings) => ({...settings, dataTables: [...settings.dataTables, table]})},
      `Added ${table.id} with ${countText(table.rows.length, 'row')}.`);
  });
  return <section className="card" aria-labelledby="tables-title">
    <header>
      <h2 id="tables-title">Data tables</h2>
      <label className="button" htmlFor="csv-upload" style={{margin: 0}}>Upload CSV</label>
      <input id="csv-upload" className="visually-hidden" type="file" accept=".csv,text/csv" onChange={upload} />
    </header>
    <p className="muted">Cells are plain values. Keep passwords and other secrets in variables.</p>
    {project.dataTables.length === 0
      ? <p className="muted">No data tables yet. The first row of the CSV file names the columns.</p>
      : <div className="table-box">
        <table>
          <caption className="visually-hidden">Data tables</caption>
          <thead><tr><th scope="col">Table</th><th scope="col">Columns</th><th scope="col">Rows</th><th scope="col">Used in</th><th scope="col"><span className="visually-hidden">Delete</span></th></tr></thead>
          <tbody>{project.dataTables.map((table) => {
            const users = project.tests.filter((test) => test.dataTable === table.id).length;
            return <tr key={table.id}>
              <td><code>{table.id}</code></td>
              <td>{table.columns.join(', ')}</td>
              <td>{table.rows.length}</td>
              <td>{users ? countText(users, 'test') : 'not used'}</td>
              <td>{users === 0 && (confirm === table.id
                ? <span className="row" style={{gap: 6}}>
                  <button className="danger" onClick={act(() => library.edit({type: 'settings', change: (settings) => ({...settings, dataTables: settings.dataTables.filter((item) => item.id !== table.id)})}, `Deleted ${table.id}.`))}>Delete {table.id}</button>
                  <button onClick={() => setConfirm(null)}>Cancel</button>
                </span>
                : <button aria-label={`Delete ${table.id}`} onClick={() => setConfirm(table.id)}>Delete</button>)}</td>
            </tr>;
          })}</tbody>
        </table>
      </div>}
    <ExportsAs>CSV files. pytest runs the test once for each row.</ExportsAs>
  </section>;
}

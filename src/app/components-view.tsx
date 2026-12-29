// Wireframes 02 (pages) and 03 (flows): C1 to C8. Tests point at these by ID, so a change here reaches every test.
import {useEffect, useState} from 'react';
import {
  countText, flowUsage, idFromName, pageClass, pageUsage, selectorText, stepLines, usage, usageText,
  type Element, type Flow, type Page, type Project, type Selector, type Step, type Usage,
} from '../core/library';
import type {Library} from './store';
import {act, changedText, ExportsAs, Field} from './ui';

type Tab = 'pages' | 'flows';

export function ComponentsView({library, project, route = []}: {library: Library; project: Project; route?: string[]}) {
  const [kind, target, part] = route;
  const [tab, setTab] = useState<Tab>(kind === 'flow' ? 'flows' : 'pages');
  const [pageId, setPageId] = useState<string | null>(kind === 'page' ? target ?? null : null);
  const [flowId, setFlowId] = useState<string | null>(kind === 'flow' ? target ?? null : null);
  const [adding, setAdding] = useState(false);
  const [changing, setChanging] = useState(false);
  const panelOpen = adding || (tab === 'pages' && changing);
  const page = project.pages.find((item) => item.id === pageId) ?? project.pages[0];
  const flow = project.flows.find((item) => item.id === flowId) ?? project.flows[0];

  return <>
    <div className="page-head">
      <div>
        <h1>Components</h1>
        <p className="muted">Shared parts that tests point to. Change one here and every test follows.</p>
      </div>
      <div className="actions">
        <button className={panelOpen ? undefined : 'primary'} onClick={() => setAdding(true)}>{tab === 'pages' ? 'New page' : 'New flow'}</button>
      </div>
    </div>
    <div className="tabs" role="tablist" aria-label="Component kind">
      {(['pages', 'flows'] as const).map((item) => <button key={item} role="tab" id={`tab-${item}`} aria-selected={tab === item} aria-controls="components-panel"
        onClick={() => {
          setTab(item);
          setAdding(false);
        }}>{item === 'pages' ? 'Pages' : 'Flows'}</button>)}
    </div>
    <div id="components-panel" role="tabpanel" aria-labelledby={`tab-${tab}`} className="layout">
      {tab === 'pages'
        ? <>
          <List label="Pages" items={project.pages.map((item) => ({
            id: item.id, name: item.name, detail: `${countText(item.elements.length, 'element')}, ${usedIn(pageUsage(project, item.id))}`,
          }))} current={adding ? undefined : page?.id} onSelect={(id) => {
            setPageId(id);
            setAdding(false);
          }} empty="No pages yet." />
          {adding
            ? <NewPage library={library} project={project} onDone={(id) => {
              setAdding(false);
              if (id) setPageId(id);
            }} />
            : page ? <PageDetail key={page.id} library={library} project={project} page={page} onPanel={setChanging}
              initialChange={kind === 'page' && target === page.id ? part : undefined} /> : <Empty what="page" onAdd={() => setAdding(true)} />}
        </>
        : <>
          <List label="Flows" items={project.flows.map((item) => ({
            id: item.id, name: item.name, detail: `${countText(item.steps.length, 'step')}, ${usedIn(flowUsage(project, item.id))}`,
          }))} current={adding ? undefined : flow?.id} onSelect={(id) => {
            setFlowId(id);
            setAdding(false);
          }} empty="No flows yet." />
          {adding
            ? <NewFlow library={library} project={project} onDone={(id) => {
              setAdding(false);
              if (id) setFlowId(id);
            }} />
            : flow ? <FlowDetail key={flow.id} library={library} project={project} flow={flow} /> : <Empty what="flow" onAdd={() => setAdding(true)} />}
        </>}
    </div>
  </>;
}

function usedIn(found: Usage): string {
  return found.tests.length ? `used in ${countText(found.tests.length, 'test')}` : 'not used';
}

function Empty({what, onAdd}: {what: string; onAdd: () => void}) {
  return <div className="card empty">
    <p>{what === 'page'
      ? 'A page holds the elements tests click, type into and check, such as a sign-in button.'
      : 'A flow holds steps that many tests share, such as signing in.'}</p>
    <button onClick={onAdd}>New {what}</button>
  </div>;
}

function List({label, items, current, onSelect, empty}: {
  label: string; items: {id: string; name: string; detail: string}[]; current?: string; onSelect: (id: string) => void; empty: string;
}) {
  return <nav aria-label={label}>
    {items.length
      ? <ul className="side cards">{items.map((item) => <li key={item.id}>
        <button aria-current={item.id === current ? 'true' : undefined} onClick={() => onSelect(item.id)} style={{display: 'block'}}>
          {item.name}<span className="sub">{item.detail}</span>
        </button>
      </li>)}</ul>
      : <p className="muted">{empty}</p>}
  </nav>;
}

/** What a change reaches, in words, next to the button that makes it (UI.md). */
function effectText(project: Project, found: Usage): {summary: string; detail: string} {
  if (!found.flows.length && !found.tests.length) return {summary: 'No test uses this yet.', detail: ''};
  const parts = [found.flows.length && countText(found.flows.length, 'flow'), found.tests.length && countText(found.tests.length, 'test')].filter(Boolean);
  const flowNames = found.flows.map((id) => project.flows.find((flow) => flow.id === id)?.name ?? id);
  const testNames = found.tests.map((id) => project.tests.find((test) => test.id === id)?.name ?? id);
  const shownTests = testNames.length > 4 ? `${testNames.slice(0, 3).join(', ')} and ${testNames.length - 3} more` : testNames.join(', ');
  const detail = [flowNames.length ? `Flows: ${flowNames.join(', ')}.` : '', testNames.length ? `Tests: ${shownTests}.` : ''].filter(Boolean).join(' ');
  return {summary: `This updates ${parts.join(' and ')}.`, detail};
}

function History<T extends {version: number; savedAt: string}>({current, versions, describe, onRestore}: {
  current: number; versions: T[]; describe: (version: T) => string; onRestore: (version: number) => void;
}) {
  return <section className="card" aria-label="History">
    <h3>History</h3>
    {versions.length === 0
      ? <p className="muted">No earlier versions. Each saved change keeps the version before it here.</p>
      : <ul className="side">
        <li><strong>Version {current}</strong> <span className="muted">current</span></li>
        {[...versions].reverse().map((version) => <li key={version.version} className="row" style={{justifyContent: 'space-between'}}>
          <span>Version {version.version} <span className="muted">{changedText(version.savedAt)}, {describe(version)}</span></span>
          <button onClick={() => onRestore(version.version)}>Restore version {version.version}</button>
        </li>)}
      </ul>}
  </section>;
}

const findBy: {by: Selector['by']; label: string}[] = [
  {by: 'role', label: 'Role and name'}, {by: 'label', label: 'Label'}, {by: 'text', label: 'Text'}, {by: 'placeholder', label: 'Placeholder'},
  {by: 'test_id', label: 'Test ID'}, {by: 'css', label: 'CSS'}, {by: 'xpath', label: 'XPath'},
];
const roles = ['button', 'link', 'textbox', 'checkbox', 'radio', 'combobox', 'heading', 'tab', 'menuitem', 'switch', 'option', 'row', 'cell', 'img', 'dialog', 'alert'];

function SelectorFields({selector, onChange, prefix}: {selector: Selector; onChange: (selector: Selector) => void; prefix: string}) {
  return <div className="row">
    <Field label="Find by" id={`${prefix}-by`}>{(id) => <select id={id} value={selector.by} onChange={(event) => {
      const by = event.target.value as Selector['by'];
      onChange(by === 'role' ? {by, role: 'button', value: selector.value} : {by, value: selector.value});
    }}>{findBy.map((item) => <option key={item.by} value={item.by}>{item.label}</option>)}</select>}</Field>
    {selector.by === 'role' && <Field label="Role" id={`${prefix}-role`}>{(id) => <select id={id} value={selector.role}
      onChange={(event) => onChange({by: 'role', role: event.target.value, value: selector.value})}>
      {[...new Set([selector.role, ...roles])].map((role) => <option key={role} value={role}>{role}</option>)}
    </select>}</Field>}
    <Field label={selector.by === 'role' ? 'Name on the page' : 'Value'} id={`${prefix}-value`}>
      {(id) => <input id={id} type="text" className={selector.by === 'css' || selector.by === 'xpath' ? 'mono' : undefined} value={selector.value}
        onChange={(event) => onChange({...selector, value: event.target.value})} />}
    </Field>
  </div>;
}

function PageDetail({library, project, page, onPanel, initialChange}: {
  library: Library; project: Project; page: Page; onPanel: (open: boolean) => void; initialChange?: string;
}) {
  const [changing, setChanging] = useState<string | null>(initialChange ?? null);
  const [addingElement, setAddingElement] = useState(false);
  useEffect(() => {
    onPanel(!!changing);
    return () => onPanel(false);
  }, [changing, onPanel]);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [session] = useState(() => crypto.randomUUID());
  const used = pageUsage(project, page.id);

  const saveElements = (elements: Element[], done: string) => library.edit({
    type: 'edit-page', id: page.id, change: (current) => ({...current, elements}),
  }, done, {session});

  return <div className="stack">
    <section className="card">
      <header>
        <div>
          <h2>{page.name}</h2>
          <p className="muted">Address: <code>{page.path ?? 'many addresses, such as a product page'}</code> {'\u00b7'} version {page.version}</p>
        </div>
      </header>
      {page.elements.length === 0
        ? <p className="muted">This page has no elements yet.</p>
        : <div className="table-box">
          <table>
            <caption className="visually-hidden">Elements of {page.name}</caption>
            <thead><tr><th scope="col">Element</th><th scope="col">Found by</th><th scope="col">Used in</th><th scope="col"><span className="visually-hidden">Change</span></th></tr></thead>
            <tbody>{page.elements.map((element) => <tr key={element.id} className={changing === element.id ? 'selected' : undefined}>
              <td>{element.name}<br /><code className="muted">{element.id}</code></td>
              <td>{element.selectors[0] && selectorText(element.selectors[0])}{element.selectors.length > 1 && <span className="muted"> + {countText(element.selectors.length - 1, 'backup')}</span>}</td>
              <td>{usageText(usage(project, `${page.id}.${element.id}`))}</td>
              <td><button onClick={() => {
                setChanging(element.id);
                setAddingElement(false);
              }} aria-label={`Change ${element.name}`}>Change</button></td>
            </tr>)}</tbody>
          </table>
        </div>}
      {!addingElement && <button style={{marginTop: 12}} onClick={() => {
        setAddingElement(true);
        setChanging(null);
      }}>Add element</button>}
      <ExportsAs><code>class {pageClass(page.id)}</code> in <code>pages/{page.id}.py</code></ExportsAs>
    </section>
    {changing && page.elements.some((element) => element.id === changing) && <ChangeElement key={changing} project={project} page={page}
      element={page.elements.find((element) => element.id === changing)!} onCancel={() => setChanging(null)}
      onSave={act(async (elements: Element[], done: string) => {
        if (await saveElements(elements, done)) setChanging(null);
      })} />}
    {addingElement && <AddElement page={page} onCancel={() => setAddingElement(false)} onSave={act(async (element: Element) => {
      if (await saveElements([...page.elements, element], `Added ${element.name}.`)) setAddingElement(false);
    })} />}
    <History current={page.version} versions={page.history ?? []} describe={(version) => countText(version.elements.length, 'element')}
      onRestore={(version) => void library.edit({type: 'restore-page-version', id: page.id, version}, `Restored version ${version} of ${page.name} as a new version.`)} />
    <section className="card">
      <h3>Delete this page</h3>
      {used.flows.length || used.tests.length
        ? <p className="muted">{page.name} cannot be deleted while it is in use. {effectText(project, used).detail}</p>
        : confirmDelete
          ? <div className="row"><span className="error">Delete {page.name} and its history?</span>
            <button className="danger" onClick={act(() => library.edit({type: 'delete-page', id: page.id}, `Deleted ${page.name}.`))}>Delete page</button>
            <button onClick={() => setConfirmDelete(false)}>Cancel</button></div>
          : <button className="danger" onClick={() => setConfirmDelete(true)}>Delete page</button>}
    </section>
  </div>;
}

function ChangeElement({project, page, element, onCancel, onSave}: {
  project: Project; page: Page; element: Element; onCancel: () => void; onSave: (elements: Element[], done: string) => void;
}) {
  const [name, setName] = useState(element.name);
  const [selector, setSelector] = useState<Selector>(element.selectors[0] ?? {by: 'css', value: ''});
  const found = usage(project, `${page.id}.${element.id}`);
  const effect = effectText(project, found);
  const unused = !found.flows.length && !found.tests.length;
  const valid = !!name.trim() && !!selector.value.trim() && (selector.by !== 'role' || !!selector.role.trim());
  const changed: Element = {...element, name: name.trim(), selectors: [selector, ...element.selectors.slice(1)]};

  return <section className="card focus" aria-labelledby="change-title">
    <h2 id="change-title">Change {'\u201c'}{element.name}{'\u201d'}</h2>
    <div className="stack">
      <SelectorFields selector={selector} onChange={setSelector} prefix="change" />
      {element.selectors.length > 1 && <p className="muted">Backups, tried when this one finds nothing: {element.selectors.slice(1).map(selectorText).join('; ')}</p>}
      <Field label="Element name" id="change-name" hint={<>The Python name stays <code>{element.id}</code>, so exported tests keep working.</>}>
        {(id) => <input id={id} type="text" value={name} onChange={(event) => setName(event.target.value)} />}
      </Field>
      <div>
        <p><strong>{effect.summary}</strong></p>
        {effect.detail && <p className="muted">{effect.detail}</p>}
      </div>
      <div className="row">
        <button className="primary" disabled={!valid} onClick={() => onSave(page.elements.map((item) => item.id === element.id ? changed : item), `Updated ${changed.name} everywhere.`)}>Update everywhere</button>
        <button onClick={onCancel}>Cancel</button>
        {unused && <button className="danger" onClick={() => onSave(page.elements.filter((item) => item.id !== element.id), `Removed ${element.name}.`)}>Remove element</button>}
      </div>
    </div>
  </section>;
}

function AddElement({page, onCancel, onSave}: {page: Page; onCancel: () => void; onSave: (element: Element) => void}) {
  const [name, setName] = useState('');
  const [selector, setSelector] = useState<Selector>({by: 'role', role: 'button', value: ''});
  const id = idFromName(name, page.elements.map((element) => element.id));
  const valid = !!name.trim() && !!selector.value.trim();
  return <form className="card focus stack" aria-labelledby="add-element-title" onSubmit={(event) => {
    event.preventDefault();
    if (valid) onSave({id, name: name.trim(), selectors: [selector]});
  }}>
    <h2 id="add-element-title">Add element to {page.name}</h2>
    <Field label="Element name" id="element-name" hint={name.trim() ? <>Exports as <code>{id}</code>.</> : 'Such as Sign in button.'}>
      {(fieldId) => <input id={fieldId} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}
    </Field>
    <SelectorFields selector={selector} onChange={setSelector} prefix="add" />
    <div className="row"><button type="submit" disabled={!valid}>Add element</button><button type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}

function NewPage({library, project, onDone}: {library: Library; project: Project; onDone: (id?: string) => void}) {
  const [name, setName] = useState('');
  const [path, setPath] = useState('/');
  const [many, setMany] = useState(false);
  const id = idFromName(name, project.pages.map((page) => page.id));
  const valid = !!name.trim() && (many || path.startsWith('/'));
  return <form className="card stack" aria-labelledby="new-page-title" onSubmit={act(async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    if (await library.edit({type: 'add-page', page: {id, name: name.trim(), path: many ? null : path, version: 1, elements: []}}, `Added ${name.trim()}.`)) onDone(id);
  })}>
    <h2 id="new-page-title">New page</h2>
    <Field label="Name" id="page-name" hint={name.trim() ? <>Exports as <code>class {pageClass(id)}</code> in <code>pages/{id}.py</code>.</> : 'Such as Sign-in page.'}>
      {(fieldId) => <input id={fieldId} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}
    </Field>
    <Field label="Address" id="page-path" hint="The part after the site address, such as /sign-in, so the page suits every environment.">
      {(fieldId) => <input id={fieldId} type="text" className="mono" value={path} disabled={many} onChange={(event) => setPath(event.target.value)} />}
    </Field>
    <label className="check"><input type="checkbox" checked={many} onChange={(event) => setMany(event.target.checked)} />This page has many addresses, such as a product page</label>
    <div className="row"><button type="submit" disabled={!valid}>Add page</button><button type="button" onClick={() => onDone()}>Cancel</button></div>
  </form>;
}

function flowSignature(flow: Flow): string {
  return `${flow.id}(${['page', ...flow.inputs.map((input) => input.id)].join(', ')})`;
}

function FlowDetail({library, project, flow}: {library: Library; project: Project; flow: Flow}) {
  const [confirmDelete, setConfirmDelete] = useState(false);
  const found = flowUsage(project, flow.id);
  const lines = stepLines(project, flow.steps);
  const users = found.tests.map((id) => project.tests.find((test) => test.id === id)).filter((test) => !!test);
  const callers = found.flows.map((id) => project.flows.find((item) => item.id === id)?.name ?? id);
  return <div className="stack">
    <section className="card">
      <header><div><h2>{flow.name}</h2><p className="muted">Version {flow.version}</p></div></header>
      <ol className="steps">{lines.map((line, index) => <li key={index} className={line.depth ? 'nested' : undefined}>{line.text}</li>)}</ol>
      {flow.inputs.length > 0 && <div style={{marginTop: 16}}>
        {flow.inputs.map((input) => <p key={input.id}><strong>Input: {input.id}</strong>{input.default !== undefined && <span className="muted"> {'\u00b7'} usual value <code>{input.default}</code></span>}</p>)}
        <p className="muted">Each test can pass different values, such as a newly created account.</p>
      </div>}
      <ExportsAs><code>{flowSignature(flow)}</code> in <code>flows/{flow.module}.py</code></ExportsAs>
    </section>
    <section className="card">
      <h3>Used in {countText(users.length, 'test')}{callers.length ? ` and ${countText(callers.length, 'flow')}` : ''}</h3>
      {users.length || callers.length
        ? <>
          <p className="muted">Editing this flow updates all of them. Earlier versions stay in its history.</p>
          <ul className="side">
            {callers.map((name) => <li key={`flow-${name}`}>Flow: {name}</li>)}
            {users.map((test) => <li key={test.id}>{test.name} <span className="muted">{project.suites.find((suite) => suite.id === test.suite)?.name}</span></li>)}
          </ul>
        </>
        : <p className="muted">No test uses this flow yet.</p>}
    </section>
    <History current={flow.version} versions={flow.history ?? []} describe={(version) => countText(version.steps.length, 'step')}
      onRestore={(version) => void library.edit({type: 'restore-flow-version', id: flow.id, version}, `Restored version ${version} of ${flow.name} as a new version.`)} />
    <section className="card">
      <h3>Delete this flow</h3>
      {users.length || callers.length
        ? <p className="muted">{flow.name} cannot be deleted while it is in use.</p>
        : confirmDelete
          ? <div className="row"><span className="error">Delete {flow.name} and its history?</span>
            <button className="danger" onClick={act(() => library.edit({type: 'delete-flow', id: flow.id}, `Deleted ${flow.name}.`))}>Delete flow</button>
            <button onClick={() => setConfirmDelete(false)}>Cancel</button></div>
          : <button className="danger" onClick={() => setConfirmDelete(true)}>Delete flow</button>}
    </section>
  </div>;
}

/** Steps a new flow can start with: open a page, or click one of its elements. */
function firstSteps(project: Project): {label: string; step: Step}[] {
  return project.pages.flatMap((page) => [
    {label: `Open ${page.name}`, step: {action: 'open', page: page.id} satisfies Step},
    ...page.elements.map((element) => ({label: `Click ${page.name} \u203a ${element.name}`, step: {action: 'click', element: `${page.id}.${element.id}`} satisfies Step})),
  ]);
}

function NewFlow({library, project, onDone}: {library: Library; project: Project; onDone: (id?: string) => void}) {
  const [name, setName] = useState('');
  const [module, setModule] = useState('');
  const [first, setFirst] = useState(0);
  const options = firstSteps(project);
  const id = idFromName(name, project.flows.map((flow) => flow.id));
  const moduleId = idFromName(module || 'common');
  const step = options[first]?.step;
  const valid = !!name.trim() && !!step;
  return <form className="card stack" aria-labelledby="new-flow-title" onSubmit={act(async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid || !step) return;
    if (await library.edit({type: 'add-flow', flow: {id, name: name.trim(), module: moduleId, version: 1, inputs: [], steps: [step]}}, `Added ${name.trim()}.`)) onDone(id);
  })}>
    <h2 id="new-flow-title">New flow</h2>
    <Field label="Name" id="flow-name" hint={name.trim() ? <>Exports as <code>{id}(page)</code> in <code>flows/{moduleId}.py</code>.</> : 'Such as Sign in.'}>
      {(fieldId) => <input id={fieldId} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}
    </Field>
    <Field label="File" id="flow-module" hint="Flows in the same file share one Python module, such as account.">
      {(fieldId) => <input id={fieldId} type="text" value={module} placeholder="common" onChange={(event) => setModule(event.target.value)} />}
    </Field>
    {options.length
      ? <Field label="First step" id="flow-first" hint="A flow needs at least one step. Add the rest in the editor.">
        {(fieldId) => <select id={fieldId} value={first} onChange={(event) => setFirst(Number(event.target.value))}>
          {options.map((option, index) => <option key={index} value={index}>{option.label}</option>)}
        </select>}
      </Field>
      : <p className="warning">A flow needs at least one step, and steps point at pages. Add a page first.</p>}
    <div className="row"><button type="submit" disabled={!valid}>Add flow</button><button type="button" onClick={() => onDone()}>Cancel</button></div>
  </form>;
}

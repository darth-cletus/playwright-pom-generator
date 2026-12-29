// Wireframe 08 (test editor): E1 to E3, E6, E7, C3 and C6. Every change saves as it happens.
import {useEffect, useMemo, useRef, useState} from 'react';
import {
  countText, flattenSteps, flowUsage, hasGap, idFromName, insertStep, looksSecret, moveStep, removeStep, replaceStep, samePath, selectorText, stepAt, stepPreview,
  stepText, testPreview, unwrapRule, usage, valuesOf, wrapInRule,
  type Project, type Rule, type Step, type StepPath, type Test, type Value,
} from '../core/library';
import type {LibraryCommand} from '../application/library';
import {RecordMore} from './recording';
import type {Library} from './store';
import {act, Field, statusWord} from './ui';

type Saver = (command: LibraryCommand, success?: string) => Promise<boolean>;

/** A text box that saves shortly after typing stops, and when it loses focus (E2). */
export function TextCommit({id, value, onCommit, className, placeholder, label}: {
  id: string; value: string; onCommit: (value: string) => void; className?: string; placeholder?: string; label?: string;
}) {
  const [text, setText] = useState(value);
  const focused = useRef(false);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  useEffect(() => {
    if (!focused.current) setText(value);
  }, [value]);
  useEffect(() => () => clearTimeout(timer.current), []);
  const commit = (next: string) => {
    clearTimeout(timer.current);
    if (next !== value) onCommit(next);
  };
  return <input id={id} type="text" className={className} value={text} placeholder={placeholder} aria-label={label}
    onFocus={() => {
      focused.current = true;
    }}
    onBlur={() => {
      focused.current = false;
      commit(text);
    }}
    onKeyDown={(event) => {
      if (event.key === 'Enter') commit(text);
    }}
    onChange={(event) => {
      const next = event.target.value;
      setText(next);
      clearTimeout(timer.current);
      timer.current = setTimeout(() => commit(next), 700);
    }} />;
}

type ActionId = 'open' | 'click' | 'fill' | 'element_visible' | 'text_visible' | 'url_contains' | 'flow';
const actions: {id: ActionId; label: string}[] = [
  {id: 'click', label: 'Click'}, {id: 'fill', label: 'Type'}, {id: 'open', label: 'Go to page'},
  {id: 'element_visible', label: 'Check an element is visible'}, {id: 'text_visible', label: 'Check the page shows text'},
  {id: 'url_contains', label: 'Check the address contains'}, {id: 'flow', label: 'Run a flow'},
];

function actionOf(step: Step): ActionId | 'rule' | 'gap' {
  return step.action === 'check' ? step.check : step.action;
}

function firstElement(project: Project): string | undefined {
  for (const page of project.pages) for (const element of page.elements) return `${page.id}.${element.id}`;
  return undefined;
}

/** The step as another action, keeping its element, value and note where the new action has them. */
function convert(project: Project, step: Step, to: ActionId): Step | null {
  const element = 'element' in step ? step.element : firstElement(project);
  const value: Value = step.action === 'fill' || (step.action === 'check' && step.check !== 'element_visible') ? step.value : {literal: ''};
  const note = step.note ? {note: step.note} : {};
  switch (to) {
    case 'open': {
      const page = element?.split('.')[0] ?? project.pages[0]?.id;
      return page ? {action: 'open', page, ...note} : null;
    }
    case 'click': return element ? {action: 'click', element, ...note} : null;
    case 'fill': return element ? {action: 'fill', element, value, ...note} : null;
    case 'element_visible': return element ? {action: 'check', check: 'element_visible', element, ...note} : null;
    case 'text_visible': case 'url_contains': return {action: 'check', check: to, value, ...note};
    case 'flow': {
      const flow = project.flows[0];
      return flow ? {action: 'flow', flow: flow.id, args: requiredArgs(project, flow.id, {}), ...note} : null;
    }
  }
}

/** Arguments for every flow input that has no usual value, so the step can be exported. */
function requiredArgs(project: Project, flowId: string, args: Record<string, Value>): Record<string, Value> {
  const inputs = project.flows.find((flow) => flow.id === flowId)?.inputs ?? [];
  const out: Record<string, Value> = {};
  for (const input of inputs) {
    const given = args[input.id];
    if (given) out[input.id] = given;
    else if (input.default === undefined) out[input.id] = {literal: ''};
  }
  return out;
}

function newStep(project: Project): Step {
  const element = firstElement(project);
  if (element) return {action: 'click', element};
  const page = project.pages[0];
  return page ? {action: 'open', page: page.id} : {action: 'check', check: 'url_contains', value: {literal: '/'}};
}

export function EditorView({library, project, test, onBack}: {library: Library; project: Project; test: Test; onBack: () => void}) {
  const entries = useMemo(() => flattenSteps(test.steps), [test.steps]);
  const [selected, setSelected] = useState<number[] | null>(() => entries[0]?.path ?? null);
  const [pending, setPending] = useState(0);
  const [failed, setFailed] = useState(false);
  const [adding, setAdding] = useState<'flow' | 'record' | null>(null);
  const current = selected && stepAt(test.steps, selected) ? selected : entries[0]?.path ?? null;
  const suite = project.suites.find((item) => item.id === test.suite);
  const numbers = new Map<string, number>();
  let count = 0;
  for (const entry of entries) if (entry.step.action !== 'rule') numbers.set(entry.path.join('.'), ++count);

  const save: Saver = async (command, success) => {
    setPending((value) => value + 1);
    const wasReady = test.status === 'ready' && (command.type === 'edit-test');
    const draft = `Version ${test.version + 1} is a draft. Version ${test.version} stays ready and is exported until you mark this one ready.`;
    const message = wasReady ? [success, draft].filter(Boolean).join(' ') : success;
    const ok = await library.edit(command, message);
    setPending((value) => value - 1);
    setFailed(!ok);
    return ok;
  };

  const editSteps = (change: (steps: Step[]) => Step[], select?: number[] | null) => act(async () => {
    if (await save({type: 'edit-test', id: test.id, change: (content) => ({...content, steps: change(content.steps)})}) && select !== undefined) setSelected(select);
  })();

  const savedText = pending ? 'Saving\u2026' : failed ? 'Not saved' : 'Saved';
  const gaps = hasGap(test.steps) ? entries.filter((entry) => entry.step.action === 'gap').length : 0;
  const readOnly = !!test.archived;

  return <>
    <div className="page-head">
      <div>
        <p className="muted" style={{margin: 0}}><a href="#tests" onClick={(event) => {
          event.preventDefault();
          onBack();
        }}>{suite?.name ?? test.suite} suite</a>, version {test.version}, {statusWord(test.status).toLowerCase()}</p>
        <h1>{test.name}</h1>
      </div>
      <div className="actions" style={{alignItems: 'center'}}>
        <span role="status" className={failed && !pending ? 'error' : 'muted'}>{savedText}</span>
        <a className="button" href={`#tests/${test.id}/history`}>History</a>
        <button onClick={act(async () => {
          const id = idFromName(`${test.id}_copy`, project.tests.map((item) => item.id));
          const {name, suite: suiteId, tags, dataTable, steps} = test;
          if (await library.edit({type: 'add-test', test: {id, name: `${name} copy`, suite: suiteId, tags, steps, ...(dataTable ? {dataTable} : {})}}, `Duplicated as ${name} copy, a draft.`)) {
            location.hash = `#tests/${id}`;
          }
        })}>Duplicate</button>
        {readOnly ? null : test.status === 'ready'
          ? <button onClick={act(() => save({type: 'set-test-status', id: test.id, status: 'needs_update'}, `${test.name} needs an update. It is left out of exports until it is ready again.`))}>Mark as needs update</button>
          : <button className="primary" disabled={gaps > 0} aria-describedby={gaps ? 'gap-notice' : undefined}
            onClick={act(() => save({type: 'set-test-status', id: test.id, status: 'ready'}, `${test.name} is ready and will be exported.`))}>Mark as ready</button>}
      </div>
    </div>
    {gaps > 0 && !readOnly && <p id="gap-notice" className="notice warning">
      {gaps === 1 ? '1 imported step was' : `${gaps} imported steps were`} not converted. Replace or delete {gaps === 1 ? 'it' : 'them'} before marking this test ready.
    </p>}
    {readOnly && <div className="notice warning row" style={{justifyContent: 'space-between'}}>
      <span>This test is archived, so it cannot be edited and is never exported.</span>
      <button onClick={act(() => library.edit({type: 'unarchive-test', id: test.id}, `Restored ${test.name}.`))}>Restore</button>
    </div>}
    <fieldset disabled={readOnly} className="editor">
      <legend className="visually-hidden">Edit {test.name}</legend>
      <section className="card" aria-labelledby="steps-title">
        <h2 id="steps-title">{countText(count, 'step')}</h2>
        {entries.length === 0 && <p className="muted">No steps yet. Add the first one.</p>}
        <ol className="step-list">
          {entries.map((entry) => {
            const key = entry.path.join('.');
            const number = numbers.get(key);
            const [verb = '', ...rest] = stepText(project, entry.step).split(' ');
            return <li key={key} style={{marginLeft: entry.depth * 20}}>
              <button aria-current={current && samePath(current, entry.path) ? 'true' : undefined} onClick={() => setSelected(entry.path)}>
                <span className="number" aria-hidden="true">{number ?? ''}</span>
                {entry.step.action === 'gap'
                  ? <span className="gap"><strong>Not converted</strong> {entry.step.source}</span>
                  : entry.step.action === 'rule'
                  ? <span className="muted"><em>{stepText(project, entry.step)}</em></span>
                  : entry.step.action === 'flow'
                    ? <span><strong>Flow</strong> {stepText(project, entry.step)} <span className="muted">({countText(project.flows.find((flow) => flow.id === (entry.step as Extract<Step, {action: 'flow'}>).flow)?.steps.length ?? 0, 'step')})</span></span>
                    : <span><strong>{verb}</strong> {rest.join(' ')}</span>}
              </button>
            </li>;
          })}
        </ol>
        <div className="row" style={{marginTop: 12}}>
          <button onClick={() => {
            const at = current ?? [];
            const {steps, path} = insertStep(test.steps, at.length ? at : [], newStep(project));
            editSteps(() => steps, path);
          }}>Add step</button>
          <button onClick={() => setAdding(adding ? null : 'flow')} aria-expanded={adding === 'flow'} disabled={!project.flows.length}>Add flow</button>
          <button onClick={() => setAdding(adding === 'record' ? null : 'record')} aria-expanded={adding === 'record'}>Record more</button>
        </div>
        {adding === 'record' && <RecordMore library={library} project={project} testId={test.id} testName={test.name} onClose={() => setAdding(null)} />}
        {adding === 'flow' && <AddFlow project={project} onAdd={(flow) => {
          setAdding(null);
          const {steps, path} = insertStep(test.steps, current ?? [], {action: 'flow', flow, args: requiredArgs(project, flow, {})});
          editSteps(() => steps, path);
        }} />}
        <hr style={{border: 0, borderTop: '1px solid var(--border)', margin: '20px 0'}} />
        <Details project={project} test={test} save={save} />
      </section>
      {current
        ? <StepEditor key={current.join('.')} project={project} test={test} path={current} number={numbers.get(current.join('.'))}
          editSteps={editSteps} save={save} onSelect={setSelected} />
        : <section className="card"><p className="muted">Select a step to change it.</p></section>}
      <PythonPanel project={project} test={test} path={current} number={current ? numbers.get(current.join('.')) : undefined} />
    </fieldset>
  </>;
}

function AddFlow({project, onAdd}: {project: Project; onAdd: (flow: string) => void}) {
  const [flow, setFlow] = useState(project.flows[0]?.id ?? '');
  return <div className="row" style={{marginTop: 12}}>
    <Field label="Flow to add" id="add-flow-choice">{(id) => <select id={id} value={flow} onChange={(event) => setFlow(event.target.value)}>
      {project.flows.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>}</Field>
    <button onClick={() => onAdd(flow)} disabled={!flow}>Add</button>
  </div>;
}

function Details({project, test, save}: {project: Project; test: Test; save: Saver}) {
  return <div className="stack">
    <h3>Details</h3>
    <Field label="Name" id="test-detail-name">{(id) => <TextCommit id={id} value={test.name} onCommit={(name) => {
      if (name.trim()) void save({type: 'edit-test', id: test.id, change: (content) => ({...content, name: name.trim()})});
    }} />}</Field>
    <Field label="Suite" id="test-detail-suite">{(id) => <select id={id} value={test.suite} onChange={(event) => {
      void save({type: 'organize-test', id: test.id, suite: event.target.value});
    }}>{project.suites.map((suite) => <option key={suite.id} value={suite.id}>{suite.name}</option>)}</select>}</Field>
    <Field label="Tags" id="test-detail-tags" hint="Separate tags with commas.">{(id) => <TextCommit id={id} value={test.tags.join(', ')} onCommit={(text) => {
      const tags = [...new Set(text.split(',').map((tag) => tag.trim()).filter(Boolean).map((tag) => idFromName(tag)))];
      void save({type: 'organize-test', id: test.id, tags});
    }} />}</Field>
    <Field label="Data table" id="test-detail-table" hint={test.dataTable ? 'pytest runs the test once for each row.' : undefined}>
      {(id) => <select id={id} value={test.dataTable ?? ''} onChange={(event) => {
        const table = event.target.value;
        void save({type: 'edit-test', id: test.id, change: ({dataTable: _old, ...content}) => table ? {...content, dataTable: table} : content});
      }}>
        <option value="">None</option>
        {project.dataTables.map((table) => <option key={table.id} value={table.id}>{table.id}</option>)}
      </select>}
    </Field>
  </div>;
}

function ElementPicker({project, value, onChange}: {project: Project; value: string; onChange: (ref: string) => void}) {
  const [pageId = '', elementId = ''] = value.split('.');
  const page = project.pages.find((item) => item.id === pageId);
  return <div className="row">
    <Field label="Page" id="step-page">{(id) => <select id={id} value={pageId} onChange={(event) => {
      const next = project.pages.find((item) => item.id === event.target.value);
      const first = next?.elements[0];
      if (next && first) onChange(`${next.id}.${first.id}`);
    }}>
      {!page && <option value={pageId}>{pageId} (missing)</option>}
      {project.pages.map((item) => <option key={item.id} value={item.id} disabled={!item.elements.length}>{item.name}</option>)}
    </select>}</Field>
    <Field label="Element" id="step-element">{(id) => <select id={id} value={elementId} onChange={(event) => onChange(`${pageId}.${event.target.value}`)}>
      {!page?.elements.some((item) => item.id === elementId) && <option value={elementId}>{elementId} (missing)</option>}
      {page?.elements.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select>}</Field>
  </div>;
}

type ValueKind = 'literal' | 'var' | 'generated' | 'column';

/** A value: typed text, an environment variable, a generated account field, or a data table column. */
function ValueEditor({project, test, value, onChange, id, label, secret}: {
  project: Project; test: Test; value: Value; onChange: (value: Value) => void; id: string; label: string; secret?: boolean;
}) {
  const kind: ValueKind = 'var' in value ? 'var' : 'generated' in value ? 'generated' : 'column' in value ? 'column' : 'literal';
  const envVars = project.variables.filter((variable) => variable.kind === 'env').map((variable) => variable.id);
  const generated = project.variables.filter((variable) => variable.kind === 'generated').flatMap((variable) => [`${variable.id}.email`, `${variable.id}.password`]);
  const columns = project.dataTables.find((table) => table.id === test.dataTable)?.columns ?? [];
  const switchTo = (next: ValueKind) => {
    if (next === 'literal') onChange({literal: ''});
    if (next === 'var' && envVars[0]) onChange({var: envVars[0]});
    if (next === 'generated' && generated[0]) onChange({generated: generated[0]});
    if (next === 'column' && columns[0]) onChange({column: columns[0]});
  };
  return <fieldset>
    <legend>{label}</legend>
    <div className="row">
      <div>
        <label className="visually-hidden" htmlFor={`${id}-kind`}>Where {label.toLowerCase()} comes from</label>
        <select id={`${id}-kind`} value={kind} onChange={(event) => switchTo(event.target.value as ValueKind)}>
          <option value="literal" disabled={secret}>Text</option>
          <option value="var" disabled={!envVars.length}>Variable</option>
          <option value="generated" disabled={!generated.length}>Generated value</option>
          <option value="column" disabled={!columns.length}>Data table column</option>
        </select>
      </div>
      <div className="grow">
        <label className="visually-hidden" htmlFor={`${id}-value`}>{label}</label>
        {'literal' in value && <TextCommit id={`${id}-value`} value={value.literal} onCommit={(literal) => onChange({literal})} />}
        {'var' in value && <select id={`${id}-value`} value={value.var} onChange={(event) => onChange({var: event.target.value})}>
          {envVars.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>}
        {'generated' in value && <select id={`${id}-value`} value={value.generated} onChange={(event) => onChange({generated: event.target.value})}>
          {generated.map((name) => <option key={name} value={name}>{name.replace('.', ' ')}</option>)}
        </select>}
        {'column' in value && <select id={`${id}-value`} value={value.column} onChange={(event) => onChange({column: event.target.value})}>
          {columns.map((name) => <option key={name} value={name}>{name}</option>)}
        </select>}
      </div>
    </div>
    {secret && <p className="muted" style={{margin: '4px 0 0'}}>This looks like a password field. Use a variable or a generated value: the library never stores typed passwords.</p>}
  </fieldset>;
}

function isSecret(project: Project, ref: string): boolean {
  const [pageId, elementId] = ref.split('.');
  const element = project.pages.find((page) => page.id === pageId)?.elements.find((item) => item.id === elementId);
  return looksSecret(`${element?.id ?? ''} ${element?.name ?? ''}`);
}

function StepEditor({project, test, path, number, editSteps, save, onSelect}: {
  project: Project; test: Test; path: number[]; number: number | undefined;
  editSteps: (change: (steps: Step[]) => Step[], select?: number[] | null) => void; save: Saver; onSelect: (path: number[]) => void;
}) {
  const step = stepAt(test.steps, path);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [flowName, setFlowName] = useState<string | null>(null);
  if (!step) return null;
  const set = (next: Step) => editSteps((steps) => replaceStep(steps, path, next));
  const parentPath = path.slice(0, -1);
  const parent = parentPath.length ? stepAt(test.steps, parentPath) : undefined;
  const envName = (id: string) => project.environments.find((env) => env.id === id)?.name ?? id;
  const usesColumn = valuesOf(step).some((value) => 'column' in value);

  const tools = <div className="row" style={{marginTop: 16}}>
    <button onClick={() => {
      const moved = moveStep(test.steps, path, -1);
      if (moved) editSteps(() => moved.steps, moved.path);
    }} disabled={(path.at(-1) ?? 0) === 0} aria-label="Move step up">Move up</button>
    <button onClick={() => {
      const moved = moveStep(test.steps, path, 1);
      if (moved) editSteps(() => moved.steps, moved.path);
    }} disabled={!moveStep(test.steps, path, 1)} aria-label="Move step down">Move down</button>
    {step.action !== 'rule' && <button onClick={() => {
      const {steps, path: next} = insertStep(test.steps, path, structuredClone(step));
      editSteps(() => steps, next);
    }}>Duplicate step</button>}
    {step.action !== 'rule' && step.action !== 'flow' && step.action !== 'gap' && <button onClick={() => setFlowName(flowName === null ? '' : null)} disabled={usesColumn}
      title={usesColumn ? 'Steps that use a data table column cannot be shared as a flow.' : undefined}>Save as flow</button>}
    {confirmDelete
      ? <>
        <button className="danger" onClick={() => editSteps((steps) => removeStep(steps, path), null)}>{step.action === 'rule' ? 'Delete these steps' : 'Delete step'}</button>
        <button onClick={() => setConfirmDelete(false)}>Cancel</button>
      </>
      : <button className="danger" onClick={() => step.action === 'rule' ? setConfirmDelete(true) : editSteps((steps) => removeStep(steps, path), null)}>
        {step.action === 'rule' ? 'Delete' : 'Delete step'}
      </button>}
  </div>;

  if (step.action === 'rule') {
    const setWhen = (when: Rule) => set({...step, when});
    return <section className="card" aria-labelledby="step-title">
      <h2 id="step-title">Steps that run only in some environments</h2>
      <fieldset>
        <legend>Only run these steps if the environment</legend>
        <div className="row">
          <div>
            <label className="visually-hidden" htmlFor="rule-is">Condition</label>
            <select id="rule-is" value={step.when.is} onChange={(event) => setWhen({...step.when, is: event.target.value as Rule['is']})}>
              <option value="equal">is</option>
              <option value="not">is not</option>
            </select>
          </div>
          <div className="grow">
            <label className="visually-hidden" htmlFor="rule-env">Environment</label>
            <select id="rule-env" value={step.when.value} onChange={(event) => setWhen({...step.when, value: event.target.value})}>
              {project.environments.map((env) => <option key={env.id} value={env.id}>{env.name}</option>)}
            </select>
          </div>
        </div>
      </fieldset>
      <ul>{step.steps.map((inner, index) => <li key={index}>{stepText(project, inner)}</li>)}</ul>
      <Field label="Note" id="step-note" hint="Exported as a comment above the steps.">{(id) => <TextCommit id={id} value={step.note ?? ''}
        onCommit={(note) => set(withNote(step, note))} />}</Field>
      <div className="row" style={{marginTop: 12}}>
        <button onClick={() => editSteps((steps) => unwrapRule(steps, path), [...path])}>Always run these steps</button>
      </div>
      {tools}
    </section>;
  }

  if (step.action === 'gap') {
    return <section className="card" aria-labelledby="step-title">
      <h2 id="step-title">Step {number}: not converted</h2>
      <p>This imported step could not be turned into a library step. Its original text:</p>
      <pre className="code source" tabIndex={0} aria-label="Original text of the step">{step.source}</pre>
      <Field label="Replace it with" id="step-action" hint="The new step starts with the first element or page. Change it after.">{(id) => <select id={id} value="" onChange={(event) => {
        const next = convert(project, step, event.target.value as ActionId);
        if (next) set(next);
      }}>
        <option value="" disabled>Choose an action</option>
        {actions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}
      </select>}</Field>
      {tools}
    </section>;
  }

  const action = actionOf(step);
  const elementRef = 'element' in step ? step.element : null;
  const found = elementRef ? usage(project, elementRef) : null;
  const [pageId = '', elementId = ''] = elementRef?.split('.') ?? [];
  const element = project.pages.find((page) => page.id === pageId)?.elements.find((item) => item.id === elementId);
  const flow = step.action === 'flow' ? project.flows.find((item) => item.id === step.flow) : undefined;

  const stopSharingElement = act(async () => {
    if (!element || !elementRef) return;
    const page = project.pages.find((item) => item.id === pageId);
    if (!page) return;
    const id = idFromName(`${element.id}_${test.id}`, page.elements.map((item) => item.id));
    const copy = {...structuredClone(element), id, name: `${element.name} (own copy for ${test.name})`};
    if (!await save({type: 'edit-page', id: page.id, change: (current) => ({...current, elements: [...current.elements, copy]})})) return;
    if (await save({type: 'edit-test', id: test.id, change: (content) => ({...content, steps: replaceStep(content.steps, path, {...step, element: `${page.id}.${id}`} as Step)})},
      `This step now uses its own copy, ${copy.name}. Changes to ${element.name} no longer reach it.`)) onSelect([...path]);
  });

  const stopSharingFlow = act(async () => {
    if (!flow || step.action !== 'flow') return;
    const id = idFromName(`${flow.id}_${test.id}`, project.flows.map((item) => item.id));
    const {history: _history, ...rest} = structuredClone(flow);
    const copy = {...rest, id, name: `${flow.name} (own copy for ${test.name})`, version: 1};
    if (!await save({type: 'add-flow', flow: copy})) return;
    await save({type: 'edit-test', id: test.id, change: (content) => ({...content, steps: replaceStep(content.steps, path, {...step, flow: id})})},
      `This step now uses its own copy, ${copy.name}. Changes to ${flow.name} no longer reach it.`);
  });

  const saveAsFlow = act(async () => {
    const name = flowName?.trim();
    if (!name) return;
    const id = idFromName(name, project.flows.map((item) => item.id));
    const {note, ...inner} = step;
    if (!await save({type: 'add-flow', flow: {id, name, module: 'common', version: 1, inputs: [], steps: [inner]}})) return;
    if (await save({type: 'edit-test', id: test.id, change: (content) => ({...content, steps: replaceStep(content.steps, path, {action: 'flow', flow: id, args: {}, ...(note ? {note} : {})})})},
      `Saved as the flow ${name}. Other tests can use it now.`)) setFlowName(null);
  });

  return <section className="card" aria-labelledby="step-title">
    <h2 id="step-title">Step {number}: {stepText(project, step)}</h2>
    <div className="stack">
      <Field label="Action" id="step-action">{(id) => <select id={id} value={action} onChange={(event) => {
        const next = convert(project, step, event.target.value as ActionId);
        if (next) set(next);
      }}>{actions.map((item) => <option key={item.id} value={item.id}>{item.label}</option>)}</select>}</Field>

      {step.action === 'open' && <>
        <Field label="Page" id="step-open-page">{(id) => <select id={id} value={step.page} onChange={(event) => set({...step, page: event.target.value})}>
          {project.pages.map((page) => <option key={page.id} value={page.id}>{page.name}{page.path ? ` (${page.path})` : ''}</option>)}
        </select>}</Field>
        {(step.path || project.pages.find((page) => page.id === step.page)?.path === null) && (step.path
          ? <ValueEditor project={project} test={test} value={step.path} id="step-path" label="Address" onChange={(path) => set({...step, path})} />
          : <button onClick={() => set({...step, path: {literal: '/'}})}>Give an address</button>)}
      </>}

      {elementRef && <>
        <ElementPicker project={project} value={elementRef} onChange={(ref) => set(withElement(project, step, ref))} />
        {found && <p className="muted">{found.tests.length > 1 || found.flows.length
          ? `Shared by ${countText(found.tests.length, 'test')}${found.flows.length ? ` and ${countText(found.flows.length, 'flow')}` : ''}. Changing it updates all of them.`
          : 'Only this test uses it.'}</p>}
        {element && <ol className="selectors">{element.selectors.map((selector, index) => <li key={index}>{selectorText(selector)}</li>)}</ol>}
        <div className="row">
          <a className="button" href={`#components/page/${pageId}/${elementId}`}>Change shared element</a>
          {found && found.tests.length + found.flows.length > 1 && <button onClick={stopSharingElement}>Stop sharing</button>}
        </div>
      </>}

      {step.action === 'fill' && <ValueEditor project={project} test={test} value={step.value} id="step-value" label="Value"
        secret={isSecret(project, step.element)} onChange={(value) => set({...step, value})} />}
      {step.action === 'check' && step.check !== 'element_visible' && <ValueEditor project={project} test={test} value={step.value} id="step-value"
        label={step.check === 'url_contains' ? 'Part of the address' : 'Text'} onChange={(value) => set({...step, value})} />}

      {step.action === 'flow' && <>
        <Field label="Flow" id="step-flow">{(id) => <select id={id} value={step.flow} onChange={(event) => set({...step, flow: event.target.value, args: requiredArgs(project, event.target.value, step.args)})}>
          {project.flows.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>}</Field>
        {flow?.inputs.map((input) => {
          const given = step.args[input.id];
          return <div key={input.id}>
            {given
              ? <ValueEditor project={project} test={test} value={given} id={`arg-${input.id}`} label={`Input: ${input.id}`}
                secret={/pass/i.test(input.id)} onChange={(value) => set({...step, args: {...step.args, [input.id]: value}})} />
              : <p><strong>Input: {input.id}</strong> <span className="muted">uses the usual value <code>{input.default}</code></span></p>}
            {input.default !== undefined && (given
              ? <button className="link" onClick={() => {
                const {[input.id]: _removed, ...args} = step.args;
                set({...step, args});
              }}>Use the usual value</button>
              : <button className="link" onClick={() => set({...step, args: {...step.args, [input.id]: {literal: input.default ?? ''}}})}>Pass another value</button>)}
          </div>;
        })}
        {flow && <p className="muted">{(() => {
          const users = flowUsage(project, flow.id).tests.length;
          return users > 1 ? `Shared by ${countText(users, 'test')}. Changing it updates all of them.` : 'Only this test uses it.';
        })()}</p>}
        <div className="row">
          <a className="button" href={`#components/flow/${step.flow}`}>Open the flow</a>
          {flow && flowUsage(project, flow.id).tests.length > 1 && <button onClick={stopSharingFlow}>Stop sharing</button>}
        </div>
      </>}

      {parent?.action === 'rule'
        ? <p>Runs only when the environment {parent.when.is === 'equal' ? 'is' : 'is not'} {envName(parent.when.value)}. <button className="link" onClick={() => onSelect(parentPath)}>Change the condition</button></p>
        : <div><button onClick={() => {
          const other = project.environments.find((env) => env.id !== project.project.defaultEnvironment) ?? project.environments[0];
          if (other) editSteps((steps) => wrapInRule(steps, path, {subject: 'environment', is: 'not', value: other.id}), [...path]);
        }}>Run only in some environments</button></div>}

      <Field label="Note" id="step-note" hint="Exported as a comment above the step.">{(id) => <TextCommit id={id} value={step.note ?? ''}
        onCommit={(note) => set(withNote(step, note))} />}</Field>

      {flowName !== null && <form className="row" onSubmit={(event) => {
        event.preventDefault();
        saveAsFlow();
      }}>
        <Field label="Name of the new flow" id="save-flow-name">{(id) => <input id={id} type="text" value={flowName} autoFocus onChange={(event) => setFlowName(event.target.value)} />}</Field>
        <button type="submit" disabled={!flowName.trim()}>Save flow</button>
      </form>}
    </div>
    {tools}
  </section>;
}

/**
 * The step pointing at another element. A password field never keeps typed text: the value becomes a
 * variable, preferring one whose name mentions a password.
 */
function withElement(project: Project, step: Step, ref: string): Step {
  if (step.action !== 'fill' || !isSecret(project, ref) || !('literal' in step.value)) return {...step, element: ref} as Step;
  const variables = project.variables.filter((variable) => variable.kind === 'env').map((variable) => variable.id);
  const variable = variables.find((id) => /pass/i.test(id)) ?? variables.find((id) => id !== 'base_url') ?? variables[0];
  return variable ? {...step, element: ref, value: {var: variable}} : {...step, element: ref, value: {literal: ''}};
}

function withNote(step: Step, note: string): Step {
  const {note: _old, ...rest} = step;
  return (note.trim() ? {...rest, note: note.trim()} : rest);
}

function PythonPanel({project, test, path, number}: {project: Project; test: Test; path: StepPath | null; number: number | undefined}) {
  const [whole, setWhole] = useState(false);
  const step = useMemo(() => path ? stepPreview(project, test.id, path) : null, [project, test.id, path]);
  const file = useMemo(() => whole ? testPreview(project, test.id) : null, [project, test.id, whole]);
  const errors = (step && !step.ok ? step.errors : []).concat(file && !file.ok ? file.errors : []);
  return <section aria-labelledby="python-title" className="python-panel">
    <h2 id="python-title">{whole ? 'Python for the whole test' : number ? `Python for step ${number}` : 'Python'}</h2>
    {errors.length
      ? <div className="notice error"><strong className="error">The Python cannot be generated until these are fixed:</strong><ul>{errors.map((error) => <li key={error}>{error}</li>)}</ul></div>
      : whole && file?.ok
        ? <><p className="mono muted">{file.path}</p><pre className="code dark" tabIndex={0} aria-label="Python for the whole test">{file.text}</pre></>
        : step?.ok
          ? <pre className="code dark" tabIndex={0} aria-label={`Python for step ${number ?? ''}`}>{dedent(step.lines).join('\n')}</pre>
          : <p className="muted">Select a step to see its Python.</p>}
    <p className="muted" style={{marginTop: 8}}>Updates as you edit. <button className="link" onClick={() => setWhole(!whole)}>{whole ? 'Show the selected step' : 'See the whole file'}</button></p>
  </section>;
}

/** Remove the indentation the lines share, so a step reads from the left edge. */
function dedent(lines: string[]): string[] {
  const indent = Math.min(...lines.filter((line) => line.trim()).map((line) => line.length - line.trimStart().length));
  return Number.isFinite(indent) ? lines.map((line) => line.slice(indent)) : lines;
}

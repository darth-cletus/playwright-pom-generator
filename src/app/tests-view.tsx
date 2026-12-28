// Wireframes 01 (test library) and 06 (new test): L1 to L3, E2 and the suite prompt.
import {useMemo, useState} from 'react';
import {countText, exportProject, exportZip, idFromName, stepLines, walk, type Project, type Step, type Test, type TestStatus} from '../core/library';
import type {Library} from './store';
import {act, changedText, download, Field, Status, statusOrder, statusWord} from './ui';

type Selection = {kind: 'suite'; id: string} | {kind: 'archived'};

export function stepCount(steps: readonly Step[]): number {
  return [...walk(steps)].filter((step) => step.action !== 'rule').length;
}

export function TestsView({library, project}: {library: Library; project: Project}) {
  const live = project.tests.filter((test) => !test.archived);
  const archived = project.tests.filter((test) => test.archived);
  const [where, setWhere] = useState<Selection>(() => ({kind: 'suite', id: project.suites[0]?.id ?? ''}));
  const [creating, setCreating] = useState(project.tests.length === 0);
  const [openTest, setOpenTest] = useState<string | null>(null);
  const suite = where.kind === 'suite' ? project.suites.find((item) => item.id === where.id) ?? project.suites[0] : undefined;

  if (creating) return <NewTest library={library} project={project} suite={suite?.id} onDone={(id) => {
    setCreating(false);
    if (id) {
      const test = project.tests.find((item) => item.id === id);
      setWhere({kind: 'suite', id: test?.suite ?? suite?.id ?? ''});
      setOpenTest(id);
    }
  }} />;

  const shown = where.kind === 'archived' ? archived : live.filter((test) => test.suite === suite?.id);
  const heading = where.kind === 'archived' ? 'Archived tests' : suite?.name ?? 'Tests';
  return <>
    <div className="page-head">
      <div>
        <h1>{heading}</h1>
        <p className="muted">{where.kind === 'archived'
          ? 'Archived tests are never exported. Restore one to use it again.'
          : `${countText(shown.length, 'test')} in this suite, ${live.length} in the project`}</p>
      </div>
      <div className="actions">
        <a className="button" href="#transfer">Import</a>
        <button className="primary" onClick={() => setCreating(true)}>New test</button>
      </div>
    </div>
    <div className="layout">
      <SuiteList library={library} project={project} where={where} onSelect={(next) => {
        setWhere(next);
        setOpenTest(null);
      }} />
      <div className="stack">
        {openTest && project.tests.some((test) => test.id === openTest)
          ? <TestDetail library={library} project={project} id={openTest} onClose={() => setOpenTest(null)} />
          : <TestTable key={where.kind === 'archived' ? '*archived' : suite?.id} library={library} project={project} tests={shown}
            archivedView={where.kind === 'archived'} onOpen={setOpenTest} onNew={() => setCreating(true)} />}
      </div>
    </div>
  </>;
}

function SuiteList({library, project, where, onSelect}: {library: Library; project: Project; where: Selection; onSelect: (where: Selection) => void}) {
  const [adding, setAdding] = useState(false);
  const [name, setName] = useState('');
  const counts = new Map<string, number>();
  for (const test of project.tests) if (!test.archived) counts.set(test.suite, (counts.get(test.suite) ?? 0) + 1);
  const archived = project.tests.filter((test) => test.archived).length;

  const add = act(async () => {
    const id = idFromName(name, project.suites.map((item) => item.id));
    if (await library.edit({type: 'settings', change: (settings) => ({...settings, suites: [...settings.suites, {id, name: name.trim()}]})}, `Added the suite ${name.trim()}.`)) {
      setAdding(false);
      setName('');
      onSelect({kind: 'suite', id});
    }
  });

  return <nav aria-label="Suites">
    <h2>Suites</h2>
    <ul className="side">
      {project.suites.map((item) => <li key={item.id}>
        <button aria-current={where.kind === 'suite' && where.id === item.id ? 'true' : undefined} onClick={() => onSelect({kind: 'suite', id: item.id})}>
          <span>{item.name}</span><span className="muted">{counts.get(item.id) ?? 0}</span>
        </button>
      </li>)}
      {archived > 0 && <li>
        <button aria-current={where.kind === 'archived' ? 'true' : undefined} onClick={() => onSelect({kind: 'archived'})}>
          <span>Archived</span><span className="muted">{archived}</span>
        </button>
      </li>}
    </ul>
    {adding
      ? <form className="stack" onSubmit={(event) => {
        event.preventDefault();
        if (name.trim()) add();
      }}>
        <Field label="Suite name" id="new-suite-name">{(id) => <input id={id} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}</Field>
        <div className="row"><button type="submit" disabled={!name.trim()}>Add suite</button><button type="button" onClick={() => setAdding(false)}>Cancel</button></div>
      </form>
      : <button onClick={() => setAdding(true)}>New suite</button>}
  </nav>;
}

function TestTable({library, project, tests, archivedView, onOpen, onNew}: {
  library: Library; project: Project; tests: Test[]; archivedView: boolean; onOpen: (id: string) => void; onNew: () => void;
}) {
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<TestStatus | ''>('');
  const [selected, setSelected] = useState<string[]>([]);
  const changes = library.open?.changes ?? {};
  const needle = query.trim().toLowerCase();
  const shown = tests.filter((test) => (!status || test.status === status)
    && (!needle || test.name.toLowerCase().includes(needle) || test.tags.some((tag) => tag.includes(needle))));
  const chosen = selected.filter((id) => tests.some((test) => test.id === id));
  const allShown = shown.length > 0 && shown.every((test) => chosen.includes(test.id));

  const toggle = (id: string) => setSelected((current) => current.includes(id) ? current.filter((item) => item !== id) : [...current, id]);

  return <>
    <div className="row" role="search">
      <Field label="Find a test" id="find-test">{(id) => <input id={id} type="search" value={query} placeholder="Name or tag" onChange={(event) => setQuery(event.target.value)} />}</Field>
      <div>
        <label htmlFor="status-filter">Status</label>
        <select id="status-filter" value={status} onChange={(event) => setStatus(event.target.value as TestStatus | '')}>
          <option value="">All</option>
          {statusOrder.map((item) => <option key={item} value={item}>{statusWord(item)}</option>)}
        </select>
      </div>
    </div>
    {chosen.length > 0 && <BulkBar library={library} project={project} ids={chosen} archivedView={archivedView} onDone={() => setSelected([])} />}
    {tests.length === 0
      ? <div className="card empty">
        {archivedView ? <p>No archived tests.</p> : <>
          <p>No tests in this suite yet.</p>
          <button onClick={onNew}>New test</button>
        </>}
      </div>
      : shown.length === 0
        ? <div className="card empty"><p>No tests match {needle ? `\u201c${query.trim()}\u201d` : 'this filter'}.</p>
          <button onClick={() => {
            setQuery('');
            setStatus('');
          }}>Clear the filter</button></div>
        : <div className="table-box">
          <table>
            <caption className="visually-hidden">Tests</caption>
            <thead><tr>
              <th scope="col"><input type="checkbox" aria-label="Select all shown tests" checked={allShown} onChange={() => setSelected(allShown ? [] : shown.map((test) => test.id))} /></th>
              <th scope="col">Test</th><th scope="col">Status</th><th scope="col">Steps</th><th scope="col">Tag</th><th scope="col">Changed</th>
            </tr></thead>
            <tbody>
              {shown.map((test) => <tr key={test.id} className={chosen.includes(test.id) ? 'selected' : undefined}>
                <td><input type="checkbox" aria-label={`Select ${test.name}`} checked={chosen.includes(test.id)} onChange={() => toggle(test.id)} /></td>
                <td><button className="link" onClick={() => onOpen(test.id)}>{test.name}</button></td>
                <td><Status status={test.status} /></td>
                <td>{stepCount(test.steps)}</td>
                <td>{test.tags.join(', ')}</td>
                <td>{changedText(changes[`test:${test.id}`])}</td>
              </tr>)}
            </tbody>
          </table>
        </div>}
  </>;
}

function BulkBar({library, project, ids, archivedView, onDone}: {library: Library; project: Project; ids: string[]; archivedView: boolean; onDone: () => void}) {
  const [target, setTarget] = useState(project.suites[0]?.id ?? '');
  const [tag, setTag] = useState('');
  const [confirmDelete, setConfirmDelete] = useState(false);
  const tests = ids.map((id) => project.tests.find((test) => test.id === id)).filter((test): test is Test => !!test);
  const word = countText(tests.length, 'test');

  const each = (make: (test: Test) => Parameters<Library['edit']>[0], done: string) => act(async () => {
    for (const test of tests) if (!await library.edit(make(test))) return;
    library.notify({tone: 'success', text: done});
    onDone();
  });

  if (archivedView) return <div className="bulk" aria-label="Selected tests">
    <strong>{tests.length} selected</strong>
    <button onClick={each((test) => ({type: 'unarchive-test', id: test.id}), `Restored ${word}.`)}>Restore</button>
    {confirmDelete
      ? <>
        <span className="error">Delete {word} for good? This cannot be undone.</span>
        <button className="danger" onClick={each((test) => ({type: 'delete-test', id: test.id}), `Deleted ${word}.`)}>Delete for good</button>
        <button onClick={() => setConfirmDelete(false)}>Cancel</button>
      </>
      : <button className="danger" onClick={() => setConfirmDelete(true)}>Delete</button>}
  </div>;

  const duplicate = act(async () => {
    const taken = project.tests.map((test) => test.id);
    for (const test of tests) {
      const id = idFromName(`${test.id}_copy`, taken);
      taken.push(id);
      const {name, suite, tags, dataTable, steps} = test;
      if (!await library.edit({type: 'add-test', test: {id, name: `${name} copy`, suite, tags, steps, ...(dataTable ? {dataTable} : {})}})) return;
    }
    library.notify({tone: 'success', text: `Duplicated ${word} as drafts.`});
    onDone();
  });

  const exportChosen = () => {
    const result = exportProject({...project, tests: tests});
    if (!result.ok) {
      library.notify({tone: 'error', text: 'Fix these before exporting:', items: result.errors});
      return;
    }
    download(`${idFromName(project.project.name)}.zip`, exportZip(result.files, idFromName(project.project.name)), 'application/zip');
    const left = result.report.leftOut.map((item) => `${item.test}: ${item.reason}`);
    library.notify(left.length
      ? {tone: 'warning', text: `Exported ${countText(result.report.included.length, 'test')}. Left out:`, items: left}
      : {tone: 'success', text: `Exported ${word}.`});
  };

  return <div className="bulk" aria-label="Selected tests">
    <strong>{tests.length} selected</strong>
    <span className="row" style={{gap: 6}}>
      <label className="visually-hidden" htmlFor="move-to">Move to suite</label>
      <select id="move-to" value={target} onChange={(event) => setTarget(event.target.value)} style={{width: 'auto', minHeight: 44}}>
        {project.suites.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select>
      <button onClick={each((test) => ({type: 'organize-test', id: test.id, suite: target}), `Moved ${word}.`)}>Move</button>
    </span>
    <span className="row" style={{gap: 6}}>
      <label className="visually-hidden" htmlFor="add-tag">Tag to add</label>
      <input id="add-tag" type="text" placeholder="Tag" value={tag} onChange={(event) => setTag(event.target.value)} style={{width: 140}} />
      <button disabled={!tag.trim()} onClick={() => {
        const name = idFromName(tag);
        each((test) => ({type: 'organize-test', id: test.id, tags: test.tags.includes(name) ? test.tags : [...test.tags, name]}), `Tagged ${word} ${name}.`)();
        setTag('');
      }}>Add tag</button>
    </span>
    <button onClick={duplicate}>Duplicate</button>
    <button onClick={exportChosen}>Export</button>
    <button onClick={each((test) => ({type: 'archive-test', id: test.id}), `Archived ${word}. Find them under Archived.`)}>Archive</button>
  </div>;
}

function TestDetail({library, project, id, onClose}: {library: Library; project: Project; id: string; onClose: () => void}) {
  const test = project.tests.find((item) => item.id === id);
  const lines = useMemo(() => test ? stepLines(project, test.steps) : [], [project, test]);
  if (!test) return null;
  const suite = project.suites.find((item) => item.id === test.suite);
  return <section className="card" aria-labelledby="test-title">
    <header>
      <div>
        <h2 id="test-title">{test.name}</h2>
        <p className="muted">{[suite?.name, `version ${test.version}`, ...(test.tags.length ? [test.tags.join(', ')] : [])].join(' \u00b7 ')} {'\u00b7'} <code>test_{test.id}</code></p>
      </div>
      <button onClick={onClose}>Back to the list</button>
    </header>
    <div className="row" style={{marginBottom: 16}}>
      <span><Status status={test.status} /></span>
      {test.archived
        ? <button onClick={act(() => library.edit({type: 'unarchive-test', id}, `Restored ${test.name}.`))}>Restore</button>
        : <>
          {statusOrder.filter((status) => status !== test.status).map((status) =>
            <button key={status} onClick={act(() => library.edit({type: 'set-test-status', id, status}, `${test.name} is now ${statusWord(status).toLowerCase()}.`))}>Mark as {statusWord(status).toLowerCase()}</button>)}
          <button onClick={act(async () => {
            if (await library.edit({type: 'archive-test', id}, `Archived ${test.name}.`)) onClose();
          })}>Archive</button>
        </>}
    </div>
    {lines.length
      ? <ol className="steps">{lines.map((line, index) => <li key={index} className={line.depth ? 'nested' : undefined}>{line.text}</li>)}</ol>
      : <p className="muted">This test has no steps yet.</p>}
  </section>;
}

function NewTest({library, project, suite, onDone}: {library: Library; project: Project; suite?: string; onDone: (id?: string) => void}) {
  const [name, setName] = useState('');
  const [suiteId, setSuiteId] = useState(suite ?? project.suites[0]?.id ?? '');
  const [suiteName, setSuiteName] = useState('');
  const [tags, setTags] = useState('');
  const [page, setPage] = useState('');
  const [source, setSource] = useState(project.tests.find((test) => !test.archived)?.id ?? '');
  const needSuite = project.suites.length === 0;
  const ready = !!name.trim() && (needSuite ? !!suiteName.trim() : !!suiteId);

  const create = (steps: Step[], from?: Test) => act(async () => {
    let chosen = suiteId;
    if (needSuite) {
      chosen = idFromName(suiteName);
      const added = await library.edit({type: 'settings', change: (settings) => ({...settings, suites: [...settings.suites, {id: chosen, name: suiteName.trim()}]})});
      if (!added) return;
    }
    const id = idFromName(name, project.tests.map((test) => test.id));
    const tagList = [...new Set(tags.split(',').map((tag) => tag.trim()).filter(Boolean).map((tag) => idFromName(tag)))];
    const dataTable = from?.dataTable;
    if (await library.edit({type: 'add-test', test: {id, name: name.trim(), suite: chosen, tags: tagList, steps, ...(dataTable ? {dataTable} : {})}},
      `Created ${name.trim()} as a draft.`)) onDone(id);
  });

  const first: Step[] = page ? [{action: 'open', page}] : [];
  const copyFrom = project.tests.find((test) => test.id === source);
  return <>
    <div className="page-head">
      <div><h1>New test</h1><p className="muted">You can change all of this later.</p></div>
      <div className="actions"><button onClick={() => onDone()}>Cancel</button></div>
    </div>
    <div className="layout" style={{gridTemplateColumns: 'minmax(0, 1fr) minmax(0, 1fr)'}}>
      <form className="card stack" onSubmit={(event) => event.preventDefault()} aria-label="Test details">
        <Field label="Name" id="test-name">{(id) => <input id={id} type="text" value={name} autoFocus onChange={(event) => setName(event.target.value)} />}</Field>
        <Field label="First page" id="first-page" hint={project.pages.find((item) => item.id === page)?.path
          ? `The test will store the page as ${project.pages.find((item) => item.id === page)?.path ?? ''}, so it suits every environment.` : undefined}>
          {(id) => <select id={id} value={page} onChange={(event) => setPage(event.target.value)}>
            <option value="">None yet</option>
            {project.pages.map((item) => <option key={item.id} value={item.id}>{item.name}</option>)}
          </select>}
        </Field>
        {needSuite
          ? <Field label="Suite" id="new-test-suite" hint="Every test belongs to a suite. Name the first one, such as Checkout.">
            {(id) => <input id={id} type="text" value={suiteName} onChange={(event) => setSuiteName(event.target.value)} />}
          </Field>
          : <fieldset>
            <legend>Suite</legend>
            {project.suites.map((item) => <label key={item.id} className="check">
              <input type="radio" name="suite" value={item.id} checked={suiteId === item.id} onChange={() => setSuiteId(item.id)} />{item.name}
            </label>)}
          </fieldset>}
        <Field label="Tags" id="test-tags" hint="Separate tags with commas. Tags become pytest markers.">
          {(id) => <input id={id} type="text" value={tags} onChange={(event) => setTags(event.target.value)} />}
        </Field>
      </form>
      <div className="stack">
        <section className="card">
          <h2>Record it</h2>
          <p>Use the site as a customer would. Each click and entry becomes a step you can read.</p>
          <button disabled aria-describedby="record-note">Start recording</button>
          <p id="record-note" className="muted" style={{marginTop: 8}}>Recording into the library is not available yet. Build the test step by step for now.</p>
        </section>
        <section className="card">
          <h2>Or start another way</h2>
          <div className="stack">
            <div className="row">
              <div className="grow"><h3>Build it step by step</h3><p className="muted">Save an empty draft now and add its steps in the test editor.</p></div>
              <button className="primary" disabled={!ready} onClick={create(first)}>Build empty draft</button>
            </div>
            <div className="row">
              <div className="grow">
                <h3>Copy an existing test</h3>
                <p className="muted">Keep its steps, then change what differs.</p>
                <label className="visually-hidden" htmlFor="copy-source">Test to copy</label>
                <select id="copy-source" value={source} onChange={(event) => setSource(event.target.value)} disabled={!project.tests.length}>
                  {!project.tests.length && <option value="">No tests yet</option>}
                  {project.tests.filter((test) => !test.archived).map((test) => <option key={test.id} value={test.id}>{test.name}</option>)}
                </select>
              </div>
              <button disabled={!ready || !copyFrom} onClick={copyFrom ? create(copyFrom.steps, copyFrom) : undefined}>Copy test</button>
            </div>
          </div>
          {!ready && <p className="muted" style={{marginTop: 12}}>Give the test a name{needSuite ? ' and a suite' : ''} first.</p>}
        </section>
      </div>
    </div>
  </>;
}

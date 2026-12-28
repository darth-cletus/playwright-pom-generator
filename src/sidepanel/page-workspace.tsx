import {handleAsync} from './handle-async';
import {required} from '../core/required';
import {messageOf} from './messages';
import {useState} from 'react';
import {expandTestSequence, generateProject, newArtifactId, pageUsage, savePageSnapshot, testSequence, type Project, type SavedPage} from '../core/project';
import {serializePage, type ElementModel, type PageModel} from '../core/model';
import {generate} from '../core/python';
import {pytestPackageZip} from '../core/python-package';
import {readPageModel} from '../core/review';
import {identifier} from '../core/python-names';
import {recordingToken} from '../core/workflow';
import {overlappingPages, scanElementStatus, scanPageAssociation} from '../core/page-maintenance';
import {ElementMaintenance, type ObserveLocators} from './element-maintenance';
import type {ExecuteProject} from './project-workspace';

export function PageWorkspace({project, scan, download, execute, setStatus, visible, busy,
  pageId, elementId, selectPage, selectElement, openTest, observeLocators}: {
  project: Project; scan: PageModel | null; download: (name: string, blob: Blob) => void;
  execute: ExecuteProject; setStatus: (message: string) => void; visible: boolean; busy: boolean;
  pageId: string; elementId: string; selectPage: (id: string) => void; selectElement: (id: string) => void;
  openTest: (id: string) => void; observeLocators: ObserveLocators;
}) {
  const [pageName, setPageName] = useState('');
  const [filter, setFilter] = useState('');
  const [elementName, setElementName] = useState('');
  const [scanElement, setScanElement] = useState('');
  const [elementFilter, filterElements] = useState('');
  const [newElement, createElement] = useState(false);
  const [confirm, setConfirm] = useState('');
  const [discovery, setDiscovery] = useState<{project: Project; scan: PageModel; destination: string; excluded: string[]}>();
  const page = project.pages.find(item => item.id === pageId);
  const element = page?.model.elements.find(item => item.id === elementId);
  const creatingElement = newElement && !element;
  const overlaps = page ? overlappingPages(project, page) : [];
  const scanned = scan?.elements.find(item => item.id === scanElement);
  const {workflows: affected, tests: dependentTests} = page ? pageUsage(project, page.id) : {workflows: [], tests: []};
  function run(action: () => void) {
    try {action();} catch (error) {setStatus(messageOf(error));}
  }
  async function updatePage(next: SavedPage, message: string, maintenance?: true) {
    return Boolean(await execute({kind: 'save-page', project: project.id, page: next, maintenance}, message));
  }
  async function addPage(next: SavedPage, maintenance?: true) {
    if (!await updatePage(next, 'Page object saved.', maintenance)) return false;
    selectPage(next.id);
    selectElement('');
    return true;
  }

  const association = scan ? scanPageAssociation(project, scan) : [];
  const destination = project.pages.find(item => item.id === discovery?.destination);
  const reviewRows = discovery?.scan.elements.filter(item => item.selected && !item.stale)
    .map(item => ({item, status: scanElementStatus(destination, item)})) ?? [];
  const additions = reviewRows.filter(({item, status}) => status !== 'reuse' && !discovery?.excluded.includes(item.id));
  const reviewBlocked = additions.some(({status}) => status === 'conflict');
  const {workflows: elementWorkflows, tests: elementTests} = page && element
    ? pageUsage(project, page.id, element.id) : {workflows: [], tests: []};

  function beginDiscovery(prefer?: string) {
    if (!scan) return;
    const destination = prefer ?? (association?.length === 1 ? required(association[0]).id : association?.length === 0 ? 'new' : '');
    setDiscovery({project, scan, destination, excluded: []});
  }

  async function applyDiscovery() {
    if (!discovery || discovery.project !== project || !additions.length || reviewBlocked) return;
    try {
      const selected = new Set(additions.map(({item}) => item.id));
      const saved = savePageSnapshot(pageName.trim() || discovery.scan.className,
        {...discovery.scan, elements: discovery.scan.elements.filter(item => selected.has(item.id))});
      const names = new Set(destination?.model.elements.map(item => identifier(item.name)));
      const elements = saved.model.elements.map(item => {
        const base = identifier(item.name);
        let name = base;
        for (let suffix = 2; names.has(name); suffix++) name = base + '_' + suffix;
        names.add(name);
        return {...item, name};
      });
      if (destination) {
        if (!await updatePage({...destination, model: {...destination.model,
          elements: [...destination.model.elements, ...elements]}}, 'Selected scanned elements added.', true)) return;
        selectPage(destination.id);
        selectElement('');
      } else {
        const className = project.pages.some(item => item.model.className === saved.model.className)
          ? identifier(saved.name) : saved.model.className;
        if (!await addPage({...saved, model: {...saved.model, className, elements},
          recordingState: recordingToken(discovery.scan.application?.stateLabel)}, true)) return;
      }
      setDiscovery(undefined);
    } catch (error) {setStatus(messageOf(error));}
  }

  async function saveElement(next: ElementModel) {
    if (!page) return false;
    const elements = element && !creatingElement ? page.model.elements.map(item => item.id === next.id ? next : item)
      : [...page.model.elements, next];
    if (!await updatePage({...page, model: {...page.model, elements}}, 'Element definition saved.', true)) return false;
    createElement(false);
    selectElement(next.id);
    return true;
  }
  return <fieldset disabled={busy} hidden={!visible}><section data-workspace="Pages" id="workspace-pages" aria-label="Pages workspace">
    <h2>Pages</h2>
    {!project.pages.length && <p>Scan the active page and save selected elements as a shared page object.</p>}
    <h3>Page object library</h3>
    <label>Page object name <input value={pageName} maxLength={100} onChange={event => setPageName(event.target.value)}/></label>
    <button disabled={!scan} onClick={() => beginDiscovery()}>Review scan discoveries</button>
    <button disabled={!scan || !pageName.trim()} onClick={() => beginDiscovery('new')}>Save current scan as new page object</button>
    <form onSubmit={event => {
      event.preventDefault();
      const fields = new FormData(event.currentTarget);
      void addPage({id: newArtifactId(), name: pageName, model: {url: fieldText(fields.get('url')).trim(),
        className: fieldText(fields.get('class')).trim(), elements: []}}, true);
    }}>
      <label>New page class <input name="class" maxLength={100} required/></label>
      <label>New page URL <input name="url" type="url" maxLength={512}/></label>
      <button type="submit" disabled={!pageName.trim()}>Create manual page</button>
    </form>
    {discovery && <section className="shell-card" aria-label="Scan discovery review">
      <h3>Scan discovery review</h3>
      {discovery.project !== project && <p role="alert">The project changed. Cancel and review the scan again.</p>}
      <label>Discovery destination <select value={discovery.destination} onChange={event =>
        setDiscovery({...discovery, destination: event.target.value, excluded: []})}>
        <option value="">Choose a destination</option>
        <option value="new">Create a shared page</option>
        {project.pages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <ul>{reviewRows.map(({item, status}) => <li key={item.id}>
        <label><input type="checkbox" checked={status !== 'reuse' && !discovery.excluded.includes(item.id)}
          disabled={status === 'reuse'} onChange={event => setDiscovery({...discovery, excluded: event.target.checked
            ? discovery.excluded.filter(id => id !== item.id) : [...discovery.excluded, item.id]})}/>
          {item.name} · {status === 'reuse' ? 'Shared match' : status === 'new' ? 'Proposed addition' : 'Conflicting locator. Exclude or repair explicitly.'}
        </label>
      </li>)}</ul>
      <button disabled={!discovery.destination || !additions.length || reviewBlocked || discovery.project !== project}
        onClick={() => void applyDiscovery()}>Commit reviewed discoveries</button>
      <button onClick={() => setDiscovery(undefined)}>Cancel discovery review</button>
    </section>}
    <label>Filter saved pages <input value={filter} onChange={event => setFilter(event.target.value)}/></label>
    <label>Saved page object <select aria-label="Saved page object" value={page?.id ?? ''} onChange={event => {
      selectPage(event.target.value);
      selectElement('');
      createElement(false);
    }}>
      <option value="">Select saved page</option>
      {project.pages.filter(item => item.id === pageId || [item.name, item.model.url, item.routePattern].join(' ').toLowerCase().includes(filter.toLowerCase()))
        .map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>
    <label>Import page object JSON <input type="file" accept=".json" onChange={handleAsync(async event => {
      const file = event.target.files?.[0];
      event.target.value = '';
      if (!file) return;
      try {
        if (file.size > 1_000_000) throw Error('Choose a page object JSON file under 1 MB.');
        const model = readPageModel(await file.text());
        await addPage(savePageSnapshot(pageName.trim() || model.className, model));
      } catch (error) {setStatus(messageOf(error));}
    })}/></label>
    {scan && (association?.length ? <p>Saved pages for this URL {association.map(item => item.name).join(', ')}</p> :
      !association && <p>Page association needs explicit review.</p>)}
    {page && <>
      <p>{page.name} · {page.model.elements.length} elements</p>
      {(page.routePattern || page.model.url) && <small>{page.routePattern || page.model.url}</small>}
      {overlaps.length > 0 && <p role="status">URL associations overlap with {overlaps.map(item => item.name).join(', ')}.</p>}
      <form key={page.id + '/' + (page.routePattern ?? '')} onSubmit={event => {
        event.preventDefault();
        const routePattern = fieldText(new FormData(event.currentTarget).get('pattern')).trim();
        void updatePage({...page, routePattern: routePattern || undefined}, 'Page route association saved.');
      }}>
        <label>Page route pattern <input name="pattern" defaultValue={page.routePattern ?? ''} maxLength={250} placeholder="/products/:id"/></label>
        <button type="submit">Save page route association</button>
      </form>
      <form key={JSON.stringify([page.id, page.name, page.description, page.model.url, page.model.className, page.recordingState])}
        onSubmit={event => {
          event.preventDefault();
          const fields = new FormData(event.currentTarget);
          void updatePage({...page, name: fieldText(fields.get('name')).trim(), description: fieldText(fields.get('description')),
            recordingState: fieldText(fields.get('state')).trim() || undefined, model: {...page.model,
              url: fieldText(fields.get('url')).trim(), className: fieldText(fields.get('class')).trim()}}, 'Page definition saved.', true);
        }}>
        <label>Saved page name <input name="name" defaultValue={page.name} maxLength={100} required/></label>
        <label>Generated page class <input name="class" defaultValue={page.model.className} maxLength={100} required/></label>
        <label>Saved page URL <input name="url" type="url" defaultValue={page.model.url} maxLength={512}/></label>
        <label>Recording state marker <input name="state" defaultValue={page.recordingState ?? ''} maxLength={48}/></label>
        <label>Page description <textarea name="description" defaultValue={page.description ?? ''} maxLength={500}/></label>
        <button type="submit">Save page definition</button>
      </form>
      <button disabled={!pageName.trim()} onClick={() => void updatePage({...page, name: pageName}, 'Page object renamed.')}>Rename saved page</button>
      <button onClick={() => run(() => void addPage(savePageSnapshot(pageName.trim() || page.name, page.model)))}>Duplicate saved page</button>
      <button onClick={() => run(() => download('page-object.json', new Blob([serializePage(page.model)], {type: 'application/json'})))}>Export saved page JSON</button>
      <button onClick={() => run(() => download('page_object.py', new Blob([generate(page.model, 'browser', project.profile)], {type: 'text/plain'})))}>Export saved page Python</button>
      <button disabled={affected.length > 0 || dependentTests.length > 0} onClick={() => setConfirm(page.id)}>Delete saved page</button>
      {(affected.length > 0 || dependentTests.length > 0) && <small>Remove or replace the references below before deleting this page.</small>}
      {confirm === page.id && <div className="shell-actions">
        <button disabled={!!affected.length || !!dependentTests.length} onClick={() => void execute({kind: 'delete-page', project: project.id, page: page.id},
          'Page object deleted.').then(saved => {if (saved) setConfirm('');})}>Confirm page deletion</button>
        <button onClick={() => setConfirm('')}>Cancel deletion</button>
      </div>}
      {!affected.length && !dependentTests.length && <p>No saved test or workflow references this page.</p>}
      {affected.length > 0 && <p>Referenced by {affected.map(item => item.name).join(', ')}.</p>}
      {dependentTests.length > 0 && <>
        <p>Used by {dependentTests.map(item => item.definition.name).join(', ')}.</p>
        {dependentTests.map(item => <button key={item.id} onClick={() => openTest(item.id)}>Open test {item.definition.name}</button>)}
        <button onClick={() => run(() => {
          download('affected-automation.zip', pytestPackageZip(generateProject(project,
            {name: 'affected_automation', tests: dependentTests.map(item => item.id)})));
          setStatus('Affected automation package generated.');
        })}>Export affected automation</button>
      </>}
      <label>Filter saved elements <input value={elementFilter} onChange={event => filterElements(event.target.value)}/></label>
      <label>Saved element <select aria-label="Saved element" value={element?.id ?? ''} onChange={event => {createElement(false); selectElement(event.target.value);}}>
        <option value="">Select element</option>
        {page.model.elements.filter(item => item.id === elementId || (item.name + ' ' + item.label).toLowerCase().includes(elementFilter.toLowerCase())).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button onClick={() => {selectElement(''); createElement(true);}}>New shared element</button>
      {(creatingElement || element) && <ElementMaintenance key={JSON.stringify([page.id, element, creatingElement])}
        element={element} save={saveElement} observe={observeLocators} documentKey={scan?.documentKey}/>}
      {!!elementTests.length && <ul aria-label="Element usage">{elementTests.map(test => {
        const actions = expandTestSequence(project, testSequence(test)).flatMap((entry, index) =>
          'page' in entry.action && entry.action.page === page.id && entry.action.element === elementId ? [index + 1] : []);
        const assertions = testSequence(test).filter(entry => entry.kind === 'assertion' &&
          'page' in entry.assertion && entry.assertion.page === page.id && entry.assertion.element === elementId).length;
        return <li key={test.id}><button onClick={() => openTest(test.id)}>Open test {test.definition.name} for this element</button>
          {actions.length > 0 && <small>Action {actions.join(', ')}</small>}
          {assertions > 0 && <small>{assertions} assertions</small>}</li>;
      })}</ul>}
      {elementWorkflows.length > 0 && <p>Element workflows {elementWorkflows.map(item => item.name).join(', ')}</p>}
      <label>Scanned replacement element <select value={scanElement} onChange={event => setScanElement(event.target.value)}>
        <option value="">Select scanned element</option>
        {scan?.elements.filter(item => !item.stale).map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <button disabled={!element || !scanned} onClick={handleAsync(() => execute({kind: 'repair-locator', project: project.id, page: page.id, element: element!.id, replacement: scanned!},
        'Saved element locator updated.'))}>Update saved element locator</button>
      <label>Saved element name <input value={elementName} onChange={event => setElementName(event.target.value)} maxLength={100}/></label>
      <button disabled={!element || !elementName.trim()} onClick={handleAsync(() => updatePage({...page, model: {...page.model,
        elements: page.model.elements.map(item => item.id === elementId ? {...item, name: elementName} : item)}}, 'Saved element renamed.', true))}>Rename saved element</button>
      <button disabled={!element || elementWorkflows.length > 0 || elementTests.length > 0} onClick={() => setConfirm(elementId)}>Remove saved element</button>
      {element && confirm === elementId && <div className="shell-actions">
        <button disabled={!!elementTests.length || !!elementWorkflows.length} onClick={() => void execute({
          kind: 'remove-element', project: project.id, page: page.id, element: elementId,
        }, 'Saved element removed.').then(saved => {if (saved) {setConfirm(''); selectElement('');}})}>Confirm element removal</button>
        <button onClick={() => setConfirm('')}>Cancel removal</button>
      </div>}
      <button disabled={!scan?.elements.some(item => item.selected && !item.stale)} onClick={() => beginDiscovery(page.id)}>Add selected scanned elements</button>
    </>}
    </section></fieldset>
}

function fieldText(value: FormDataEntryValue | null): string {
  return typeof value === 'string' ? value : '';
}

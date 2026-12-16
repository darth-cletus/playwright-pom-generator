import {useEffect, useRef, useState} from 'react';
import {navigationPath} from '../core/generation-profile';
import {isArtifactId, newArtifactId, readAssertion, type Project, type ProjectStep, type SavedAssertion, type SavedParameter,
  type TestSequenceStep} from '../core/project';
import {elementStates, elementValues} from '../core/pytest';
import type {RecordedAction} from '../core/workflow';

const actions = ['click', 'dblclick', 'fill', 'clear', 'check', 'uncheck', 'select', 'key', 'upload', 'download', 'assert', 'navigation'] as const satisfies readonly RecordedAction[];
const inputs = new Set(['fill', 'select', 'upload']);

export function stepLabel(project: Project, step: TestSequenceStep, parameters: SavedParameter[] = []): string {
  if (step.kind === 'workflow') {
    const workflow = project.workflows.find(item => item.id === step.workflow);
    return workflow ? 'Workflow: ' + workflow.name + ' (' + workflow.steps.length + ' actions)' : 'Workflow unavailable';
  }
  const spec = step.kind === 'action' ? step.action : step.assertion;
  const kind = step.kind === 'action' ? step.action.action : 'Check ' + step.assertion.kind;
  if (!('page' in spec)) return kind + ('path' in spec && spec.path ? ' ' + spec.path : '');
  const page = project.pages.find(item => item.id === spec.page);
  const target = page?.model.elements.find(item => item.id === spec.element);
  return kind + ': ' + (page?.name ?? 'unavailable page') + ' / ' + (target?.name ?? 'unavailable element')
    + ('parameter' in spec && spec.parameter ?
      ' (' + (parameters.find(parameter => parameter.id === spec.parameter)?.name ?? spec.parameter) + ')' : '');
}

export function TestStepForm({project, existing, parameters, declarations, onApply, onCancel}: {
  project: Project; existing?: TestSequenceStep; parameters: string[];
  declarations: SavedParameter[];
  onApply: (step: TestSequenceStep) => void; onCancel: () => void;
}) {
  const action = existing?.kind === 'action' ? existing.action : undefined;
  const assertion = existing?.kind === 'assertion' ? existing.assertion : undefined;
  const target = assertion ?? action;
  const [kind, setKind] = useState<string>(existing?.kind === 'workflow' ? 'workflow' : assertion ? 'check' : action?.action ?? 'click');
  const [page, setPage] = useState(target && 'page' in target ? target.page : '');
  const [element, setElement] = useState(target && 'element' in target ? target.element : '');
  const [workflow, setWorkflow] = useState(existing?.kind === 'workflow' ? existing.workflow : '');
  const [key, setKey] = useState(action && 'key' in action ? action.key ?? 'Enter' : 'Enter');
  const [navigation, setNavigation] = useState<'goto' | 'wait' | ''>(action?.action === 'navigation' ? action.navigation ?? '' : 'goto');
  const [path, setPath] = useState(action?.action === 'navigation' ? action.path ?? '/' : '/');
  const [parameter, setParameter] = useState(action && 'parameter' in action ? action.parameter ?? '' : '');
  const [check, setCheck] = useState<SavedAssertion['kind']>(assertion?.kind ?? 'visible');
  const [checkParameter, setCheckParameter] = useState(!!assertion && 'parameter' in assertion);
  const [attribute, setAttribute] = useState(assertion && 'attribute' in assertion ? assertion.attribute : '');
  const [expected, setExpected] = useState(assertion && 'variable' in assertion ? assertion.variable
    : assertion && 'parameter' in assertion ? assertion.parameter : assertion && 'count' in assertion ? String(assertion.count) : '');
  const [error, showError] = useState('');
  const entryType = useRef<HTMLSelectElement>(null);
  useEffect(() => {entryType.current?.focus();}, []);
  const selectedPage = project.pages.find(item => item.id === page);
  const targetAvailable = selectedPage?.model.elements.some(item => item.id === element);
  const requiresTarget = kind !== 'navigation' && kind !== 'workflow' && !(kind === 'check' && ['title', 'url'].includes(check));
  const expectsValue = [...elementValues, 'title', 'url'].includes(check);

  function submit() {
    const id = existing?.id ?? newArtifactId();
    if (requiresTarget && !targetAvailable) return showError('Select an available saved page and element.');
    if (kind === 'navigation' && navigation && !navigationPath(path)) return showError('Enter a same-origin path without a query or fragment.');
    if (kind === 'workflow') {
      if (!project.workflows.some(item => item.id === workflow)) return showError('Select an available reusable workflow.');
      return onApply({id, kind, workflow});
    }
    if (kind === 'check') {
      try {
        const binding = checkParameter ? {parameter: expected.trim()} : {variable: expected.trim()};
        const assertion = readAssertion({kind: check, page, element, attribute: attribute.trim(),
          ...(expectsValue ? binding : {}), count: expected.trim() ? Number(expected) : NaN});
        return onApply({id, kind: 'assertion', assertion});
      } catch (failure) {
        return showError(failure instanceof Error ? failure.message : 'Review the assertion.');
      }
    }
    const next: ProjectStep = kind === 'navigation' ? {action: kind, ...(navigation && {navigation, path})}
      : {action: kind as Exclude<RecordedAction, 'navigation'>, page, element,
        ...(inputs.has(kind) && parameter.trim() ? {parameter: parameter.trim()} : {}),
        ...(kind === 'key' ? {key} : {}),
        ...(action && 'popup' in action && action.action === kind && action.popup ? {popup: action.popup} : {})};
    onApply({id, kind: 'action', action: next});
  }

  return <fieldset className="shell-card">
    <legend>{existing ? 'Edit sequence entry' : 'Add sequence entry'}</legend>
    <label>Entry type <select ref={entryType} value={kind} onChange={event => {setKind(event.target.value); showError('');}}>
      {actions.map(item => <option key={item} value={item}>{item}</option>)}
      <option value="workflow">Reusable workflow</option>
      <option value="check">Test assertion</option>
    </select></label>
    {kind === 'workflow' && <label>Referenced workflow <select value={workflow} onChange={event => setWorkflow(event.target.value)}>
      <option value="">Select workflow</option>
      {project.workflows.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
    </select></label>}
    {kind === 'navigation' && <>
      <label>Navigation action <select value={navigation} onChange={event => setNavigation(event.target.value as typeof navigation)}>
        <option value="goto">Navigate to path</option><option value="wait">Wait for path</option>
        {action?.action === 'navigation' && !action.navigation && <option value="">Observed transition</option>}
      </select></label>
      {navigation && <label>Same-origin path <input value={path} maxLength={255} onChange={event => setPath(event.target.value)}/></label>}
    </>}
    {kind === 'check' && <label>Check type <select value={check} onChange={event => {setCheck(event.target.value as typeof check); setExpected('');}}>
      {[...elementStates, ...elementValues, 'count', 'title', 'url'].map(item => <option key={item}>{item}</option>)}
    </select></label>}
    {requiresTarget && <>
      <label>Target page <select value={selectedPage?.id ?? ''} onChange={event => {setPage(event.target.value); setElement('');}}>
        <option value="">{page && !selectedPage ? 'Previous page unavailable' : 'Select saved page'}</option>
        {project.pages.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
      <label>Target element <select value={targetAvailable ? element : ''} onChange={event => setElement(event.target.value)}>
        <option value="">{element && !targetAvailable ? 'Previous element unavailable' : 'Select saved element'}</option>
        {selectedPage?.model.elements.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>
    </>}
    {inputs.has(kind) && <>
      {!!declarations.length && <label>Declared input parameter
        <select value={isArtifactId(parameter) ? parameter : ''} onChange={event => setParameter(event.target.value)}>
          <option value="">Use a named input</option>
          {declarations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
        </select>
      </label>}
      {!isArtifactId(parameter) && <label>Input parameter <input list="editor-parameters" value={parameter} maxLength={48}
        onChange={event => setParameter(event.target.value)}/>
        <datalist id="editor-parameters">{parameters.map(item => <option key={item} value={item}/>)}</datalist>
      </label>}
    </>}
    {kind === 'key' && <label>Key <select value={key} onChange={event => setKey(event.target.value as 'Enter' | 'Escape')}>
      <option>Enter</option><option>Escape</option>
    </select></label>}
    {kind === 'check' && check === 'attribute' && <label>Attribute name
      <input maxLength={64} value={attribute} onChange={event => setAttribute(event.target.value)}/>
    </label>}
    {kind === 'check' && expectsValue && <label><input type="checkbox" checked={checkParameter} onChange={event => {
      setCheckParameter(event.target.checked); setExpected('');
    }}/> Expect a test parameter</label>}
    {kind === 'check' && expectsValue && checkParameter && !!declarations.length &&
      <label>Declared expected parameter <select value={isArtifactId(expected) ? expected : ''}
        onChange={event => setExpected(event.target.value)}>
        <option value="">Use a named parameter</option>
        {declarations.map(item => <option key={item.id} value={item.id}>{item.name}</option>)}
      </select></label>}
    {kind === 'check' && (check === 'count' || expectsValue) && !(checkParameter && isArtifactId(expected)) &&
      <label>{check === 'count' ? 'Expected count' : checkParameter ? 'Expected parameter' : 'Expected environment variable'}
        <input maxLength={64} value={expected} onChange={event => setExpected(event.target.value)}/>
      </label>}
    {error && <p role="alert">{error}</p>}
    <div className="shell-actions">
      <button onClick={submit}>{existing ? 'Apply entry edit' : 'Add entry'}</button>
      <button onClick={onCancel}>Cancel entry edit</button>
    </div>
  </fieldset>;
}

import {required} from '../core/required';
import {useMemo, useState} from 'react';
import type {DraftCheckpoint} from '../application/projects';
import {boundRecordingPage, suggestCaptureTargets} from '../core/capture-discovery';
import {newArtifactId, recordingTargets, type Project} from '../core/project';
import type {CaptureChoice} from '../core/test-capture';
import {projectCapturePages} from '../core/test-draft';
import {projectsApplication} from '../infrastructure/projects';

export function CaptureReview({project: savedProject, checkpoint, live, refresh, applied}: {
  project: Project; checkpoint: DraftCheckpoint; live: boolean;
  refresh: () => void; applied: () => void;
}) {
  const capture = checkpoint.draft.capture!;
  const projected = useMemo(() => projectCapturePages(savedProject, checkpoint.draft, capture), [savedProject, checkpoint.draft, capture]);
  const project = projected.ok ? projected.value.project : savedProject;
  const [working, edit] = useState<{version: number; choices: CaptureChoice[]}>();
  const [pending, setPending] = useState(false);
  const [confirm, setConfirm] = useState(false);
  const [message, setMessage] = useState<{text: string; error: boolean}>();
  const choices = working?.choices ?? capture.choices;
  const staleChoices = working && working.version !== checkpoint.version;
  const staleProject = checkpoint.diagnostics.some(item => item.code === 'stale-revision');
  const suggestions = useMemo(() => capture.status === 'review' ? suggestCaptureTargets(project, capture) : [], [project, capture]);
  const suggestedChoices = suggestions.flatMap(item => item?.choice ? [item.choice] : []);
  const byIndex = new Map(choices.map(choice => [choice.index, choice]));
  const unresolved = capture.steps.filter((step, index) => step.action !== 'navigation' && !byIndex.has(index)).length;
  const count = (status: string) => suggestions.filter(item => item?.status === status).length;
  const proposedPages = new Map(choices.flatMap(choice => choice.kind === 'stage' && choice.newPage
    ? [[choice.target.page, required(capture.steps[choice.index]).route ?? ''] as const] : []));
  const proposedElements = choices.filter(choice => choice.kind === 'stage');

  function change(choice: CaptureChoice) {
    const old = byIndex.get(choice.index);
    const replaced = old?.kind === 'stage' && (choice.kind !== 'stage' ||
      old.target.page !== choice.target.page || old.target.element !== choice.target.element);
    const remaining = choices.filter(item => item.index !== choice.index && !(replaced && item.kind === 'target' &&
      item.target.page === old.target.page && item.target.element === old.target.element));
    edit({version: checkpoint.version, choices: [...remaining, choice]});
    setMessage(undefined);
  }

  async function run(kind: 'apply' | 'save' | 'finish' | 'discard') {
    if (pending) return;
    setPending(true);
    setMessage(undefined);
    const response = await projectsApplication.reviewCapture({project: project.id, draft: checkpoint.draft.id,
      capture: capture.id, version: checkpoint.version}, kind === 'save' || kind === 'apply' ? {kind, choices} : {kind});
    setPending(false);
    if (!response.ok) {
      setMessage({text: response.error.diagnostics?.[0]?.message ?? response.error.message, error: true});
    } else {
      edit(undefined);
      if (kind === 'apply' || kind === 'discard') applied();
      else setMessage({text: kind === 'save' ? 'Capture review checkpoint saved.' : 'Checkpoint is ready for review.', error: false});
    }
    refresh();
  }

  return <section aria-label="Test capture review" className="shell-card">
    <h4>Test capture review</h4>
    <p>{capture.steps.length} acknowledged actions · {capture.status === 'review' ? 'Ready for target review' : live ? 'Capture open' : 'Recoverable capture'}</p>
    <small>Insertion: {capture.insertion.kind === 'append' ? 'end of actions' : capture.insertion.kind + ' selected entry'}</small>
    {capture.status === 'open' && <>
      {live ? <p>Stop recording to open target review.</p> : <>
        <p>Resume review only after the original recording has stopped.</p>
        <button disabled={pending} onClick={() => void run('finish')}>Review saved capture</button>
      </>}
    </>}
    {staleChoices && <p role="alert">A newer capture checkpoint exists. <button onClick={() => edit(undefined)}>Reload reviewed choices</button></p>}
    {!projected.ok && <p role="alert">{projected.diagnostics[0].message}</p>}
    {capture.status === 'review' && <>
      {!!capture.pages?.length && <ul aria-label="Recording page choices">
        {capture.pages.map(binding => <li key={binding.from}>
          {project.pages.find(page => page.id === binding.page)?.name ?? 'Unavailable page'} · {new URL(binding.route).pathname}
        </li>)}
      </ul>}
      <p role="status">{count('new-page')} new pages · {count('new-page') + count('new-element')} new elements · {count('reuse')} shared matches · {count('staged-repeat')} repeated targets · {unresolved} need review</p>
      {!!suggestedChoices.length && <button disabled={pending || !!staleChoices || staleProject} onClick={() => {
        const explicit = choices.filter(item => !('automatic' in item && item.automatic));
        const indexes = new Set(explicit.map(item => item.index));
        const accepted = suggestedChoices.filter(item => !indexes.has(item.index)).map(item => {
          const previous = byIndex.get(item.index);
          return (item.kind === 'stage' || item.kind === 'target') &&
            (previous?.kind === 'stage' || previous?.kind === 'target') ? {...item, parameter: previous.parameter} : item;
        });
        edit({version: checkpoint.version, choices: [...explicit, ...accepted]});
        setMessage(undefined);
      }}>Use suggested targets</button>}
    </>}
    {capture.status === 'review' && <ol className="capture-steps">
      {capture.steps.map((step, index) => {
        const choice = byIndex.get(index);
        const suggested = suggestions[index];
        const position = index + 1;
        const bound = boundRecordingPage(capture, index);
        const recordingPage = project.pages.find(page => page.id === bound?.page);
        const existing = step.locator ? recordingTargets(project, step) : [];
        const chosen = choice?.kind === 'target' || choice?.kind === 'stage' ? choice : undefined;
        const parameter = chosen?.parameter;
        return <li key={index}>
          <fieldset disabled={pending || !!staleChoices}>
            <legend>{position}. {step.action}</legend>
            {step.route && <small>{step.route}</small>}
            {step.locator && <small>{JSON.stringify(step.locator)}</small>}
            {step.action === 'navigation' ? <label>Replay navigation {position}
              <select value={choice?.kind === 'navigation' ? choice.mode : 'observed'}
                onChange={event => change({kind: 'navigation', index, mode: event.target.value as 'observed' | 'wait' | 'goto'})}>
                <option value="observed">Use application transition</option>
                {step.route && <><option value="wait">Wait for path</option><option value="goto">Navigate to path</option></>}
              </select>
            </label> : <>
              {recordingPage && <small>Recording page: {recordingPage.name}</small>}
              <small>{suggested?.status === 'ambiguous' ? 'Ambiguous target or page. Choose explicitly.' :
                suggested?.status === 'reuse' ? 'Suggested shared element' :
                suggested?.status === 'staged-repeat' ? 'Suggested repeated target' :
                suggested?.status === 'new-page' ? 'Suggested new page and element' :
                suggested?.status === 'new-element' ? 'Suggested new element' :
                existing.length > 1 ? 'Ambiguous saved matches' : 'Choose or stage a target'}</small>
              <label>Recorded target {position}
                <select aria-label={'Recorded target ' + position} value={chosen ? chosen.target.page + '/' + chosen.target.element : ''}
                  onChange={event => {
                    if (!event.target.value) return;
                    const [page, element] = event.target.value.split('/');
                    if (!page || !element) return;
                    change({kind: 'target', index, target: {page, element}, parameter});
                  }}>
                  <option value="">Select target</option>
                  {project.pages.map(page => <optgroup key={page.id} label={page.name}>
                    {page.model.elements.map(element => <option key={element.id} value={page.id + '/' + element.id}>
                      {page.name} / {element.name}
                    </option>)}
                  </optgroup>)}
                  {proposedElements.map(item => <option key={item.index} value={item.target.page + '/' + item.target.element}>
                    Staged target from action {item.index + 1}
                  </option>)}
                </select>
              </label>
              {recordingPage && chosen?.kind !== 'stage' && <button onClick={() => change({kind: 'stage', index, newPage: false,
                target: {page: recordingPage.id, element: newArtifactId()}, parameter})}>Stage target {position} on {recordingPage.name}</button>}
              {!recordingPage && step.route && chosen?.kind !== 'stage' && <button onClick={() => change({kind: 'stage', index, newPage: true,
                target: {page: newArtifactId(), element: newArtifactId()}})}>Stage new page and target {position}</button>}
              {chosen?.kind !== 'stage' && (project.pages.length > 0 || proposedPages.size > 0) && <label>Stage target {position} on page
                <select value="" onChange={event => {
                  const page = event.target.value;
                  if (page) change({kind: 'stage', index, target: {page, element: newArtifactId()}, newPage: proposedPages.has(page)});
                }}>
                  <option value="">Select page</option>
                  {project.pages.map(page => <option key={page.id} value={page.id}>{page.name}</option>)}
                  {[...proposedPages].filter(([, route]) => route === step.route).map(([page, route]) =>
                    <option key={page} value={page}>Staged page: {new URL(route).pathname}</option>)}
                </select>
              </label>}
              {chosen && ['fill', 'select', 'upload'].includes(step.action) && <label>Capture parameter {position}
                <input value={parameter ?? ''} maxLength={48} onChange={event =>
                  change({...chosen, parameter: event.target.value || undefined})}/>
              </label>}
            </>}
            {choice?.kind === 'omit'
              ? <button onClick={() => edit({version: checkpoint.version, choices: choices.filter(item => item.index !== index)})}>Restore action {position}</button>
              : <button onClick={() => change({kind: 'omit', index})}>Omit action {position}</button>}
          </fieldset>
        </li>;
      })}
    </ol>}
    {capture.status === 'review' && <div className="shell-actions">
      <button disabled={pending || !!staleChoices || !working} onClick={() => void run('save')}>Save capture review</button>
      <button disabled={pending || !!staleChoices || staleProject || !projected.ok || unresolved > 0 || !capture.steps.length} onClick={() => void run('apply')}>Apply reviewed capture</button>
    </div>}
    {(!live || capture.status === 'review') && <div className="shell-actions">
      <button disabled={pending} onClick={() => setConfirm(true)}>Discard capture</button>
      {confirm && <button disabled={pending} onClick={() => void run('discard')}>Confirm capture discard</button>}
    </div>}
    {message && <p role={message.error ? 'alert' : 'status'}>{message.text}</p>}
  </section>;
}

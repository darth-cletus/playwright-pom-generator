import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {liveCaptureChoices, suggestCaptureTargets} from '../src/core/capture-discovery';
import {newArtifactId, newProject, reviewedRecordedElement, type SavedPage} from '../src/core/project';
import {readDraftCapture, type DraftCapture} from '../src/core/test-capture';
import type {RecordedStep} from '../src/core/workflow';

const route = 'https://example.test/products/one';
const observed: RecordedStep = {route, action: 'click', tag: 'button', identity: {testId: 'filter', state: 'catalog'},
  locator: {strategy: 'css', selector: 'button:nth-child(1)'}};

function capture(...steps: RecordedStep[]): DraftCapture {
  return {id: newArtifactId(), insertion: {kind: 'append'}, status: 'review', steps, choices: []};
}

function page(name: string, url = route, routePattern?: string, recordingState = 'catalog'): SavedPage {
  const result: SavedPage = {id: newArtifactId(), name, routePattern, recordingState,
    model: {url, className: 'Products', elements: []}};
  result.model.elements.push(reviewedRecordedElement(result, newArtifactId(), observed));
  return result;
}

it('proposes deterministic staged identities and reuses repeated stable targets without losing actions', () => {
  const project = newProject('Discovery');
  const draft = capture(observed, observed, {...observed, identity: {state: 'checkout', testId: 'filter'}});
  const suggestions = suggestCaptureTargets(project, draft);
  expect(suggestions).toEqual(suggestCaptureTargets(project, readDraftCapture(draft)));
  expect(suggestions.map(item => item?.status)).toEqual(['new-page', 'staged-repeat', 'new-page']);
  if (suggestions[0]?.choice?.kind !== 'stage' || suggestions[2]?.choice?.kind !== 'stage') throw Error('Expected stages');
  expect(suggestions[1]?.choice).toMatchObject({target: suggestions[0].choice.target});
  expect(suggestions[2].choice.target.page).not.toBe(suggestions[0].choice.target.page);
  expect(project.pages).toEqual([]);
});

it('prefers exact routes, honors approved pattern specificity, and exposes equally plausible page states', () => {
  const alternate = 'https://example.test/products/two';
  const draft = capture({...observed, route: alternate});
  const broad = page('Broad', route, '/:area/:id');
  const specific = page('Specific', route, '/products/:id');
  const exact = page('Exact', alternate);
  const project = {...newProject('Discovery'), pages: [broad, specific]};
  expect(suggestCaptureTargets(project, draft)[0]).toMatchObject({status: 'reuse', choice: {target: {page: specific.id}}});
  expect(suggestCaptureTargets({...project, pages: [broad, specific, exact]}, draft)[0])
    .toMatchObject({status: 'reuse', choice: {target: {page: exact.id}}});
  expect(suggestCaptureTargets({...project, pages: [exact, page('Duplicate', alternate)]}, draft)[0])
    .toEqual({status: 'ambiguous'});
  expect(suggestCaptureTargets(project, capture({...observed, identity: {testId: 'filter'}}))[0]).toEqual({status: 'ambiguous'});
  expect(suggestCaptureTargets(project, capture({...observed, route: 'https://other.test/products/one'}))[0]?.status).toBe('new-page');
});

it('retains saved locator evidence when the structural path moves and blocks conflicting or repeated IDs', () => {
  const saved = page('Existing');
  const project = {...newProject('Discovery'), pages: [saved]};
  const before = structuredClone(project);
  const moved = {...observed, locator: {strategy: 'css' as const, selector: 'button:nth-child(2)'}};
  const changed = {...observed, identity: {testId: 'different', state: 'catalog'}};
  const repeated = {...observed, identity: {repeated: true as const, state: 'catalog'}};
  expect(suggestCaptureTargets(project, capture(moved, changed, repeated)).map(item => item?.status))
    .toEqual(['reuse', 'ambiguous', 'ambiguous']);
  expect(project).toEqual(before);
});

it('binds repeated visits and same-route page switches to the explicitly selected page', () => {
  const first = page('First');
  const second = page('Second');
  const project = {...newProject('Discovery'), pages: [first, second]};
  const draft = readDraftCapture({...capture(observed, observed, {action: 'navigation', route}, observed, observed),
    pages: [{from: 0, route, page: first.id}, {from: 1, route, page: second.id}, {from: 3, route, page: first.id}]});
  expect(liveCaptureChoices(project, draft)).toEqual([
    expect.objectContaining({index: 0, target: {page: first.id, element: required(first.model.elements[0]).id}}),
    expect.objectContaining({index: 1, target: {page: second.id, element: required(second.model.elements[0]).id}}),
    expect.objectContaining({index: 3, target: {page: first.id, element: required(first.model.elements[0]).id}}),
    expect.objectContaining({index: 4, target: {page: first.id, element: required(first.model.elements[0]).id}}),
  ]);
});

it('keeps evidence bounded and omits query, fragment and unsupported values from checkpoints', () => {
  const raw = {...observed, route: route + '?user=private#private', value: 'private-input',
    identity: {testId: 'x'.repeat(49), state: 'catalog', untrusted: 'private'}};
  expect(readDraftCapture(capture(raw)).steps[0]).toEqual({...observed, identity: {state: 'catalog'}});
});

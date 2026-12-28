import {required} from './required';
import {locatorKey, selectedCandidate} from './locator';
import {pageMatchesUrl, type Project, type SavedPage, type SavedTarget} from './project';
import {captureEntryId, type CaptureChoice, type DraftCapture} from './test-capture';
import type {RecordedStep} from './workflow';

export type DiscoverySuggestion = {
  status: 'reuse' | 'new-page' | 'new-element' | 'staged-repeat' | 'ambiguous' | 'unresolved';
  choice?: CaptureChoice;
  candidates?: SavedTarget[];
};

export function resolvePageAssociation(pages: SavedPage[], route: string, state?: string) {
  const matches = pages.filter(page => page.model.url === route || pageMatchesUrl(page, route));
  const compatible = matches.filter(page => page.recordingState === state);
  const exact = compatible.filter(page => page.model.url === route);
  if (exact.length) return exact;
  if (compatible.length) {
    const specificity = (page: SavedPage) => page.routePattern!.split('/').filter(part => !part.startsWith(':')).length;
    const best = Math.max(...compatible.map(specificity));
    return compatible.filter(page => specificity(page) === best);
  }
  // A known marked state cannot be inferred from an unmarked observation, or vice versa.
  return matches.some(page => !state || !page.recordingState) ? undefined : [];
}

export function matchingElementCandidates(page: SavedPage, keys: ReadonlySet<string>) {
  return page.model.elements.filter(element => element.candidates.some(candidate => keys.has(locatorKey(candidate.locator))));
}

export function recordingPageBoundaries(steps: readonly RecordedStep[]) {
  let boundary = 0;
  let previousRoute: string | undefined;
  return [...steps.map((step, index) => {
    if (step.action === 'navigation') boundary = index + 1;
    else if (step.route && previousRoute && previousRoute !== step.route) boundary = index;
    previousRoute = step.route ?? previousRoute;
    return boundary;
  }), boundary];
}

export function boundRecordingPage(capture: DraftCapture, index: number) {
  return capture.pages?.filter(page => page.from <= index).at(-1);
}

export function liveCaptureChoices(project: Project, capture: DraftCapture) {
  return suggestCaptureTargets(project, capture).flatMap((suggestion, index) =>
    suggestion?.choice && boundRecordingPage(capture, index) ? [suggestion.choice] : []);
}

export function suggestCaptureTargets(project: Project, capture: DraftCapture): (DiscoverySuggestion | undefined)[] {
  const pages = new Map<string, SavedPage[] | undefined>();
  const stagedPages = new Map<string, string>();
  const stagedTargets = new Map<string, SavedTarget>();
  return capture.steps.map((step, index): DiscoverySuggestion | undefined => {
    if (step.action === 'navigation') return;
    const {route, locator, tag, identity} = step;
    if (!route || !locator || !tag || locator.strategy !== 'css') return {status: 'unresolved'};
    if (identity?.repeated) return {status: 'ambiguous'};
    const context = JSON.stringify([route, identity?.state]);
    if (!pages.has(context)) pages.set(context, resolvePageAssociation(project.pages, route, identity?.state));
    const selectedPage = boundRecordingPage(capture, index);
    const matching = selectedPage
      ? project.pages.filter(page => page.id === selectedPage.page) : pages.get(context);
    if (!matching || matching.length > 1) return {status: 'ambiguous'};
    const page = matching[0];
    const structural = locatorKey(locator);
    const stable = identity?.testId && locatorKey({strategy: 'test-id', attribute: 'data-testid', value: identity.testId});
    const saved = page ? matchingElementCandidates(page, new Set(stable ? [stable, structural] : [structural])) : [];
    if (page && saved.length) {
      const candidates = saved.map(element => ({page: page.id, element: element.id}));
      const [match] = saved;
      const selected = match && saved.length === 1 && selectedCandidate(match);
      if (!selected || match.tag !== tag || !stable || locatorKey(selected.locator) !== stable) {
        return {status: 'ambiguous', candidates};
      }
      return {status: 'reuse', choice: {index, kind: 'target', target: required(candidates[0]), automatic: true}};
    }
    const priorPage = page?.id ?? stagedPages.get(context);
    const pageId = priorPage ?? captureEntryId(capture.id, 0x1000 + index);
    const targetKey = JSON.stringify([pageId, tag, stable || structural]);
    const previous = stagedTargets.get(targetKey);
    if (previous) {
      return stable ? {status: 'staged-repeat', choice: {index, kind: 'target', target: previous, automatic: true}} : {status: 'ambiguous'};
    }
    const target = {page: pageId, element: captureEntryId(capture.id, 0x2000 + index)};
    if (!page) stagedPages.set(context, pageId);
    stagedTargets.set(targetKey, target);
    return {status: priorPage ? 'new-element' : 'new-page', choice: {
      index, kind: 'stage', target, newPage: !page, automatic: true,
    }};
  });
}

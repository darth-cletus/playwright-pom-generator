import {matchingElementCandidates, resolvePageAssociation} from './capture-discovery';
import {locatorKey, selectedCandidate} from './locator';
import type {ElementModel, PageModel} from './model';
import type {Project, SavedPage} from './project';
import {identifier, reserved} from './python-names';
import {recordingRoute, recordingToken} from './workflow';

export function scanPageAssociation(project: Project, scan: PageModel) {
  const route = recordingRoute(scan.url);
  return route ? resolvePageAssociation(project.pages, route, recordingToken(scan.application?.stateLabel)) : undefined;
}

export function scanElementStatus(page: SavedPage | undefined, observed: ElementModel): 'new' | 'reuse' | 'conflict' {
  const primary = selectedCandidate(observed);
  if (!primary || primary.validation.status !== 'unique-target') return 'conflict';
  if (!page) return 'new';
  const keys = new Set(observed.candidates.filter(candidate => candidate.validation.status === 'unique-target')
    .map(candidate => locatorKey(candidate.locator)));
  const matches = matchingElementCandidates(page, keys);
  const [match] = matches;
  if (!match) return 'new';
  const saved = matches.length === 1 && selectedCandidate(match);
  return saved && keys.has(locatorKey(saved.locator)) && (match.tag === observed.tag || match.tag === 'element')
    ? 'reuse' : 'conflict';
}

export function overlappingPages(project: Project, page: SavedPage) {
  const route = recordingRoute(page.model.url);
  if (!route) return [];
  const url = new URL(route);
  const path = (page.routePattern ?? url.pathname).split('/');
  return project.pages.filter(other => {
    const observed = recordingRoute(other.model.url);
    if (other.id === page.id || !observed || other.recordingState !== page.recordingState) return false;
    const target = new URL(observed);
    const parts = (other.routePattern ?? target.pathname).split('/');
    return target.origin === url.origin && parts.length === path.length &&
      parts.every((part, index) => part === path[index] || Boolean(part && path[index] &&
        (other.routePattern && part.startsWith(':') || page.routePattern && path[index].startsWith(':'))));
  });
}

export function validatePageMaintenance(project: Project, page: SavedPage) {
  const previous = project.pages.find(item => item.id === page.id);
  const others = project.pages.filter(item => item.id !== page.id);
  const className = page.model.className;
  if (!page.name.trim() || !/^[A-Za-z_][A-Za-z0-9_]{0,99}$/.test(className) || reserved.has(className)) {
    throw Error('Enter a page name and a valid Python class identifier.');
  }
  const route = recordingRoute(page.model.url);
  if (page.model.url.trim() && !route) throw Error('Enter an HTTP or HTTPS page URL without credentials.');
  if (previous?.model.className !== className && others.some(item => item.model.className === className)) {
    throw Error('Another page uses this generated class identifier.');
  }
  if (route && (route !== previous?.model.url || page.recordingState !== previous.recordingState) &&
      others.some(item => item.model.url === route && item.recordingState === page.recordingState)) {
    throw Error('Another page already owns this URL and recording state.');
  }
  const priorElements = new Map(previous?.model.elements.map(element => [element.id, element]));
  const names = new Map<string, ElementModel>();
  const locators = new Map<string, ElementModel>();
  for (const element of page.model.elements) {
    const name = identifier(element.name);
    const named = names.get(name);
    if (named && (priorElements.get(named.id)?.name !== named.name || priorElements.get(element.id)?.name !== element.name)) {
      throw Error('Choose distinct generated element names on this page.');
    }
    names.set(name, element);
    const candidate = selectedCandidate(element);
    const key = candidate && locatorKey(candidate.locator);
    if (!key) continue;
    const matching = locators.get(key);
    const previousKey = (id: string) => {
      const previous = priorElements.get(id);
      const authored = previous && selectedCandidate(previous);
      return authored && locatorKey(authored.locator);
    };
    if (matching && (previousKey(matching.id) !== key || previousKey(element.id) !== key)) {
      throw Error('Another element uses the same primary locator. Reuse the existing element or choose a distinct target.');
    }
    locators.set(key, element);
  }
}

// What a change to a shared element or flow reaches (SPEC C3, C4), including the history version a draft
// exports. Ported from usage() in docs/redesign/contract/reference_exporter.py, with a guard so a flow loop
// cannot recurse forever.
import type {Project, Step} from './types';
import {exportVersion, walk} from './validate';

export interface Usage {
  flows: string[];
  tests: string[];
}

function reach(project: Project, matches: (step: Step) => boolean): Usage {
  const flows = new Map(project.flows.map((flow) => [flow.id, flow]));
  const uses = (steps: readonly Step[], trail: readonly string[]): boolean => {
    for (const step of walk(steps)) {
      if (matches(step)) return true;
      if (step.action === 'flow' && !trail.includes(step.flow)) {
        const flow = flows.get(step.flow);
        if (flow && uses(flow.steps, [...trail, step.flow])) return true;
      }
    }
    return false;
  };
  return {
    flows: project.flows.filter((flow) => uses(flow.steps, [flow.id])).map((flow) => flow.id),
    tests: project.tests.filter((test) => {
      const exported = exportVersion(test);
      return uses(test.steps, []) || (exported !== null && exported !== test && uses(exported.steps, []));
    }).map((test) => test.id),
  };
}

/** Flows and tests that use an element such as home_page.sign_in_link, directly or through flows. */
export function usage(project: Project, element: string): Usage {
  return reach(project, (step) => 'element' in step && step.element === element);
}

/** Flows and tests that call a flow, directly or through other flows. */
export function flowUsage(project: Project, flowId: string): Usage {
  return reach(project, (step) => step.action === 'flow' && step.flow === flowId);
}

/** Flows and tests that use any element of a page or open it. */
export function pageUsage(project: Project, pageId: string): Usage {
  return reach(project, (step) => ('element' in step && step.element.startsWith(`${pageId}.`))
    || (step.action === 'open' && step.page === pageId));
}

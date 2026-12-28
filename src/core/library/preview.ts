// Python previews for the test editor (E7). Everything here comes from exportProject, the one exporter.
import {exportProject} from './export';
import {stepsBefore, type StepPath} from './steps';
import type {Project, Test} from './types';

export type FilePreview = {ok: true; path: string; text: string} | {ok: false; errors: string[]};
export type StepPreview = {ok: true; path: string; lines: string[]} | {ok: false; errors: string[]};

/** The project with only this test, exported as it is now, draft or not. */
function exportTest(project: Project, test: Test): FilePreview {
  const result = exportProject({...project, tests: [{...test, archived: false}]}, {readyOnly: false});
  if (!result.ok) return result;
  const marker = `def test_${test.id}(`;
  const path = Object.keys(result.files).find((name) => name.startsWith('tests/') && result.files[name]?.includes(marker));
  if (!path) return {ok: false, errors: result.report.leftOut.map((item) => `test ${item.test}: left out, ${item.reason}`)};
  return {ok: true, path, text: result.files[path] ?? ''};
}

/** The whole generated file of a test. */
export function testPreview(project: Project, testId: string): FilePreview {
  const test = project.tests.find((item) => item.id === testId);
  return test ? exportTest(project, test) : {ok: false, errors: [`test '${testId}' does not exist`]};
}

function body(file: string, testId: string): string[] {
  const lines = file.split('\n');
  const start = lines.findIndex((line) => line.startsWith(`def test_${testId}(`));
  return lines.slice(start + 1).filter((line, index, all) => index < all.length - 1 || line !== '');
}

/**
 * The lines the exporter writes for one step, in context: the test exported up to and including the
 * step, less the test exported up to just before it. Steps render in order, so the second is a prefix.
 */
export function stepPreview(project: Project, testId: string, path: StepPath): StepPreview {
  const test = project.tests.find((item) => item.id === testId);
  if (!test) return {ok: false, errors: [`test '${testId}' does not exist`]};
  const whole = exportTest(project, test);
  if (!whole.ok) return whole;
  const withStep = exportTest(project, {...test, steps: stepsBefore(test.steps, path, true)});
  const without = exportTest(project, {...test, steps: stepsBefore(test.steps, path, false)});
  if (!withStep.ok) return withStep;
  if (!without.ok) return without;
  const after = body(withStep.text, test.id);
  const before = body(without.text, test.id);
  let same = 0;
  while (same < before.length && before[same] === after[same]) same += 1;
  return {ok: true, path: whole.path, lines: after.slice(same)};
}

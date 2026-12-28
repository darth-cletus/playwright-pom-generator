import {required} from '../../src/core/required';
import {spawnSync} from 'node:child_process';
import {mkdir, mkdtemp, writeFile} from 'node:fs/promises';
import {join} from 'node:path';
import {expect, it} from 'vitest';
import {generationProfiles} from '../../src/core/generation-profile';
import {affectedTests, generateProject, newArtifactId as id, newProject, readProject, savePageSnapshot,
  updateSavedElement, resolveSuite, type SavedPage, type TestSequenceStep} from '../../src/core/project';
import {pytestPackageZip} from '../../src/core/python-package';

import {control, orderedFixture} from './ordered-fixture';

it('verifies canonical shared pages structurally and runs unmodified project archives', async () => {
  const project = newProject('Page ownership');
  const page = (name: string, selector: string) => savePageSnapshot(name, {
    url: 'https://example.test/form', className: 'FormPage', elements: [control('field', selector),
      control('open', '#open'), control('close', '#close'), control('finish', '#finish')],
  });
  const a = page('Shared Form', '#obsolete'), b = page('SHARED-form', '#second'), c = page('pytest', '#third');
  project.pages.push(a, b, c, page('Unused', '#unused'));
  const column = id(), dataset = id();
  project.datasets.push({id: dataset, name: 'Rows', columns: [{id: column, name: 'Input'}],
    variants: ['POM_FIRST', 'POM_SECOND'].map((variable, i) => ({id: id(), name: 'row_' + i, variables: {[column]: variable}}))});
  const target = (page: SavedPage, index = 0) => ({page: page.id, element: required(page.model.elements[index]).id});
  const workflow = {id: id(), name: 'enter_text', steps: [{id: id(), action: 'fill' as const, ...target(a), parameter: 'entry'}]};
  const expected: Record<string, string[]> = {};
  function add(name: string, pages: SavedPage[], reuse = false) {
    const key = id();
    const sequence: TestSequenceStep[] = [];
    for (const item of pages) {
      if (reuse) sequence.push({id: id(), kind: 'workflow', workflow: workflow.id});
      else sequence.push({id: id(), kind: 'action', action: {action: 'fill', ...target(item), parameter: 'entry'}});
      sequence.push({id: id(), kind: 'assertion', assertion: {kind: 'value', ...target(item), parameter: 'entry'}});
    }
    project.tests.push({id: key, definition: {name, markers: []}, dataset, inputColumns: {entry: column}, sequence});
    expected[key] = [...new Set(pages.map(item => item.id))].sort();
    return key;
  }
  const shared = ['alpha', 'beta', 'gamma'].map(name => add(name, [a]));
  const overlap = [add('ab', [a, b]), add('ac', [a, c]), add('bc', [b, c])];
  const before = generateProject(readProject(project), {name: 'before', tests: shared});
  expect(Object.values(before).some(source => source.includes('#obsolete'))).toBe(true);
  project.pages[0] = updateSavedElement(a, required(a.model.elements[0]).id, control('field', '#first'));

  const plain = readProject(project);
  project.workflows.push(workflow);
  const workflows = [add('reuse', [a], true), add('repeat', [a, a], true)];
  const popup = add('popup_scope', [a]);
  const sequence = project.tests.at(-1)!.sequence;
  const click = (index: number, popup?: 'open' | 'close'): TestSequenceStep =>
    ({id: id(), kind: 'action', action: {action: 'click', ...target(a, index), popup}});
  sequence.unshift(click(1, 'open'));
  sequence.push(click(2, 'close'), click(3), {id: id(), kind: 'assertion',
    assertion: {kind: 'value', ...target(a), variable: 'POM_ORIGINAL'}});
  const full = readProject(project);
  const affected = affectedTests(full, a.id, required(a.model.elements[0]).id).map(test => test.id);
  expect(affected).toEqual([...shared, ...overlap.slice(0, 2), ...workflows, popup]);
  const scopes = {single: [required(shared[0])], shared, overlap, affected, workflows, popup: [popup], full: project.tests.map(t => t.id)};
  await mkdir('release/verification', {recursive: true});
  const dir = await mkdtemp('release/verification/shared-pages-');
  console.info('Shared page evidence', dir);
  await writeFile(join(dir, 'expected.json'), JSON.stringify({expected, scopes}));
  for (const [mode, profile] of [['sync', generationProfiles[0]], ['async', generationProfiles[2]]] as const) {
    for (const [name, tests] of Object.entries(scopes)) {
      const source = name === 'shared' ? plain : full;
      const files = generateProject({...source, profile: required(profile)}, {name, tests});
      expect(Object.values(files).some(text => text.includes('#obsolete'))).toBe(false);
      const zip = pytestPackageZip(files);
      await writeFile(join(dir, mode + '-' + name + '.zip'), new Uint8Array(await zip.arrayBuffer()));
    }
  }
  const result = spawnSync(process.env.POM_PYTHON ?? (process.platform === 'win32' ? 'py' : 'python3'),
    ['tests/browser/check_shared_pages.py', dir], {encoding: 'utf8', windowsHide: true, timeout: 220_000});
  expect(result.status, result.error?.message ?? result.stderr + result.stdout).toBe(0);
}, 240_000);

it('executes ordered project documents and stops before subsequent actions on failure', async () => {
  const {project, target} = await orderedFixture();
  const dir = await mkdtemp('release/verification/ordered-');
  console.info('Ordered evidence', dir);
  for (const scope of ['ordered', 'popup', 'mismatch', 'pdf', 'xlsx', 'comparison']) {
    const source = structuredClone(project);
    const test = required(source.tests[0]);
    const interleaved = scope === 'ordered' || scope === 'popup' || scope === 'mismatch';
    if (scope === 'popup') {
      test.sequence.unshift({id: id(), kind: 'action', action: {action: 'click', popup: 'open', ...target(6)}});
      test.sequence.splice(3, 0, {id: id(), kind: 'assertion', assertion: {kind: 'visible', ...target(7)}},
        {id: id(), kind: 'action', action: {action: 'click', popup: 'close', ...target(7)}});
    }
    if (scope === 'mismatch') {
      const comparison = required(test.runtime!.consumers[2]);
      if (comparison.kind !== 'compare') throw Error();
      required(comparison.comparison.fields[0]).operator = 'notEquals';
    }
    if (!interleaved) {
      const documents = test.runtime!;
      test.sequence = [{id: id(), kind: 'action', action: {action: 'click', ...target(0)}}];
      delete test.parameters;
      required(source.datasets[0]).variants = [{id: id(), name: 'single', variables: {}}];
      documents.artifacts = documents.artifacts.filter(item => scope === 'comparison' || (scope === 'pdf' ? item.pdf : item.xlsx));
      for (const artifact of documents.artifacts) {
        const key = id();
        test.sequence.push({id: key, kind: 'action', action: {action: 'download', ...target(artifact.pdf ? 4 : 5)}});
        artifact.source = key + '/0';
        if (scope === 'comparison') (artifact.pdf ?? artifact.xlsx)!.checks = [];
      }
      documents.consumers = [{...required(documents.consumers[scope === 'comparison' ? 2 : scope === 'pdf' ? 0 : 1]),
        after: documents.artifacts.at(-1)!.source}];
    }
    const authored = readProject(source);
    const suite = {name: scope, tests: [test.id]};
    if (interleaved) expect(() => resolveSuite(authored, suite)).toThrow(/unsupported-execution/);
    else expect(resolveSuite(authored, suite).cases).toHaveLength(1);
    await writeFile(join(dir, scope + '.json'), JSON.stringify(authored));
    await writeFile(join(dir, scope + '-plan.json'), JSON.stringify(resolveSuite(authored, suite, 'ordered')));
    for (const [mode, profile] of [['sync', generationProfiles[0]], ['async', generationProfiles[2]]] as const) {
      const files = generateProject({...authored, profile}, suite);
      const zip = pytestPackageZip(files);
      await writeFile(join(dir, mode + '-' + scope + '.zip'), new Uint8Array(await zip.arrayBuffer()));
    }
  }
  const result = spawnSync(process.env.POM_PYTHON ?? 'python',
    ['tests/browser/check_ordered.py', dir], {encoding: 'utf8', windowsHide: true, timeout: 220_000});
  expect(result.status, result.error?.message ?? result.stderr + result.stdout).toBe(0);
}, 240_000);

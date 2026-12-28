import {projectManifest} from './fixtures-types';
import {required} from '../src/core/required';
import {expect, it} from 'vitest';
import {generationProfiles} from '../src/core/generation-profile';
import {defaultTestCase, generatePytest, readTestSuite, type TestSuite} from '../src/core/pytest';
import {pytestPackageZip} from '../src/core/python-package';

const test = defaultTestCase({schemaVersion: 1, name: 'enter_email', steps: [{
  action: 'fill', tag: 'input', locator: {strategy: 'css', selector: 'input:nth-child(1)'},
  parameter: 'email', approved: true,
}]});
const suite: TestSuite = {schemaVersion: 1, name: 'login_suite', baseUrlVariable: 'POM_BASE_URL',
  mode: 'standalone', fixture: 'login_page', cases: [test]};

it('produces deterministic archives with environment references and optional collection CI', async () => {
  const input: TestSuite = {...suite, cases: [{...test, markers: ['smoke'], variants: [
    {id: 'standard', variables: {email: 'POM_EMAIL'}}, {id: 'alternate', variables: {email: 'POM_ALTERNATE_EMAIL'}},
  ], checks: [{kind: 'title', variable: 'POM_TITLE'}, {kind: 'visible', step: 1}]}]};
  const files = generatePytest(input, generationProfiles[0], true);
  expect(files['tests/test_enter_email.py']).toContain('id="alternate"');
  expect(files['tests/test_enter_email.py']).toContain('to_have_title(_workflow_env("POM_TITLE"))');
  expect(files['pytest.ini']).toContain('smoke: workflow category');
  expect(files['.github/workflows/pytest-collection.yml']).toContain('pytest --collect-only');
  expect(await pytestPackageZip(files).arrayBuffer()).toEqual(await pytestPackageZip(generatePytest(input, generationProfiles[0], true)).arrayBuffer());
  expect(() => pytestPackageZip({'../unsafe.py': ''})).toThrow(/path/);
  expect(projectManifest(required(files['test-manifest.json'])).environmentVariables).toContain('POM_EMAIL');
});

it('rejects literal variant values, fixture collisions and pytest control markers', () => {
  expect(() => readTestSuite({...suite, fixture: 'case_vars'})).toThrow();
  expect(() => readTestSuite({...suite, cases: [{...test, markers: ['skip']}]})).toThrow();
  expect(() => readTestSuite({...suite, cases: [{...test, variants: [{id: 'invalid', variables: {email: 'literal@example.test'}}]}]}))
    .toThrow(/environment variable/);
  expect(() => readTestSuite({...suite, cases: [{...test, checks: [{kind: 'visible', step: 2}]}]})).toThrow(/target step/);
});

it('uses a declared external fixture without emitting project-wide configuration', () => {
  const existing = {...suite, mode: 'existing' as const};
  const files = generatePytest(existing, generationProfiles[5]);
  expect(files['tests/test_enter_email.py']).toContain('login_page.enter_email(**values)');
  expect(files['tests/conftest.py']).toBeUndefined();
  expect(() => generatePytest(existing, generationProfiles[2])).toThrow(/synchronous/);
});

it('requires an explicit terminal download and emits bounded safe temporary output', () => {
  const workflow = {...test.workflow, steps: [...test.workflow.steps, {
    action: 'download' as const, tag: 'a', locator: {strategy: 'css' as const, selector: 'a:nth-child(2)'},
  }]};
  expect(() => defaultTestCase(workflow)).toThrow(/supported generation action/);
  const download = {...defaultTestCase(workflow, true), download: {maxBytes: 1024, sha256Variable: 'POM_DIGEST'}};
  const output = generatePytest({...suite, cases: [download]}, generationProfiles[2]);
  const source = output['tests/test_enter_email.py'];
  expect(source).toContain('await _invocation.acquire_async(');
  expect(source).toContain('ArtifactDefinition("terminal", "terminal", 1024, "bin")');
  expect(source).toContain('validate, _invocation, "terminal_validation", "terminal"');
  expect(output['pom_support/artifact_consumers.py']).toContain('invocation.lookup(artifact)');
  expect(output['pom_support/invocation_runtime.py']).toContain('async with page.expect_download()');
  expect(source).not.toContain('suggested_filename');
});

it('measures generation of 30 cases with 20 variants', () => {
  const large = {...suite, cases: Array.from({length: 30}, (_, index) => ({
    ...test, name: 'case_' + index, variants: Array.from({length: 20}, (_, variant) =>
      ({id: 'variant_' + variant, variables: {email: 'POM_EMAIL'}})),
  }))};
  const started = performance.now();
  const generated = generatePytest(large, generationProfiles[2]);
  expect(Object.keys(generated)).toHaveLength(69);
  console.info(`Pytest workload 30 cases, 600 variants: ${(performance.now() - started).toFixed(1)} ms.`);
});

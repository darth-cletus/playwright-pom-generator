import {projectManifest} from './fixtures-types';
import {required} from '../src/core/required';
import {expect, it, vi} from 'vitest';
import {downloadArtifacts, generateProject, lowerOrderedSuite, newArtifactId, readLibrary, readProject} from '../src/core/project';
import {generationProfiles} from '../src/core/generation-profile';
import library from './test-drafts/project-library.json';

// Any use of standalone conversion, rendering or page-model construction fails these project paths.
vi.mock('../src/core/pytest', async importOriginal => {
  const actual = await importOriginal<typeof import('../src/core/pytest')>();
  const forbidden = () => {throw Error('Entered standalone pytest');};
  return {...actual, generatePytest: forbidden, readTestSuite: forbidden};
});
vi.mock('../src/core/ordered-execution', async importOriginal => ({
  ...await importOriginal<typeof import('../src/core/ordered-execution')>(),
  portableTestCase: () => {throw Error('Entered portable serialization');},
}));
vi.mock('../src/core/workflow', async importOriginal => ({
  ...await importOriginal<typeof import('../src/core/workflow')>(),
  workflowModel: () => {throw Error('Constructed private workflow model');},
}));

it.each([generationProfiles[0], generationProfiles[2]])('exports ordered cases independently of standalone adapters ($id)', profile => {
  const project = required(readLibrary(library).projects[0]);
  project.profile = profile;
  const [test] = project.tests;
  if (test === undefined) throw Error('Missing test.');
  const [page] = project.pages;
  if (page === undefined) throw Error('Missing page.');
  const suite = required(project.suites[0]);
  const key = newArtifactId();
  test.sequence.splice(1, 0, {id: key, kind: 'action', action: {
    action: 'download', page: page.id, element: required(page.model.elements[0]).id,
  }});
  test.runtime = downloadArtifacts(key + '/0', {maxBytes: 128, sha256Variable: 'POM_DIGEST'});
  const original = structuredClone(project);
  const plan = required(lowerOrderedSuite(readProject(project), suite).cases[0]);
  expect(plan.operations.map(op => op.kind)).toEqual(['action', 'check', 'assertion', 'download', 'validate']);
  const files = generateProject(project, suite);
  const manifest = projectManifest(required(files['test-manifest.json']));
  expect(manifest.project.pages).toHaveLength(1);
  expect(manifest.environmentVariables).toContain('POM_DIGEST');
  expect(files['pom_support/artifact_consumers.py']).toBeTruthy();
  expect(files['pom_support/pdf_validation.py']).toBeUndefined();
  expect(project).toEqual(original);
  test.sequence.push({id: newArtifactId(), kind: 'action', action: {action: 'navigation', navigation: 'wait', path: '/done'}});
  const next = required(lowerOrderedSuite(project, suite).cases[0]);
  expect(next.operations.map(op => op.kind)).toEqual(['action', 'download', 'validate', 'assertion', 'action', 'check']);
  expect(generateProject(project, suite)['tests/test_login.py']).toBeTruthy();
  delete test.runtime;
  expect(() => generateProject(project, suite)).toThrow(/reviewed artifact producer/);
});

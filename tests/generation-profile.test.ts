import {required} from '../src/core/required';
import {expect, it, vi} from 'vitest';
import {createPreview} from '../src/sidepanel/preview-panel';
import * as python from '../src/core/python';
import {generationProfiles, readGenerationProfile, resolveGeneration} from '../src/core/generation-profile';
import {artifactHashes, generate, generateIntegrationSnippet, generatePackage, generationManifest} from '../src/core/python';
import {pythonPackageZip} from '../src/core/python-package';
import type {PageModel} from '../src/core/model';
import {frameworkCompatibility, readAnalysis} from '../src/core/review';

const model: PageModel = {className: 'Checkout', url: 'https://example.test/', elements: [
  {id: 'field', name: 'email', label: 'Email', tag: 'input', action: 'fill', selected: true, choice: null,
    candidates: [{id: 'email', locator: {strategy: 'test-id', attribute: 'data-testid', value: 'email'},
      score: 100, basis: 'Test ID', warnings: [], explanations: [], validation: {method: 'dom-css', status: 'unique-target'}}]},
]};

it('resolves successive overrides and round trips saved profile options', () => {
  const profile = generationProfiles[2];
  const options = resolveGeneration(profile.options, {timeoutMs: 1000}, {timeoutMs: 500});
  expect(options.execution).toBe('async');
  expect(options.timeoutMs).toBe(500);
  expect(readGenerationProfile(JSON.parse(JSON.stringify({...profile, options}))).options).toEqual(options);
  expect(readGenerationProfile({...profile, options: {execution: 'async'}}).options.packageName).toBe('generated');
  expect(generate(model, 'browser', generationProfiles[0])).toBe(generate(model));
});

it('separates lazy async locator factories from awaited operations', () => {
  const profile = generationProfiles[3];
  const code = generate(model, 'browser', profile);
  expect(code).toContain('from playwright.async_api import Locator, Page, expect');
  expect(code).toContain('def __init__(self, page: Page)');
  expect(code).toContain('def email(self) -> Locator:');
  expect(code).toContain('return self.page.get_by_test_id("email")');
  expect(code).toContain('await self.email.fill(value)');
});

it('renders framework imports and constructor injection without logging values', () => {
  const profile = generationProfiles[5];
  const code = generate(model, 'browser', profile);
  expect(code).toContain('from framework.base import BasePage as _FrameworkBase');
  expect(code).toContain('super().__init__(page)');
  expect(code).toContain('self._email: Locator');
  expect(code).toContain('self.logger.info("fill _email")');
  expect(code).toContain('self._email.fill(value)');
  expect(generateIntegrationSnippet(model, 'browser', profile)).toContain('return Checkout(page, logger=logger)');
  expect(generate(model, 'browser', generationProfiles[1])).toContain('Args:\n            value:');
});

it('rejects unsafe options and renders header templates as comments', () => {
  expect(() => resolveGeneration({baseModule: 'os; import sys', baseClass: 'Page'})).toThrow(/base class/);
  expect(() => resolveGeneration({packageName: '../outside'})).toThrow(/package name/);
  expect(() => resolveGeneration({header: '{{constructor.constructor}}'})).toThrow(/Header/);
  expect(() => resolveGeneration({logger: 'unconfigured'})).toThrow(/logger/);
  const profile = generationProfiles[0];
  const code = generate(model, 'browser', {...profile, options: {...profile.options, header: '{{class}}\nraise RuntimeError()'}});
  expect(code).toContain('# Checkout\n# raise RuntimeError()');
  const css = structuredClone(model);
  required(required(css.elements[0]).candidates[0]).locator = {strategy: 'css', selector: '#email'};
  expect(generate({...css, generation: {selectorConstants: true}})).toContain('page.locator(self.CSS_EMAIL)');
});

it('produces identical package bytes and stable manifest paths', async () => {
  const profile = generationProfiles[5];
  const files = generatePackage(model, 'browser', profile);
  const first = await pythonPackageZip(files).arrayBuffer();
  const second = await pythonPackageZip(generatePackage(model, 'browser', profile)).arrayBuffer();
  expect(first).toEqual(second);
  expect(generationManifest(model, 'browser', profile, Object.keys(files)).files).toContain('automation/pages/checkout.py');
  expect(await artifactHashes(files)).toEqual(await artifactHashes(generatePackage(model, 'browser', profile)));
});

it('renders explicit steps and validates page-level overrides', () => {
  const copy: PageModel = {...model, generation: {interactions: false, timeoutMs: 900, methods: [
    {name: 'enter_email', steps: [{elementId: 'field', action: 'fill', argument: 'address', defaultValue: 'synthetic@example.test'}]},
  ]}};
  const code = generate(copy, 'browser', generationProfiles[2]);
  expect(code).toContain('async def enter_email(self, *, address: str = "synthetic@example.test")');
  expect(code).toContain('await self.email.fill(address, timeout=900)');
  expect(code).not.toContain('def fill_email');
  expect(() => generate({...copy, elements: []})).toThrow(/selected target/);
});

it('measures generation with 1,000 selected fields', () => {
  const copy: PageModel = {...model, elements: Array.from({length: 1000}, (_, index) =>
    ({...required(model.elements[0]), id: 'field-' + index, name: 'field_' + index}))};
  const start = performance.now();
  const files = generatePackage(copy, 'browser', generationProfiles[3]);
  const bytes = new TextEncoder().encode(Object.values(files).join('')).length;
  console.info(`Generation workload 1000 fields: ${(performance.now() - start).toFixed(1)} ms, ${bytes} bytes`);
  expect(files['generated/pages/checkout.py']).toContain('def field_999');
});

it('distinguishes static constructor compatibility from unresolved dependencies', () => {
  const analysis = readAnalysis({revision: 'a'.repeat(64), entries: [], diagnostics: [], classes: [
    {name: 'BasePage', line: 1, bases: [], constructor: {positionals: ['page'], positionalOnly: 0, requiredPositionals: 1,
      keywords: ['logger'], requiredKeywords: ['logger'], acceptsArgs: false, acceptsKeywords: false}},
  ]});
  const files = [{name: 'base.py', analysis}];
  const options = generationProfiles[5].options;
  const missingLogger = frameworkCompatibility(options, files);
  expect(required(missingLogger[0]).message).toContain('Incompatible');
  expect(missingLogger.at(-1)?.message).toContain('Unresolved dependency');
  expect(required(frameworkCompatibility({...options, forwardBaseDependencies: true}, files)[0]).message).toContain('signature accepts');
});

it('handles a constructor with no positional arguments', () => {
  const analysis = readAnalysis({revision: 'a'.repeat(64), entries: [], diagnostics: [], classes: [
    {name: 'BasePage', line: 1, bases: [], constructor: {positionals: [], positionalOnly: 0, requiredPositionals: 0,
      keywords: [], requiredKeywords: [], acceptsArgs: false, acceptsKeywords: false}},
  ]});
  const findings = frameworkCompatibility(generationProfiles[5].options, [{name: 'base.py', analysis}]);
  expect(required(findings[0]).message).toContain('Incompatible');
});

it('shares one lazy package between preview and exports until the generation inputs change', () => {
  const packages = vi.spyOn(python, 'generatePackage');
  try {
    const profile = generationProfiles[0];
    const preview = createPreview(model, 'browser', profile);
    expect(preview.code).toBe(generate(model, 'browser', profile));
    expect(packages).not.toHaveBeenCalled();
    const files = preview.packageFiles();
    expect(preview.packageFiles()).toBe(files);
    expect(packages).toHaveBeenCalledTimes(1);
    const renamed = createPreview({...model, className: 'Renamed'}, 'browser', profile);
    expect(renamed.packageFiles()).not.toEqual(files);
    expect(packages).toHaveBeenCalledTimes(2);
  } finally {
    packages.mockRestore();
  }
});

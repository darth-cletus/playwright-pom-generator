import {expect, it} from 'vitest';
import {compareReports, exportJUnit, exportReportText, reportCounts, suspectedFlakyTests,
  type RunReport, type ReportTest} from '../src/core/report';
import {reportBundleZip} from '../src/core/python-package';

const test: ReportTest = {suite: 'suite', className: 'example', name: 'case[standard]', outcome: 'passed', seconds: 0.25};
const makeReport = (...tests: ReportTest[]): RunReport => ({
  schemaVersion: 1, id: 'synthetic', source: 'junit', completeness: 'unknown',
  importedAt: '2026-01-01T00:00:00.000Z', tests,
});

it('matches variants independently and excludes ambiguous identities from comparison', () => {
  const ambiguous = {...test, name: 'duplicate'};
  const previous = makeReport(test, ambiguous, ambiguous, {...test, name: 'removed'});
  const latest = makeReport({...test, outcome: 'failed', seconds: 0.75}, ambiguous,
    {...test, name: 'case[alternate]', seconds: null});
  expect(compareReports(previous, latest)).toMatchObject({
    added: 1, removed: 1, ambiguous: 1,
    changes: [{test: {outcome: 'failed'}, previous: {outcome: 'passed'}, secondsDelta: 0.5}],
  });
});

it('exports an escaped JUnit subset and preserves unknown duration', () => {
  const report = makeReport({...test, name: 'x" & <tag>', seconds: null, outcome: 'error'},
    {...test, name: 'other', outcome: 'skipped'});
  const output = exportJUnit(report);
  expect(output).toContain('name="x&quot; &amp; &lt;tag&gt;" classname="example"><error/>');
  expect(output).toContain('time="0.25"><skipped/>');
  expect(reportCounts(report)).toEqual({passed: 0, failed: 0, error: 1, skipped: 1});
  expect(exportReportText(report)).toContain('Original run completeness is unknown.');
});

it('uses three unambiguous pass or fail results from the same labeled project for flaky evidence', () => {
  const pass = {...makeReport(test), project: 'example'};
  const fail = {...makeReport({...test, outcome: 'failed'}), project: 'example'};
  const repeat = {...makeReport({...test, seconds: 1}), project: 'example'};
  const unrelated = {...fail, project: 'other'};
  const ambiguous = {...makeReport(test, test), project: 'example'};
  expect(suspectedFlakyTests(pass, [pass, fail, unrelated, ambiguous])).toEqual([]);
  expect(suspectedFlakyTests(pass, [pass, fail, repeat, unrelated, ambiguous])).toEqual([{test, passed: 2, failed: 1}]);
  expect(suspectedFlakyTests(makeReport(test), [pass, fail, repeat])).toEqual([]);
});

it('rejects archive entries with unsafe or original attachment paths', () => {
  expect(() => reportBundleZip({'artifacts/../unsafe.png': new ArrayBuffer(0)})).toThrow('Invalid package path');
  expect(() => reportBundleZip({'artifacts/original.png': new ArrayBuffer(0)})).toThrow('Invalid package path');
});

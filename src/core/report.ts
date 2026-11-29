export const reportByteLimit = 1_048_576;
export const reportTestLimit = 2000;
export const reportHistoryLimit = 20;
export type Outcome = 'passed' | 'failed' | 'error' | 'skipped';
export const outcomes: Outcome[] = ['passed', 'failed', 'error', 'skipped'];

export interface ReportTest {
  suite: string;
  className: string;
  name: string;
  outcome: Outcome;
  seconds: number | null;
}

export interface RunReport {
  schemaVersion: 1;
  source: 'junit';
  completeness: 'unknown';
  id: string;
  project?: string;
  importedAt: string;
  tests: ReportTest[];
}

const label = (value: string | null) => (value ?? '').replace(/[\x00-\x1F\x7F]/g, ' ').trim().slice(0, 240);

export async function importJUnit(xml: string, projectName = ''): Promise<RunReport> {
  if (new TextEncoder().encode(xml).length > reportByteLimit) throw Error('Use a JUnit XML file up to 1 MiB.');
  if (/<!\s*(?:doctype|entity)\b/i.test(xml)) throw Error('Document types and entity declarations are disabled.');
  if (/<\?(?!xml\s)/i.test(xml)) throw Error('XML processing instructions are disabled.');
  const doc = new DOMParser().parseFromString(xml, 'application/xml');
  const root = doc.documentElement;
  if (doc.doctype || doc.getElementsByTagNameNS('*', 'parsererror').length || root.namespaceURI ||
      !['testsuite', 'testsuites'].includes(root.localName)) throw Error('The file is not a supported JUnit XML report.');
  const tests: ReportTest[] = [];
  // Only inspect the suite structure and direct testcase statuses. Body text and attributes
  // containing diagnostic messages, paths, properties, or output never enter the model.
  const visit = (node: Element, suite: string, depth: number) => {
    if (depth > 20) throw Error('JUnit suite nesting exceeds the supported limit.');
    if (node.localName === 'testsuite') suite = label(node.getAttribute('name')) || suite;
    for (const child of node.children) {
      if (child.namespaceURI) continue;
      if (child.localName === 'testsuite' || child.localName === 'testsuites') visit(child, suite, depth + 1);
      else if (child.localName === 'testcase' && node.localName === 'testsuite') {
        if (tests.length >= reportTestLimit) throw Error('A report can contain up to 2,000 tests.');
        const name = label(child.getAttribute('name'));
        if (!name) throw Error('Each JUnit testcase needs a name.');
        const types = new Set([...child.children].filter(item => !item.namespaceURI).map(item => item.localName));
        const duration = child.getAttribute('time');
        const parsed = duration !== null && /^\d+(?:\.\d+)?$/.test(duration) ? Number(duration) : NaN;
        tests.push({suite, className: label(child.getAttribute('classname')), name,
          outcome: types.has('error') ? 'error' : types.has('failure') ? 'failed' : types.has('skipped') ? 'skipped' : 'passed',
          seconds: Number.isFinite(parsed) && parsed <= 604800 ? parsed : null});
      }
    }
  };
  visit(root, '', 0);
  if (!tests.length) throw Error('The report contains no supported testcases.');
  const project = label(projectName).slice(0, 80);
  const normalized = tests.map(test => JSON.stringify(test)).sort();
  const fingerprint = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify([project, normalized])));
  const id = Array.from(new Uint8Array(fingerprint), byte => byte.toString(16).padStart(2, '0')).join('');
  return {schemaVersion: 1, source: 'junit', completeness: 'unknown', id, ...(project ? {project} : {}),
    importedAt: new Date().toISOString(), tests};
}

export function reportCounts(report: RunReport) {
  const counts: Record<Outcome, number> = {passed: 0, failed: 0, error: 0, skipped: 0};
  for (const test of report.tests) counts[test.outcome]++;
  return counts;
}

function uniqueTests(tests: ReportTest[]) {
  const index = new Map<string, ReportTest | null>();
  for (const test of tests) {
    const id = JSON.stringify([test.suite, test.className, test.name]);
    index.set(id, index.has(id) ? null : test);
  }
  return index;
}

export function compareReports(baseline: RunReport, current: RunReport) {
  const previous = uniqueTests(baseline.tests);
  const latest = uniqueTests(current.tests);
  const changes: {test: ReportTest; previous: ReportTest; secondsDelta: number | null}[] = [];
  let added = 0, removed = 0, ambiguous = 0;
  let newlyFailing = 0, newlyPassing = 0, persistentFailures = 0;
  const failed = (test: ReportTest) => test.outcome === 'failed' || test.outcome === 'error';
  for (const id of new Set([...previous.keys(), ...latest.keys()])) {
    const from = previous.get(id), to = latest.get(id);
    if (from === null || to === null) {ambiguous++; continue;}
    if (!from) {added++; continue;}
    if (!to) {removed++; continue;}
    if (failed(to) && failed(from)) persistentFailures++;
    else if (failed(to)) newlyFailing++;
    else if (to.outcome === 'passed' && failed(from)) newlyPassing++;
    if (from.outcome !== to.outcome || from.seconds !== to.seconds) {
      changes.push({test: to, previous: from,
        secondsDelta: from.seconds === null || to.seconds === null ? null : to.seconds - from.seconds});
    }
  }
  return {added, removed, ambiguous, changes, newlyFailing, newlyPassing, persistentFailures};
}

export function suspectedFlakyTests(report: RunReport, history: RunReport[]) {
  if (!report.project) return [];
  const results = history.filter(run => run.project === report.project).map(run => uniqueTests(run.tests));
  if (results.length < 3) return [];
  const suspected: {test: ReportTest; passed: number; failed: number}[] = [];
  for (const [id, test] of uniqueTests(report.tests)) {
    if (!test) continue;
    let passed = 0, failed = 0;
    for (const result of results) {
      const outcome = result.get(id)?.outcome;
      if (outcome === 'passed') passed++;
      else if (outcome === 'failed') failed++;
    }
    if (passed + failed >= 3 && passed && failed) suspected.push({test, passed, failed});
  }
  return suspected;
}

export function exportJUnit(report: RunReport) {
  const escape = (value: string) => value.replace(/[&<>"']/g, character =>
    ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'})[character]!);
  const groups = new Map<string, ReportTest[]>();
  for (const test of report.tests) {
    const group = groups.get(test.suite) ?? [];
    if (!groups.has(test.suite)) groups.set(test.suite, group);
    group.push(test);
  }
  const elements = {passed: '', failed: '<failure/>', error: '<error/>', skipped: '<skipped/>'};
  return ['<?xml version="1.0" encoding="UTF-8"?>', '<testsuites>',
    ...[...groups].flatMap(([suite, tests]) => {
      const counts = reportCounts({...report, tests});
      return [`  <testsuite name="${escape(suite)}" tests="${tests.length}" failures="${counts.failed}" errors="${counts.error}" skipped="${counts.skipped}">`,
        '    <properties><property name="pom.original-completeness" value="unknown"/></properties>',
        ...tests.map(test => `    <testcase name="${escape(test.name)}" classname="${escape(test.className)}"${test.seconds === null ? '' : ` time="${test.seconds}"`}>${elements[test.outcome]}</testcase>`),
        '  </testsuite>'];
    }), '</testsuites>', ''].join('\n');
}

export function exportReportText(report: RunReport) {
  const counts = reportCounts(report);
  return ['Imported JUnit test results', `Imported ${report.importedAt}`, ...(report.project ? [`Project ${report.project}`] : []),
    'Original run completeness is unknown.',
    outcomes.map(outcome => `${counts[outcome]} ${outcome}`).join(', '), '',
    ...report.tests.map(test => `${test.outcome}  ${[test.suite, test.className, test.name].filter(Boolean).join(' / ')}${test.seconds === null ? '' : `  ${test.seconds}s`}`), ''].join('\n');
}

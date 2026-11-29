import {useEffect, useMemo, useState} from 'react';
import {compareReports, exportJUnit, exportReportText, importJUnit, outcomes, reportByteLimit, reportCounts, suspectedFlakyTests,
  type Outcome, type RunReport} from '../core/report';
import {reportHistory} from '../core/report-history';
import {ArtifactControls} from './report-artifacts';
import {artifacts} from '../core/report-artifacts';

const pageSize = 50;

export function ReportControls({download}: {download: (name: string, data: Blob) => void}) {
  const [open, setOpen] = useState(false);
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Test run history</summary>
    {open && <History download={download}/>}
  </details>;
}

function History({download}: {download: (name: string, data: Blob) => void}) {
  const [runs, setRuns] = useState<RunReport[]>([]);
  const [selected, setSelected] = useState('');
  const [baseline, setBaseline] = useState('');
  const [query, setQuery] = useState('');
  const [project, setProject] = useState('');
  const [outcome, setOutcome] = useState<Outcome | ''>('');
  const [page, setPage] = useState(0);
  const [pendingDelete, setPendingDelete] = useState('');
  const [message, setMessage] = useState('');
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let active = true;
    setBusy(true);
    void reportHistory({kind: 'list'}).then(saved => {
      if (!active) return;
      setRuns(saved);
      setSelected(saved[0]?.id ?? '');
    }).catch(() => {
      if (active) setMessage('Could not load local run history.');
    }).finally(() => {
      if (active) setBusy(false);
    });
    return () => {active = false;};
  }, []);
  const report = runs.find(run => run.id === selected);
  const previous = runs.find(run => run.id === baseline);
  const comparison = report && previous && report.project === previous.project ? compareReports(previous, report) : undefined;
  const suspected = useMemo(() => report ? suspectedFlakyTests(report, runs) : [], [report, runs]);
  const counts = report && reportCounts(report);
  const term = query.trim().toLowerCase();
  const tests = report?.tests.filter(test => (!outcome || test.outcome === outcome) &&
    [test.suite, test.className, test.name].some(value => value.toLowerCase().includes(term))) ?? [];
  const runLabel = (run: RunReport) => `${run.project ? run.project + ' · ' : ''}${new Date(run.importedAt).toLocaleString()} · ${run.tests.length} tests · ${run.id.slice(0, 8)}`;

  async function update(operation: () => Promise<void>) {
    setBusy(true);
    try {await operation();}
    catch (error) {setMessage(error instanceof Error ? error.message : 'Run history operation failed.');}
    finally {setBusy(false);}
  }
  function saveFile(extension: string, content: string, mime: string) {
    if (report) download(`run-${report.id.slice(0, 12)}.${extension}`, new Blob([content], {type: mime}));
  }
  return <>
    <p>Import pytest JUnit XML from a run you already completed. Test and parameter names are saved locally and may contain sensitive labels.</p>
    <label>Project label for new imports <input value={project} maxLength={80} onChange={event => setProject(event.target.value)}/></label>
    <label>Import JUnit XML <input type="file" accept=".xml,application/xml,text/xml" disabled={busy} onChange={event => {
      const file = event.currentTarget.files?.[0];
      event.currentTarget.value = '';
      if (!file) return;
      void update(async () => {
        if (file.size > reportByteLimit) throw Error('Use a JUnit XML file up to 1 MiB.');
        const imported = await importJUnit(await file.text(), project);
        setRuns(await reportHistory({kind: 'save', report: imported}));
        setSelected(imported.id);
        setBaseline('');
        setPendingDelete('');
        setPage(0);
        setMessage('Run loaded into local history. Identical results share one entry.');
      });
    }}/></label>
    <button disabled={busy} onClick={() => void update(async () => {
      const saved = await reportHistory({kind: 'list'});
      setRuns(saved);
      if (!saved.some(run => run.id === selected)) setSelected(saved[0]?.id ?? '');
      setPage(0);
      setMessage(saved.length ? 'Local history loaded.' : 'No saved runs.');
    })}>Load local history</button>
    <p role="status">{message}</p>
    {!!runs.length && <label>Saved run <select value={selected} onChange={event => {
      setSelected(event.target.value); setBaseline(''); setPage(0); setPendingDelete('');
    }}>
      <option value="">Select run</option>
      {runs.map(run => <option value={run.id} key={run.id}>{runLabel(run)}</option>)}
    </select></label>}
    {report && counts && <>
      <p>Original run completeness is unknown.</p>
      <p>{outcomes.map(item => `${counts[item]} ${item}`).join(' · ')}</p>
      <label>Search test results <input type="search" value={query} onChange={event => {setQuery(event.target.value); setPage(0);}}/></label>
      <label>Filter by outcome <select value={outcome} onChange={event => {
        setOutcome(event.target.value as Outcome | ''); setPage(0);
      }}>
        <option value="">All outcomes</option>
        {outcomes.map(item => <option key={item}>{item}</option>)}
      </select></label>
      <p>{tests.length} matching tests</p>
      <ul>{tests.slice(page * pageSize, (page + 1) * pageSize).map((test, index) => <li key={page * pageSize + index}>
        <strong>{test.outcome}</strong> · {[test.suite, test.className, test.name].filter(Boolean).join(' / ')}
        {test.seconds === null ? '' : ` · ${test.seconds}s`}
      </li>)}</ul>
      {tests.length > pageSize && <>
        <button disabled={page === 0} onClick={() => setPage(page - 1)}>Previous results</button>
        <button disabled={(page + 1) * pageSize >= tests.length} onClick={() => setPage(page + 1)}>Next results</button>
      </>}
      <label>Compare with baseline <select value={baseline} onChange={event => setBaseline(event.target.value)}>
        <option value="">Select baseline</option>
        {runs.filter(run => run.id !== selected && run.project === report.project).map(run =>
          <option value={run.id} key={run.id}>{runLabel(run)}</option>)}
      </select></label>
      {comparison && <>
        <p>{comparison.changes.length} changed · {comparison.added} added · {comparison.removed} absent from this report · {comparison.ambiguous} ambiguous identities</p>
        <p>{comparison.newlyFailing} newly failing · {comparison.newlyPassing} newly passing · {comparison.persistentFailures} failing in both reports</p>
        <ul>{comparison.changes.slice(0, pageSize).map(({test, previous, secondsDelta}, index) => <li key={index}>
          {[test.suite, test.className, test.name].filter(Boolean).join(' / ')} · {previous.outcome} → {test.outcome}
          {secondsDelta === null ? '' : ` · ${secondsDelta.toFixed(3)}s change`}
        </li>)}</ul>
        {comparison.changes.length > pageSize && <p>Showing the first {pageSize} changes.</p>}
      </>}
      {!!suspected.length && <>
        <p>{suspected.length} tests have both passed and failed in this project’s saved reports. Review the evidence before treating them as flaky.</p>
        <ul>{suspected.slice(0, pageSize).map(({test, passed, failed}, index) => <li key={index}>
          {[test.suite, test.className, test.name].filter(Boolean).join(' / ')} · {passed} passed · {failed} failed
        </li>)}</ul>
        {suspected.length > pageSize && <p>Showing the first {pageSize} tests with mixed outcomes.</p>}
      </>}
      <button disabled={busy} onClick={() => void update(async () => {
        const {items} = await artifacts({kind: 'list', runId: report.id});
        saveFile('json', JSON.stringify({...report, counts, artifacts: items}, null, 2), 'application/json');
      })}>Export run JSON</button>
      <button onClick={() => saveFile('xml', exportJUnit(report), 'application/xml')}>Export run JUnit XML</button>
      <button onClick={() => saveFile('txt', exportReportText(report), 'text/plain')}>Export run summary</button>
      <ArtifactControls runId={report.id} key={report.id} download={download}/>
      {pendingDelete === report.id ? <>
        <button disabled={busy} onClick={() => void update(async () => {
          const saved = await reportHistory({kind: 'delete', id: report.id});
          setRuns(saved); setSelected(saved[0]?.id ?? ''); setBaseline(''); setPage(0); setPendingDelete('');
          setMessage('Saved run deleted.');
        })}>Confirm delete saved run and attachments</button>
        <button onClick={() => setPendingDelete('')}>Cancel deletion</button>
      </> : <button disabled={busy} onClick={() => setPendingDelete(report.id)}>Delete saved run</button>}
    </>}
  </>;
}

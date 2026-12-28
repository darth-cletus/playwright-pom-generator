import {messageOf} from './messages';
import {useState} from 'react';
import {readCrossDocumentPlan, type CrossDocumentPlan} from '../core/cross-document';
import {defaultTestCase, readTestSuite, type TestSuite} from '../core/pytest';
import type {Workflow} from '../core/workflow';

export function CrossDocumentControls({workflow, draft, update}: {
  workflow: Workflow; draft: string; update: (suite: TestSuite) => void;
}) {
  const [target, setTarget] = useState('');
  const [artifactJson, setArtifactJson] = useState('[]');
  const [assertionJson, setAssertionJson] = useState('[]');
  const [left, setLeft] = useState('');
  const [right, setRight] = useState('');
  const [mode, setMode] = useState('scalar');
  const [message, setMessage] = useState('');
  let suite: TestSuite | undefined;
  let artifacts: CrossDocumentPlan['artifacts'] = [];
  try { suite = readTestSuite(JSON.parse(draft)); } catch { /* The suite editor accepts work in progress. */ }
  try {
    const parsed: unknown = JSON.parse(artifactJson);
    if (Array.isArray(parsed)) artifacts = parsed.filter((item: CrossDocumentPlan['artifacts'][number]): item is CrossDocumentPlan['artifacts'][number] => typeof item?.id === 'string').slice(0, 8);
  } catch { /* The artifact editor accepts work in progress. */ }
  const selected = suite?.cases.find(item => item.name === target);
  const reviewed = selected?.workflow ?? workflow;

  function load(plan?: CrossDocumentPlan) {
    setArtifactJson(JSON.stringify(plan?.artifacts ?? [], null, 2));
    setAssertionJson(JSON.stringify(plan?.assertions ?? [], null, 2));
    setLeft('');
    setRight('');
    setMessage('');
  }

  let plan: CrossDocumentPlan | undefined;
  let invalid = '';
  try {
    plan = readCrossDocumentPlan({schemaVersion: 1, artifacts: JSON.parse(artifactJson) as unknown,
      assertions: JSON.parse(assertionJson) as unknown}, reviewed);
  } catch (error) { invalid = messageOf(error); }

  function addAssertion() {
    try {
      const assertions: unknown = JSON.parse(assertionJson);
      if (!Array.isArray(assertions) || assertions.length >= 20) throw Error('Use at most 20 assertions.');
      let number = 1;
      while (assertions.some((item: {id?: unknown}) => item?.id === 'comparison_' + number)) number++;
      const reference = (artifact: string) => {
        const profile = artifacts.find(item => item.id === artifact)?.profile;
        const table = profile?.tables?.[0];
        return {reference: {artifact, ...(mode === 'scalar' ? {} : {extraction: table?.id ?? ''})},
          fields: mode === 'scalar' ? profile?.fields ?? [] : table?.columns ?? []};
      };
      const a = reference(left), b = reference(right);
      const mapping = (index: number) => ({left: a.fields[index]?.id ?? '', right: b.fields[index]?.id ?? ''});
      setAssertionJson(JSON.stringify([...assertions as unknown[], {id: 'comparison_' + number, mode, left: a.reference,
        right: b.reference, keys: mode === 'scalar' ? [] : [mapping(0)],
        fields: [{...mapping(mode === 'scalar' ? 0 : 1), operator: 'equals'}]}], null, 2));
      setMessage('');
    } catch (error) { setMessage(messageOf(error)); }
  }

  return <details>
    <summary>Configure cross-document assertions</summary>
    <label>Case <select aria-label="Cross-document case" value={target} onChange={event => {
      const name = event.target.value;
      setTarget(name);
      load(suite?.cases.find(item => item.name === name)?.crossDocument);
    }}>
      <option value="">New case from current workflow</option>
      {suite?.cases.map(item => <option key={item.name}>{item.name}</option>)}
    </select></label>
    {selected && <button onClick={() => load(selected.crossDocument)}>Load selected case assertions</button>}
    <p>Bind the final reviewed download steps to artifact IDs and extraction profiles. Use the workflow step numbers shown below.</p>
    {reviewed.steps.map((step, index) => step.action === 'download' ? <button key={index} disabled={!step.approved}
      onClick={() => {
        try {
          const entries: unknown = JSON.parse(artifactJson);
          if (!Array.isArray(entries) || entries.length >= 8 || entries.some((item: {step?: unknown}) => item?.step === index + 1)) {
            throw Error('Use one artifact per step and at most eight artifacts.');
          }
          const format = entries.length ? 'xlsx' : 'pdf';
          const profile = format === 'pdf' ? {schemaVersion: 1, fields: [], tables: []}
            : {schemaVersion: 1, worksheets: [], fields: [], tables: []};
          setArtifactJson(JSON.stringify([...entries as unknown[], {id: 'download_' + (index + 1),
            name: 'Download ' + (index + 1), step: index + 1, format, maxBytes: 1048576, profile}], null, 2));
          setMessage('');
        } catch (error) { setMessage(messageOf(error)); }
      }}>Bind reviewed download step {index + 1}</button> : null)}
    <label>Artifact extraction JSON <textarea maxLength={350000} value={artifactJson}
      onChange={event => setArtifactJson(event.target.value)}/></label>
    <label>Left artifact <select value={left} onChange={event => setLeft(event.target.value)}>
      <option value="">Select artifact</option>
      {artifacts.map((item, index) => <option key={index} value={item.id}>{item.name || item.id}</option>)}
    </select></label>
    <label>Right artifact <select value={right} onChange={event => setRight(event.target.value)}>
      <option value="">Select artifact</option>
      {artifacts.map((item, index) => <option key={index} value={item.id}>{item.name || item.id}</option>)}
    </select></label>
    <label>Comparison mode <select value={mode} onChange={event => setMode(event.target.value)}>
      <option value="scalar">Scalar comparison</option>
      <option value="exact">Exact keyed collection</option>
      <option value="leftContained">Left contained in right</option>
      <option value="rightContained">Right contained in left</option>
    </select></label>
    <button disabled={!left || !right || left === right} onClick={addAssertion}>Add comparison</button>
    <label>Assertion mappings JSON <textarea maxLength={100000} value={assertionJson}
      onChange={event => setAssertionJson(event.target.value)}/></label>
    {(message || invalid) && <p role="status">{message || invalid}</p>}
    <button disabled={!suite || !plan} onClick={() => {
      if (!suite || !plan) return;
      try {
        const test = selected ? {...selected, crossDocument: plan} : defaultTestCase(workflow, false, plan);
        update(readTestSuite({...suite, cases: selected ? suite.cases.map(item => item === selected ? test : item)
          : [...suite.cases, test]}));
        setTarget(test.name);
        setMessage('Cross-document assertions applied to the suite.');
      } catch (error) { setMessage(messageOf(error)); }
    }}>Apply cross-document assertions</button>
  </details>;
}

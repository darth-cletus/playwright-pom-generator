import {handleAsync} from './handle-async';
import {useState} from 'react';
import {readPdfProfile} from '../core/pdf-profile';
import {readXlsxProfile} from '../core/xlsx-profile';
import {readTestSuite, type TestSuite} from '../core/pytest';

const example = {
  schemaVersion: 1,
  pageCount: 1,
  requiredText: ['Recommended Plans'],
  fields: [{id: 'plan_id', strategy: 'label', match: 'Plan ID', type: 'string'}],
  checks: [{target: {field: 'plan_id'}, operator: 'equals', variable: 'POM_EXPECTED_PLAN'}],
};

const workbookExample = {
  schemaVersion: 1, worksheets: ['Plans'],
  fields: [{id: 'premium', sheet: 'Plans', cell: 'B2', type: 'currency'}],
  checks: [{target: {field: 'premium'}, operator: 'equals', variable: 'POM_PREMIUM'}],
};

export function DocumentProfileControls({format, draft, update, download}: {
  format: 'pdf' | 'xlsx';
  draft: string;
  update: (suite: TestSuite) => void;
  download: (name: string, blob: Blob) => void;
}) {
  const [open, setOpen] = useState(false);
  const name = format.toUpperCase();
  const [source, setSource] = useState(() => JSON.stringify(format === 'pdf' ? example : workbookExample, null, 2));
  const [target, setTarget] = useState('');
  const [message, setMessage] = useState('');
  let cases: TestSuite['cases'] = [];
  let invalidSuite = false;
  if (open) {
    try {cases = readTestSuite(JSON.parse(draft)).cases.filter(test => test.download);}
    catch {invalidSuite = true;}
  }
  const selected = cases.some(test => test.name === target) ? target : cases[0]?.name ?? '';
  const readProfile = format === 'pdf' ? readPdfProfile : readXlsxProfile;
  const profile = () => readProfile(JSON.parse(source));
  function run(operation: () => void) {
    try {operation();}
    catch (error) {setMessage(error instanceof SyntaxError ? 'Enter valid profile JSON.' :
      error instanceof Error ? error.message : `Could not update the ${name} profile.`);}
  }
  return <details onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Configure {name} download validation</summary>
    {open && <>
      <p>Choose a pytest case with a terminal download. Use environment variable names for expected values.</p>
      <label>Download case <select value={selected} onChange={event => setTarget(event.target.value)}>
        {!cases.length && <option value="">{invalidSuite ? 'Correct the suite JSON first' : 'Add a case with a download'}</option>}
        {cases.map(test => <option key={test.name}>{test.name}</option>)}
      </select></label>
      <button disabled={!selected} onClick={() => run(() => {
        const existing = cases.find(test => test.name === selected)?.download?.[format];
        if (!existing) throw Error(`The selected case has no saved ${name} profile.`);
        setSource(JSON.stringify(existing, null, 2));
        setMessage('Loaded the case profile.');
      })}>Load case {name} profile</button>
      <label>{name} extraction profile JSON
        <textarea value={source} maxLength={50000} onChange={event => setSource(event.target.value)}/>
      </label>
      <label>Import {name} profile <input type="file" accept=".json,application/json" onChange={handleAsync(async event => {
        const file = event.currentTarget.files?.[0];
        event.currentTarget.value = '';
        if (!file) return;
        try {
          if (file.size > 50000) throw Error(`Choose a ${name} profile under 50 KB.`);
          setSource(JSON.stringify(readProfile(JSON.parse(await file.text())), null, 2));
          setMessage(`${name} profile imported. Review it before applying.`);
        } catch (error) {
          setMessage(error instanceof SyntaxError ? 'Choose a valid profile JSON file.' :
            error instanceof Error ? error.message : `Could not import the ${name} profile.`);
        }
      })}/></label>
      <button onClick={() => run(() => {
        download(`${format}-profile.json`, new Blob([JSON.stringify(profile(), null, 2)], {type: 'application/json'}));
        setMessage(`${name} profile exported.`);
      })}>Export {name} profile</button>
      <button disabled={!selected} onClick={() => run(() => {
        const suite = readTestSuite(JSON.parse(draft));
        const configured = profile();
        update(readTestSuite({...suite, cases: suite.cases.map(test =>
          test.name === selected ? {...test, download: {...test.download!, [format]: configured}} : test)}));
        setMessage(`${name} profile applied to the selected download.`);
      })}>Apply {name} profile to download</button>
      <p role="status">{message}</p>
    </>}
  </details>;
}

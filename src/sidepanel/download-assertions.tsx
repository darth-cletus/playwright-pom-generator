import {useState} from 'react';
import {readPdfProfile, type PdfValueType} from '../core/pdf-profile';
import {readXlsxProfile} from '../core/xlsx-profile';
import type {TestDownload} from '../core/pytest';

const valueTypes: PdfValueType[] = ['string', 'integer', 'decimal', 'currency', 'percentage', 'date', 'boolean'];

export function DownloadAssertions({download, save}: {
  download?: TestDownload;
  save: (download: TestDownload) => Promise<boolean>;
}) {
  const [bytes, setBytes] = useState(String(download?.maxBytes ?? 1_048_576));
  const [digest, setDigest] = useState(download?.sha256Variable ?? '');
  const [format, setFormat] = useState<'pdf' | 'xlsx'>(download?.xlsx ? 'xlsx' : 'pdf');
  const [field, setField] = useState('');
  const [selector, setSelector] = useState('');
  const [sheet, setSheet] = useState('');
  const [type, setType] = useState<PdfValueType>('string');
  const [expected, setExpected] = useState('');
  const [error, setError] = useState('');
  const oppositeProfile = format === 'pdf' ? download?.xlsx : download?.pdf;

  function configuration(): TestDownload {
    return {...download, maxBytes: Number(bytes), sha256Variable: digest || undefined};
  }

  async function saveIntegrity() {
    setError('');
    try {
      await save(configuration());
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Review the file integrity checks.');
    }
  }

  async function appendField() {
    setError('');
    const next = configuration();
    const check = {target: {field}, operator: expected ? 'equals' : 'present', variable: expected || undefined};
    const definition = {id: field, type, required: true};
    try {
      if (format === 'pdf') {
        const profile = next.pdf;
        next.pdf = readPdfProfile({schemaVersion: 1, ...profile,
          fields: [...(profile?.fields ?? []), {...definition, strategy: 'label', match: selector}],
          checks: [...(profile?.checks ?? []), check]});
      } else {
        const profile = next.xlsx;
        next.xlsx = readXlsxProfile({schemaVersion: 1, ...profile,
          fields: [...(profile?.fields ?? []), {...definition, sheet, cell: selector}],
          checks: [...(profile?.checks ?? []), check]});
      }
      if (await save(next)) {
        setField('');
        setSelector('');
        setExpected('');
      }
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Review the document assertion.');
    }
  }

  return <details>
    <summary>Terminal download assertions</summary>
    <fieldset>
      <legend>File integrity</legend>
      <label>Maximum file bytes <input type="number" min={1} max={10_485_760} value={bytes}
        onChange={event => setBytes(event.target.value)}/></label>
      <label>SHA-256 environment variable <input value={digest} maxLength={64} autoComplete="off"
        onChange={event => setDigest(event.target.value)}/></label>
      <button onClick={() => void saveIntegrity()}>Apply file integrity checks</button>
    </fieldset>
    <fieldset>
      <legend>Add a document field assertion</legend>
      <label>Document format <select value={format} disabled={!!download?.pdf || !!download?.xlsx}
        onChange={event => {setFormat(event.target.value === 'pdf' ? 'pdf' : 'xlsx'); setSelector('');}}>
        <option value="pdf">PDF</option><option value="xlsx">XLSX</option>
      </select></label>
      <label>Field identifier <input value={field} maxLength={48} onChange={event => setField(event.target.value)}/></label>
      {format === 'xlsx' && <label>Worksheet <input value={sheet} maxLength={31}
        onChange={event => setSheet(event.target.value)}/></label>}
      <label>{format === 'pdf' ? 'PDF text label' : 'Cell address'}
        <input value={selector} maxLength={format === 'pdf' ? 160 : 6}
          onChange={event => setSelector(event.target.value)}/></label>
      <label>Value type <select value={type} onChange={event => setType(event.target.value as PdfValueType)}>
        {valueTypes.map(value => <option key={value}>{value}</option>)}
      </select></label>
      <label>Expected value environment variable <input value={expected} maxLength={64} autoComplete="off"
        onChange={event => setExpected(event.target.value)}/></label>
      <p>Leave the expected value blank to check that the field is present.</p>
      <button disabled={!!oppositeProfile || !field || !selector || format === 'xlsx' && !sheet}
        onClick={() => void appendField()}>Apply document field assertion</button>
      {error && <p role="alert">{error}</p>}
    </fieldset>
    {(download?.pdf ?? download?.xlsx)?.fields.map(item => <p key={item.id}>{item.id} ({item.type})</p>)}
  </details>;
}

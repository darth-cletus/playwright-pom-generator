import {required} from '../core/required';
import {useState} from 'react';
import {comparisonArtifacts, type RuntimeArtifacts} from '../core/project';
import {readCrossDocumentConfiguration} from '../core/cross-document';
import type {PdfValueType} from '../core/pdf-profile';

const types: PdfValueType[] = ['string', 'integer', 'decimal', 'currency', 'percentage', 'date', 'boolean'];

export function DocumentComparison({sources, apply}: {
  sources: {id: string; label: string}[];
  apply: (plan: RuntimeArtifacts) => void;
}) {
  const [pdf, setPdf] = useState(sources[0]?.id ?? '');
  const [xlsx, setXlsx] = useState(sources[1]?.id ?? '');
  const [label, setLabel] = useState('');
  const [sheet, setSheet] = useState('');
  const [cell, setCell] = useState('');
  const [type, setType] = useState<PdfValueType>('string');
  const [operator, setOperator] = useState('equals');
  const [caseInsensitive, setCaseInsensitive] = useState(false);
  const [tolerance, setTolerance] = useState('');
  const [error, setError] = useState('');

  function submit() {
    setError('');
    try {
      const position = (source: string) => sources.findIndex(item => item.id === source) + 1;
      const plan = readCrossDocumentConfiguration({schemaVersion: 1, artifacts: [
        {id: 'pdf_document', name: 'PDF document', step: position(pdf), format: 'pdf', maxBytes: 1_048_576,
          profile: {schemaVersion: 1, fields: [{id: 'value', strategy: 'label', match: label, type}]}},
        {id: 'xlsx_document', name: 'XLSX document', step: position(xlsx), format: 'xlsx', maxBytes: 1_048_576,
          profile: {schemaVersion: 1, fields: [{id: 'value', sheet, cell, type}]}},
      ], assertions: [{id: 'compare_values', mode: 'scalar', left: {artifact: 'pdf_document'}, right: {artifact: 'xlsx_document'},
        keys: [], fields: [{left: 'value', right: 'value', operator,
          ...(type === 'string' && caseInsensitive ? {caseInsensitive: true} : {}),
          ...(['integer', 'decimal', 'currency', 'percentage'].includes(type) && operator === 'equals' && tolerance ? {tolerance} : {}),
        }]}]}, 'step', step => ({step: step as number}));
      apply(comparisonArtifacts(plan, step => required(sources[step - 1]).id));
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : 'Review the comparison.');
    }
  }

  return <details>
    <summary>Compare a PDF field with an XLSX cell</summary>
    <label>PDF download <select value={pdf} onChange={event => setPdf(event.target.value)}>
      <option value="">Select download</option>
      {sources.map(source => <option value={source.id} key={source.id}>{source.label}</option>)}
    </select></label>
    <label>PDF text label <input maxLength={160} value={label} onChange={event => setLabel(event.target.value)}/></label>
    <label>XLSX download <select value={xlsx} onChange={event => setXlsx(event.target.value)}>
      <option value="">Select download</option>
      {sources.map(source => <option value={source.id} key={source.id}>{source.label}</option>)}
    </select></label>
    <label>Worksheet <input maxLength={31} value={sheet} onChange={event => setSheet(event.target.value)}/></label>
    <label>Cell address <input maxLength={6} value={cell} onChange={event => setCell(event.target.value)}/></label>
    <label>Value type <select value={type} onChange={event => {
      setType(event.target.value as PdfValueType);
      setOperator('equals');
    }}>{types.map(value => <option key={value}>{value}</option>)}</select></label>
    <label>Comparison <select value={operator} onChange={event => setOperator(event.target.value)}>
      <option value="equals">Equals</option><option value="notEquals">Does not equal</option>
      {['integer', 'decimal', 'currency', 'percentage', 'date'].includes(type) && <>
        <option value="greaterThan">Greater than</option><option value="atLeast">At least</option>
        <option value="lessThan">Less than</option><option value="atMost">At most</option>
      </>}
    </select></label>
    {type === 'string' && <label><input type="checkbox" checked={caseInsensitive}
      onChange={event => setCaseInsensitive(event.target.checked)}/> Ignore case</label>}
    {['integer', 'decimal', 'currency', 'percentage'].includes(type) && operator === 'equals' &&
      <label>Numeric tolerance <input maxLength={31} value={tolerance} onChange={event => setTolerance(event.target.value)}/></label>}
    {error && <p role="alert">{error}</p>}
    <button disabled={!pdf || !xlsx || pdf === xlsx || !label || !sheet || !cell} onClick={submit}>Apply document comparison</button>
  </details>;
}

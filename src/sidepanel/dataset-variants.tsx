import {required} from '../core/required';
import {newArtifactId, type DatasetColumn, type SavedDataset} from '../core/project';

type Variant = SavedDataset['variants'][number];
type References = 'variables' | 'pdfVariables' | 'xlsxVariables';
const referenceGroups: {key: References; label: string}[] = [
  {key: 'variables', label: 'Input parameter'},
  {key: 'pdfVariables', label: 'PDF expectation'},
  {key: 'xlsxVariables', label: 'XLSX expectation'},
];
const environment = /^[A-Z][A-Z0-9_]{0,63}$/;

export function validDatasetVariants(variants: Variant[]) {
  return variants.length > 0 && variants.length <= 20 &&
    new Set(variants.map(variant => variant.id)).size === variants.length &&
    variants.every(variant => variant.name.trim() && referenceGroups.every(({key}) =>
      Object.values(variant[key] ?? {}).every(reference => environment.test(reference))));
}

function move<T>(items: T[], index: number) {
  const next = [...items];
  [next[index - 1], next[index]] = [required(next[index]), required(next[index - 1])];
  return next;
}

export function DatasetVariants({variants, columns, change, changeColumns}: {
  variants: Variant[]; columns: DatasetColumn[]; change: (variants: Variant[]) => void;
  changeColumns: (columns: DatasetColumn[]) => void;
}) {
  function replace(index: number, variant: Variant) {
    change(variants.map((previous, position) => position === index ? variant : previous));
  }

  function addVariant() {
    const taken = new Set(variants.map(variant => variant.name));
    let index = variants.length + 1;
    while (taken.has('variant_' + index)) index++;
    change([...variants, {id: newArtifactId(), name: 'variant_' + index, variables: {}}]);
  }

  function updateReference(index: number, variant: Variant, key: References, column: string, value: string) {
    const references = {...variant[key]};
    if (value) references[column] = value;
    else delete references[column];
    replace(index, {...variant, [key]: references});
  }

  return <fieldset>
    <legend>Dataset variants</legend>
    <p>Enter environment variable names for each variant.</p>
    {columns.map((column, index) => <div key={column.id}>
      <label>Column name <input value={column.name} maxLength={64} onChange={event =>
        changeColumns(columns.map(item => item.id === column.id ? {...item, name: event.target.value} : item))}/></label>
      <button disabled={!index} onClick={() => changeColumns(move(columns, index))}>Move column up</button>
      <button onClick={() => changeColumns(columns.filter(item => item.id !== column.id))}>Remove column</button>
    </div>)}
    <button disabled={columns.length >= 40} onClick={() =>
      changeColumns([...columns, {id: newArtifactId(), name: 'Column ' + (columns.length + 1)}])}>Add column</button>
    {variants.map((variant, index) => <fieldset key={variant.id}>
      <legend>Variant {index + 1}</legend>
      <label>Variant name <input value={variant.name} maxLength={48}
        onChange={event => replace(index, {...variant, name: event.target.value})}/></label>
      {referenceGroups.flatMap(({key, label}) => (key === 'variables'
        ? columns.map(column => [column.id, variant.variables[column.id] ?? '', column.name] as const)
        : Object.entries(variant[key] ?? {}).map(([name, value]) => [name, value, name] as const)).map(([parameter, reference, name]) =>
        <label key={key + '/' + parameter}>{label} {name}
          <input value={reference} maxLength={64} placeholder="POM_VALUE" autoComplete="off" spellCheck={false}
            aria-invalid={reference !== '' && !environment.test(reference)}
            onChange={event => updateReference(index, variant, key, parameter, event.target.value)}/>
        </label>))}
      <button disabled={!index} onClick={() => change(move(variants, index))}>Move variant up</button>
      <button disabled={variants.length >= 20} onClick={() => {
        const names = new Set(variants.map(item => item.name));
        let suffix = 1;
        while (names.has(variant.name.slice(0, 35) + '_copy_' + suffix)) suffix++;
        change([...variants, {...structuredClone(variant), id: newArtifactId(), name: variant.name.slice(0, 35) + '_copy_' + suffix}]);
      }}>Duplicate variant</button>
      <button disabled={variants.length <= 1} onClick={() => change(variants.filter((_, position) => position !== index))}>
        Remove variant {index + 1}
      </button>
    </fieldset>)}
    <button disabled={variants.length >= 20} onClick={addVariant}>Add variant</button>
  </fieldset>;
}

import {required} from '../core/required';
import {newArtifactId, type DatasetColumn, type SavedParameter} from '../core/project';
import {parameterTypes, type ParameterType} from '../core/pytest';

export function TestParameters({parameters, columns, referenced, change}: {
  parameters: SavedParameter[];
  columns: DatasetColumn[];
  referenced: ReadonlySet<string>;
  change: (parameters: SavedParameter[]) => void;
}) {
  function update(id: string, fields: Partial<SavedParameter>) {
    change(parameters.map(item => item.id === id ? {...item, ...fields} : item));
  }

  return <details>
    <summary>Test parameters ({parameters.length})</summary>
    {parameters.map(item => <fieldset key={item.id}>
      <legend>{item.name || 'Test parameter'}</legend>
      <label>Parameter name <input value={item.name} maxLength={48}
        onChange={event => update(item.id, {name: event.target.value})}/></label>
      <label>Parameter type <select value={item.type}
        onChange={event => update(item.id, {type: event.target.value as ParameterType})}>
        {parameterTypes.map(type => <option key={type}>{type}</option>)}
      </select></label>
      <label>Dataset column <select value={item.column} onChange={event => update(item.id, {column: event.target.value})}>
        {!columns.some(column => column.id === item.column) && <option value={item.column}>Select a column</option>}
        {columns.map(column => <option key={column.id} value={column.id}>{column.name}</option>)}
      </select></label>
      <button disabled={referenced.has(item.id)}
        onClick={() => change(parameters.filter(parameter => parameter.id !== item.id))}>Remove parameter</button>
    </fieldset>)}
    <button disabled={parameters.length >= 40 || !columns.length} onClick={() => {
      const name = 'Parameter ' + (parameters.length + 1);
      change([...parameters, {id: newArtifactId(), name, type: 'string', column: required(columns[0]).id}]);
    }}>Add parameter</button>
  </details>;
}

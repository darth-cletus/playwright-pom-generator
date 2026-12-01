import {reportHistoryLimit, type RunReport} from './report';

const databaseName = 'pom-run-history';
export const reportStore = 'runs';
export const artifactStore = 'artifacts';

export async function openReportDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(databaseName, 1);
    let blocked = false;
    request.onupgradeneeded = () => {
      const database = request.result;
      database.createObjectStore(reportStore, {keyPath: 'id'});
      database.createObjectStore(artifactStore, {keyPath: 'id'}).createIndex('run', 'runId');
      database.createObjectStore('artifact-content');
    };
    request.onsuccess = () => {
      if (blocked) request.result.close();
      else resolve(request.result);
    };
    request.onerror = () => reject(Error('Could not open local run history.'));
    request.onblocked = () => {
      blocked = true;
      reject(Error('Close other extension panels and try again.'));
    };
  });
}

type HistoryOperation = {kind: 'list'} | {kind: 'save'; report: RunReport} | {kind: 'delete'; id: string};

export async function reportHistory(operation: HistoryOperation): Promise<RunReport[]> {
  const database = await openReportDatabase();
  try {
    return await new Promise((resolve, reject) => {
      const stores = operation.kind === 'delete' ? [reportStore, artifactStore, 'artifact-content'] : [reportStore];
      const transaction = database.transaction(stores, operation.kind === 'list' ? 'readonly' : 'readwrite');
      const store = transaction.objectStore(reportStore);
      let result: RunReport[] = [];
      let failure: string | undefined;
      transaction.oncomplete = () => resolve(result);
      transaction.onabort = () => reject(Error(failure ?? 'Could not update local run history.'));
      const read = store.getAll();
      read.onsuccess = () => {
        result = read.result as RunReport[];
        if (operation.kind === 'save' && !result.some(run => run.id === operation.report.id)) {
          if (result.length >= reportHistoryLimit) {
            failure = 'Run history is full. Delete a saved run before importing another.';
            transaction.abort();
            return;
          }
          store.add(operation.report);
          result.push(operation.report);
        } else if (operation.kind === 'delete') {
          const attachments = transaction.objectStore(artifactStore);
          const keys = attachments.index('run').getAllKeys(operation.id);
          keys.onsuccess = () => keys.result.forEach(id => {
            attachments.delete(id);
            transaction.objectStore('artifact-content').delete(id);
          });
          store.delete(operation.id);
          result = result.filter(run => run.id !== operation.id);
        }
        result.sort((left, right) => right.importedAt.localeCompare(left.importedAt) || left.id.localeCompare(right.id));
      };
    });
  } finally {
    database.close();
  }
}

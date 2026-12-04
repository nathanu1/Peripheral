/**
 * Where Moments live: one IndexedDB store on this device. Nothing here talks to a network.
 */
import type { Moment } from './types';

const NAME = 'peripheral-moments';
const STORE = 'moments';

let opening: Promise<IDBDatabase> | null = null;

function open(): Promise<IDBDatabase> {
  opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(NAME, 1);
    request.onupgradeneeded = () => request.result.createObjectStore(STORE, { keyPath: 'id' });
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => {
      opening = null;
      reject(request.error ?? new Error('Storage is unavailable'));
    };
  });
  return opening;
}

async function run<T>(
  mode: IDBTransactionMode,
  work: (store: IDBObjectStore) => IDBRequest<T>,
): Promise<T> {
  const database = await open();
  return new Promise((resolve, reject) => {
    const transaction = database.transaction(STORE, mode);
    const request = work(transaction.objectStore(STORE));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error ?? new Error('Storage failed'));
    transaction.onabort = () => reject(transaction.error ?? new Error('Storage failed'));
  });
}

export const allMoments = () => run<Moment[]>('readonly', (store) => store.getAll());
export const putMoment = (moment: Moment) => run('readwrite', (store) => store.put(moment));
export const deleteMoment = (id: string) => run('readwrite', (store) => store.delete(id));
export const clearMoments = () => run('readwrite', (store) => store.clear());

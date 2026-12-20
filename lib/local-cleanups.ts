// Camera evidence stays in IndexedDB. This demo never sends photos to an AI.
export interface CleanupDraft {
  id: string;
  before: string;
  after?: string;
  startedAt: string;
}

export interface FinishedCleanup extends CleanupDraft {
  after: string;
  completedAt: string;
  points: number;
}

export interface LocalCleanupState {
  draft: CleanupDraft | null;
  history: FinishedCleanup[];
  totalCompleted: number;
  totalPoints: number;
}

export const emptyCleanupState = (): LocalCleanupState => ({
  draft: null, history: [], totalCompleted: 0, totalPoints: 0,
});

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (!window.indexedDB) {
      reject(new Error('Photo storage is unavailable. Enable site storage to continue.'));
      return;
    }
    const request = indexedDB.open('sprout-camera', 1);
    request.onupgradeneeded = () => request.result.createObjectStore('cleanups');
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(new Error('Could not open photo storage. Check your browser storage settings.'));
    request.onblocked = () => reject(new Error('Close other Sprout tabs and try again.'));
  });
}

async function transaction(
  userId: string,
  update?: (state: LocalCleanupState) => LocalCleanupState,
): Promise<LocalCleanupState> {
  const database = await openDatabase();
  return new Promise((resolve, reject) => {
    const tx = database.transaction('cleanups', update ? 'readwrite' : 'readonly');
    const store = tx.objectStore('cleanups');
    const request = store.get(userId);
    let state = emptyCleanupState();
    let failure: unknown;
    request.onsuccess = () => {
      try {
        state = request.result ?? emptyCleanupState();
        if (update) {
          state = update(state);
          store.put(state, userId);
        }
      } catch (error) {
        failure = error;
        tx.abort();
      }
    };
    tx.oncomplete = () => { database.close(); resolve(state); };
    tx.onabort = tx.onerror = () => {
      database.close();
      reject(failure ?? new Error('Could not save your photos. Check available device storage and try again.'));
    };
  });
}

export const loadCleanups = (userId: string) => transaction(userId);

export const saveBefore = (userId: string, before: string) => transaction(userId, (state) => {
  if (state.draft) throw new Error('A cleanup is already in progress. Refresh to continue it.');
  return { ...state, draft: { id: crypto.randomUUID(), before, startedAt: new Date().toISOString() } };
});

export const saveAfter = (userId: string, draftId: string, after: string) => transaction(userId, (state) => {
  if (!state.draft || state.draft.id !== draftId) throw new Error('This cleanup changed. Refresh to continue.');
  return { ...state, draft: { ...state.draft, after } };
});

export const finishCleanup = (userId: string, draftId: string, points: number) => transaction(userId, (state) => {
  // Repeated clicks, reloads, and concurrent tabs cannot award the same draft twice.
  if (state.history.some((item) => item.id === draftId)) return state;
  if (!state.draft?.after || state.draft.id !== draftId) throw new Error('Take both photos before verifying.');
  const completed: FinishedCleanup = {
    ...state.draft, after: state.draft.after, completedAt: new Date().toISOString(), points,
  };
  return {
    draft: null,
    history: [completed, ...state.history].slice(0, 20),
    totalCompleted: state.totalCompleted + 1,
    totalPoints: state.totalPoints + points,
  };
});

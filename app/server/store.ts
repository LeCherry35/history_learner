import type { DatabaseSync } from 'node:sqlite';
import type { ProgressState } from '../src/types.ts';
import { loadProgress, saveProgress, transaction } from './db.ts';

/** The user's progress. The server is its only writer, so it is kept in memory between saves. */
export class Store {
  private state: ProgressState;

  constructor(private db: DatabaseSync, private afterSave: () => void = () => {}) {
    this.state = loadProgress(db);
  }

  get(): ProgressState {
    return this.state;
  }

  /** Apply a mutation, drop entries without status and notes, persist. */
  mutate(fn: (state: ProgressState) => void): ProgressState {
    try {
      fn(this.state);
      for (const [id, item] of Object.entries(this.state.items)) {
        if (!item.status && item.notes.length === 0) delete this.state.items[id];
      }
      transaction(this.db, () => saveProgress(this.db, this.state));
    } catch (e) {
      this.state = loadProgress(this.db); // memory must not keep what was not saved
      throw e;
    }
    this.afterSave();
    return this.state;
  }
}

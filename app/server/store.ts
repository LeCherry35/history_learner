import fs from 'node:fs';
import path from 'node:path';
import type { ProgressState } from '../src/types.ts';

export class Store {
  private state: ProgressState;

  constructor(private file: string) {
    this.state = this.load();
  }

  private load(): ProgressState {
    try {
      const data = JSON.parse(fs.readFileSync(this.file, 'utf8')) as ProgressState;
      return { items: data.items ?? {} };
    } catch {
      return { items: {} };
    }
  }

  private save() {
    fs.mkdirSync(path.dirname(this.file), { recursive: true });
    const tmp = `${this.file}.tmp`;
    fs.writeFileSync(tmp, JSON.stringify(this.state, null, 2), 'utf8');
    fs.renameSync(tmp, this.file);
  }

  get(): ProgressState {
    return this.state;
  }

  /** Apply a mutation, drop entries without status and notes, persist. */
  mutate(fn: (state: ProgressState) => void): ProgressState {
    fn(this.state);
    for (const [id, item] of Object.entries(this.state.items)) {
      if (!item.status && item.notes.length === 0) delete this.state.items[id];
    }
    this.save();
    return this.state;
  }
}

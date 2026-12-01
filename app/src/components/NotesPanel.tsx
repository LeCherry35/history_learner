import { useState } from 'react';
import type { IndexEntry } from '../App';
import type { Note, ProgressState, Status } from '../types';
import PeopleWorks from './PeopleWorks';

interface Props {
  entry: IndexEntry;
  progress: ProgressState;
  onSelect: (id: string) => void;
  onClose: () => void;
  /** null = remove from board (for a point: removes its whole topic). */
  onMove: (status: Status | null) => void;
  onAdd: (text: string) => void;
  onEdit: (noteId: string, text: string) => void;
  onDelete: (noteId: string) => void;
}

const fmt = (iso: string) => new Date(iso).toLocaleString();
const STATUS_LABEL = { in_progress: 'In progress', complete: 'Complete', none: 'Not started' } as const;

function NoteView({ note, editable, onEdit, onDelete }: {
  note: Note;
  editable: boolean;
  onEdit: (text: string) => void;
  onDelete: () => void;
}) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(note.text);

  if (editing) {
    const save = () => {
      if (text.trim()) onEdit(text);
      setEditing(false);
    };
    return (
      <div className="note">
        <textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
        <div className="note-actions">
          <button onClick={save}>Save</button>
          <button className="ghost" onClick={() => setEditing(false)}>Cancel</button>
        </div>
      </div>
    );
  }
  return (
    <div className="note">
      <div className="note-text">{note.text}</div>
      <div className="note-foot">
        <span className="muted">{fmt(note.updatedAt)}</span>
        {editable && (
          <span className="note-actions">
            <button className="ghost" onClick={() => { setText(note.text); setEditing(true); }}>Edit</button>
            <button className="ghost danger" onClick={() => confirm('Delete this note?') && onDelete()}>
              Delete
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

export default function NotesPanel({ entry, progress, onSelect, onClose, onMove, onAdd, onEdit, onDelete }: Props) {
  const [draft, setDraft] = useState('');
  const { node, parent, path } = entry;
  const item = progress.items[node.id];
  const status = item?.status;
  const editable = status === 'in_progress';
  const notes = item?.notes ?? [];
  const isPoint = node.level === 'point';
  const canTrack = node.level === 'topic' || isPoint;

  const add = () => {
    if (!draft.trim()) return;
    onAdd(draft);
    setDraft('');
  };

  return (
    <aside className="notes-panel">
      <div className="panel-head">
        <div>
          {path.length > 0 && <div className="crumbs">{path.join(' › ')}</div>}
          <h2>{node.title}</h2>
        </div>
        <button className="icon-btn" onClick={onClose} title="Close">✕</button>
      </div>

      <div className="status-bar">
        {canTrack && <span className={`badge ${status ?? 'none'}`}>{STATUS_LABEL[status ?? 'none']}</span>}
        {status !== 'in_progress' && <button onClick={() => onMove('in_progress')}>Start</button>}
        {status !== 'complete' && <button onClick={() => onMove('complete')}>Mark complete</button>}
        {!isPoint && (
          <button className="ghost" onClick={() => onMove(null)}>Remove from board</button>
        )}
        {isPoint && parent && (
          <button className="ghost" onClick={() => onSelect(parent.id)}>↑ Topic</button>
        )}
      </div>

      {node.bullets.length > 0 && (
        <section>
          <h3>Details</h3>
          <ul className="bullets">
            {node.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </section>
      )}

      <PeopleWorks node={node} />

      {node.children.length > 0 && (
        <section>
          <h3>{node.level === 'topic' ? 'Points' : 'Contents'}</h3>
          <ul className="child-list">
            {node.children.map((c) => {
              const s = progress.items[c.id]?.status;
              const n = progress.items[c.id]?.notes.length ?? 0;
              return (
                <li key={c.id} onClick={() => onSelect(c.id)}>
                  <span className={`dot ${s ?? 'none'}`} />
                  <span className="label">{c.title}</span>
                  {n > 0 && <span className="note-count">📝 {n}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canTrack && (
        <section>
          <h3>Notes {notes.length > 0 && <span className="muted">({notes.length})</span>}</h3>
          {editable ? (
            <div className="note-new">
              <textarea
                placeholder="Add a note… (Ctrl+Enter to save)"
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add();
                }}
              />
              <button onClick={add} disabled={!draft.trim()}>Add note</button>
            </div>
          ) : (
            <p className="muted hint">Move this {node.level} to In Progress to add notes.</p>
          )}
          {[...notes].reverse().map((n) => (
            <NoteView
              key={n.id}
              note={n}
              editable={editable}
              onEdit={(text) => onEdit(n.id, text)}
              onDelete={() => onDelete(n.id)}
            />
          ))}
        </section>
      )}
    </aside>
  );
}

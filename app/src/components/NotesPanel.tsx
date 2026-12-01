import { useState } from 'react';
import type { IndexEntry } from '../App';
import type { Note, ProgressState, Status } from '../types';
import { useLang } from '../i18n';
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


function NoteView({ note, editable, onEdit, onDelete }: {
  note: Note;
  editable: boolean;
  onEdit: (text: string) => void;
  onDelete: () => void;
}) {
  const { lang, t } = useLang();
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
          <button onClick={save}>{t.save}</button>
          <button className="ghost" onClick={() => setEditing(false)}>{t.cancel}</button>
        </div>
      </div>
    );
  }
  return (
    <div className="note">
      <div className="note-text">{note.text}</div>
      <div className="note-foot">
        <span className="muted">{new Date(note.updatedAt).toLocaleString(lang)}</span>
        {editable && (
          <span className="note-actions">
            <button className="ghost" onClick={() => { setText(note.text); setEditing(true); }}>{t.edit}</button>
            <button className="ghost danger" onClick={() => confirm(t.confirmDeleteNote) && onDelete()}>
              {t.delete}
            </button>
          </span>
        )}
      </div>
    </div>
  );
}

export default function NotesPanel({ entry, progress, onSelect, onClose, onMove, onAdd, onEdit, onDelete }: Props) {
  const { t } = useLang();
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
        <button className="icon-btn" onClick={onClose} title={t.close}>✕</button>
      </div>

      <div className="status-bar">
        {canTrack && <span className={`badge ${status ?? 'none'}`}>{t.status[status ?? 'none']}</span>}
        {status !== 'in_progress' && <button onClick={() => onMove('in_progress')}>{t.start}</button>}
        {status !== 'complete' && <button onClick={() => onMove('complete')}>{t.markComplete}</button>}
        {!isPoint && (
          <button className="ghost" onClick={() => onMove(null)}>{t.removeFromBoard}</button>
        )}
        {isPoint && parent && (
          <button className="ghost" onClick={() => onSelect(parent.id)}>{t.toTopic}</button>
        )}
      </div>

      {node.bullets.length > 0 && (
        <section>
          <h3>{t.details}</h3>
          <ul className="bullets">
            {node.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </section>
      )}

      <PeopleWorks node={node} />

      {node.children.length > 0 && (
        <section>
          <h3>{node.level === 'topic' ? t.points : t.contents}</h3>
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
          <h3>{t.notes} {notes.length > 0 && <span className="muted">({notes.length})</span>}</h3>
          {editable ? (
            <div className="note-new">
              <textarea
                placeholder={t.notePlaceholder}
                value={draft}
                onChange={(e) => setDraft(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add();
                }}
              />
              <button onClick={add} disabled={!draft.trim()}>{t.addNote}</button>
            </div>
          ) : (
            <p className="muted hint">{t.notesLocked[isPoint ? 'point' : 'topic']}</p>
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

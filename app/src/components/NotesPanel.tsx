import { useState } from 'react';
import { Button, CloseButton, Textarea } from '@mantine/core';
import { IconArrowUp, IconNotes } from '@tabler/icons-react';
import type { IndexEntry } from '../App';
import type { Film, Note, ProgressState, Scores } from '../types';
import { useLang } from '../i18n';
import { colorScore, topicsOf } from '../progress';
import Films from './Films';
import PeopleWorks from './PeopleWorks';
import ScoreDot from './ScoreDot';

interface Props {
  entry: IndexEntry;
  progress: ProgressState;
  scores: Scores;
  /** Topic ids that have a test. */
  testIds: Set<string>;
  films: Map<string, Film>;
  onSelect: (id: string) => void;
  onClose: () => void;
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
        <Textarea
          autoFocus
          value={text}
          onChange={(e) => setText(e.currentTarget.value)}
          onKeyDown={(e) => {
            if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) save();
            if (e.key === 'Escape') setEditing(false);
          }}
        />
        <div className="note-actions">
          <Button variant="subtle" color="gray" onClick={() => setEditing(false)}>{t.cancel}</Button>
          <Button onClick={save}>{t.save}</Button>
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
            <Button size="compact-xs" variant="subtle" color="gray" onClick={() => { setText(note.text); setEditing(true); }}>
              {t.edit}
            </Button>
            <Button size="compact-xs" variant="subtle" color="red" onClick={() => confirm(t.confirmDeleteNote) && onDelete()}>
              {t.delete}
            </Button>
          </span>
        )}
      </div>
    </div>
  );
}

export default function NotesPanel({ entry, progress, scores, testIds, films, onSelect, onClose, onAdd, onEdit, onDelete }: Props) {
  const { t } = useLang();
  const [draft, setDraft] = useState('');
  const { node, parent, path } = entry;
  const item = progress.items[node.id];
  const status = item?.status;
  const editable = status === 'in_progress';
  const notes = item?.notes ?? [];
  const isPoint = node.level === 'point';
  const canTrack = node.level === 'topic' || isPoint;
  /** A point scores through its topic; an era or period sums its topics. */
  const scored = (isPoint ? (parent ? [parent.id] : []) : topicsOf(node).map((n) => n.id)).filter((id) => testIds.has(id) || id in scores);
  const score = scored.reduce((n, id) => n + (scores[id] ?? 0), 0);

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
        <CloseButton onClick={onClose} title={t.close} aria-label={t.close} />
      </div>

      {isPoint && parent && (
        <div className="status-bar">
          <Button size="compact-xs" variant="subtle" color="gray" leftSection={<IconArrowUp size={12} />} onClick={() => onSelect(parent.id)}>
            {t.toTopic}
          </Button>
        </div>
      )}

      {node.bullets.length > 0 && (
        <section>
          <h3 className="eyebrow">{t.details}</h3>
          <ul className="bullets">
            {node.bullets.map((b, i) => <li key={i}>{b}</li>)}
          </ul>
        </section>
      )}

      <PeopleWorks node={node} />

      {node.children.length > 0 && (
        <section>
          <h3 className="eyebrow">{node.level === 'topic' ? t.points : t.contents}</h3>
          <ul className="child-list">
            {node.children.map((c) => {
              const n = progress.items[c.id]?.notes.length ?? 0;
              return (
                <li key={c.id} onClick={() => onSelect(c.id)}>
                  <ScoreDot score={colorScore(c, node, scores)} />
                  <span className="label">{c.title}</span>
                  {n > 0 && <span className="note-count"><IconNotes size={13} stroke={1.75} />{n}</span>}
                </li>
              );
            })}
          </ul>
        </section>
      )}

      {canTrack && (
        <section>
          <h3 className="eyebrow">{t.notes} {notes.length > 0 && <span className="muted">{notes.length}</span>}</h3>
          {editable ? (
            <div className="note-new">
              <Textarea
                placeholder={t.notePlaceholder}
                value={draft}
                onChange={(e) => setDraft(e.currentTarget.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) add();
                }}
              />
              <Button onClick={add} disabled={!draft.trim()}>{t.addNote}</Button>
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

      <Films node={node} films={films} />

      {scored.length > 0 && (
        <section className="score">
          <h3 className="eyebrow">{isPoint ? t.topicScore : t.score}</h3>
          <span className="score-value">{score}</span>
        </section>
      )}
    </aside>
  );
}

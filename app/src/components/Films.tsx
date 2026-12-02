import { useEffect, useState } from 'react';
import { Button, SegmentedControl, Tooltip } from '@mantine/core';
import { useLang } from '../i18n';
import type { Film, FilmKind, ProgramNode } from '../types';
import WikiName from './WikiName';

const TOP = 5;
const SORT_KEY = 'learner.filmSort';
export const FILM_SORTS = ['relevance', 'rating', 'accuracy', 'kind'] as const;
export type FilmSort = (typeof FILM_SORTS)[number];
const KIND_ORDER: FilmKind[] = ['film', 'miniseries', 'series'];

const isSort = (x: unknown): x is FilmSort => FILM_SORTS.includes(x as FilmSort);
function savedSort(): FilmSort {
  try {
    const s = localStorage.getItem(SORT_KEY);
    if (isSort(s)) return s;
  } catch {
    /* storage unavailable */
  }
  return 'relevance';
}

/** The lists arrive best IMDb rating first, so a stable sort keeps that order among ties. */
function sorted(direct: Film[], related: Film[], sort: FilmSort): Film[] {
  const byRating = [...direct, ...related].sort(
    (a, b) => (b.imdbRating ?? -1) - (a.imdbRating ?? -1) || (b.imdbVotes ?? 0) - (a.imdbVotes ?? 0),
  );
  switch (sort) {
    case 'relevance': return [...direct, ...related];
    case 'rating': return byRating;
    case 'accuracy': return byRating.sort((a, b) => (b.accuracy ?? 0) - (a.accuracy ?? 0));
    case 'kind': return byRating.sort((a, b) => KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind));
  }
}

function FilmItem({ film: f }: { film: Film }) {
  const { t } = useLang();
  const rating = f.imdbRating !== undefined && `IMDb ${f.imdbRating.toFixed(1)}`;
  return (
    <li>
      <WikiName name={f.title} link={f.link} title={f.description} />
      <span className="muted"> · {f.year}{f.yearEnd && f.yearEnd !== f.year && `–${f.yearEnd}`}</span>
      {f.kind !== 'film' && <span className="muted"> · {t.filmKind[f.kind]}</span>}
      {(f.imdbId || rating) && ' · '}
      {f.imdbId ? (
        <a href={`https://www.imdb.com/title/${f.imdbId}/`} target="_blank" rel="noopener noreferrer">{rating || 'IMDb'}</a>
      ) : rating}
      <div className="film-foot muted">
        {f.director}
        {f.accuracy && <span title={f.accuracyNote}> · {t.accuracy(f.accuracy)}</span>}
      </div>
    </li>
  );
}

export default function Films({ node, films }: { node: ProgramNode; films: Map<string, Film> }) {
  const { t } = useLang();
  const [sort, setSort] = useState(savedSort);
  const [all, setAll] = useState(false);
  useEffect(() => {
    try {
      localStorage.setItem(SORT_KEY, sort);
    } catch {
      /* storage unavailable */
    }
  }, [sort]);
  const pick = (ids: string[] = []) => ids.map((id) => films.get(id)).filter((f): f is Film => !!f);
  const list = sorted(pick(node.films?.direct), pick(node.films?.related), sort);
  if (!list.length) return null;
  const shown = all ? list : list.slice(0, TOP);
  return (
    <section className="films">
      <h3 className="eyebrow">
        {t.films} <span className="muted">{shown.length < list.length ? t.topOf(shown.length, list.length) : list.length}</span>
      </h3>
      <SegmentedControl
        className="film-sort"
        aria-label={t.filmSortLabel}
        fullWidth
        value={sort}
        onChange={(s) => setSort(s as FilmSort)}
        data={FILM_SORTS.map((s) => ({
          value: s,
          label: <Tooltip label={t.filmSort[s].hint} multiline w={240}><span>{t.filmSort[s].label}</span></Tooltip>,
        }))}
      />
      <ul className="entry-list">
        {shown.map((f) => <FilmItem key={f.id} film={f} />)}
      </ul>
      {list.length > TOP && (
        <Button size="compact-xs" variant="subtle" color="gray" onClick={() => setAll(!all)}>
          {all ? t.collapse : t.showAll(list.length)}
        </Button>
      )}
    </section>
  );
}

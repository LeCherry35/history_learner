import { LANGS, type MatchRound, type TestLevel, type TestQuestion, type TopicTest } from './types';

export interface MixedQuestion extends TestQuestion {
  topicId: string;
  /** Title from the test file, in case the topic is gone from the program. */
  topic: string;
  tr: TopicTest['tr'];
}

export type LoadedTest = TopicTest & { id: string };

export const MAX_SLOTS = 8;
export const MAX_CARDS = 16;

/** Round kinds that can be mixed across topics; each has one fixed meaning of slot → card. */
export const KINDS = ['dates', 'kinship', 'creators', 'deeds', 'dynasty', 'capitals'] as const;
export type Kind = (typeof KINDS)[number];
export const isKind = (k?: string): k is Kind => KINDS.includes(k as Kind);

export const shuffle = <T,>(xs: T[]) =>
  xs.map((x) => [Math.random(), x] as const).sort((a, b) => a[0] - b[0]).map(([, x]) => x);

/** Splits `total` between buckets of the given capacities as equally as possible, randomly placing the remainder. */
function split(capacities: number[], total: number): number[] {
  const take = capacities.map(() => 0);
  let left = Math.min(total, capacities.reduce((a, b) => a + b, 0));
  while (left > 0) {
    const open = capacities.map((c, i) => i).filter((i) => take[i] < capacities[i]);
    const share = Math.floor(left / open.length);
    if (share > 0) {
      for (const i of open) {
        const n = Math.min(share, capacities[i] - take[i]);
        take[i] += n;
        left -= n;
      }
    } else {
      for (const i of shuffle(open).slice(0, left)) take[i]++;
      left = 0;
    }
  }
  return take;
}

function shuffleOptions(q: TestQuestion): TestQuestion {
  const order = shuffle(q.options.map((_, i) => i));
  return { ...q, options: order.map((i) => q.options[i]), answer: order.indexOf(q.answer) };
}

/** Keeps only questions and match slots of the given levels; a round left without slots is dropped. */
export const filterLevels = <T extends TopicTest>(tests: T[], levels: TestLevel[]): T[] =>
  tests.map((t) => ({
    ...t,
    questions: t.questions.filter((q) => levels.includes(q.level)),
    match: t.match && {
      ...t.match,
      rounds: t.match.rounds.map((r) => ({ ...r, slots: r.slots.filter((s) => levels.includes(s.level)) })).filter((r) => r.slots.length),
    },
  }));

/** An item stays unless all of its points are dropped; an item without points always stays. */
const keepByPoints = (points: string[] | undefined, skip: string[] | undefined) =>
  !skip?.length || !points?.length || points.some((p) => !skip.includes(p));

/** Drops questions and match slots whose points are all dropped (topic id → dropped point ids); a round left without slots is dropped. */
export const filterPoints = <T extends LoadedTest>(tests: T[], skip: Record<string, string[]>): T[] =>
  tests.map((t) => ({
    ...t,
    questions: t.questions.filter((q) => keepByPoints(q.points, skip[t.id])),
    match: t.match && {
      ...t.match,
      rounds: t.match.rounds
        .map((r) => ({ ...r, slots: r.slots.filter((s) => keepByPoints(s.points, skip[t.id])) }))
        .filter((r) => r.slots.length),
    },
  }));

/** Drops solved questions and match cards; a slot or round left without cards is dropped too. */
export const filterUnsolved = <T extends TopicTest>(tests: T[], solved: Set<string>): T[] =>
  tests.map((t) => ({
    ...t,
    questions: t.questions.filter((q) => !solved.has(q.id)),
    match: t.match && {
      ...t.match,
      rounds: t.match.rounds
        .map((r) => ({
          ...r,
          slots: r.slots
            .map((s) => {
              const keep = s.ids.map((id, i) => [id, i] as const).filter(([id]) => !solved.has(id)).map(([, i]) => i);
              return { ...s, answers: keep.map((i) => s.answers[i]), ids: keep.map((i) => s.ids[i]) };
            })
            .filter((s) => s.ids.length),
        }))
        .filter((r) => r.slots.length),
    },
  }));

export function pickQuestions(tests: LoadedTest[], total: number): MixedQuestion[] {
  const take = split(tests.map((t) => t.questions.length), total);
  return shuffle(
    tests.flatMap((t, i) =>
      shuffle(t.questions).slice(0, take[i]).map((q) => ({ ...shuffleOptions(q), topicId: t.id, topic: t.title, tr: t.tr })),
    ),
  );
}

/** Rounds grouped by `kind` across topics; a round without a known kind is a group of its own. */
function roundGroups(tests: TopicTest[]): MatchRound[][] {
  const groups = new Map<string, MatchRound[]>();
  tests.forEach((t, ti) =>
    (t.match?.rounds ?? []).forEach((r, ri) => {
      const key = isKind(r.kind) ? r.kind : `#${ti}/${ri}`;
      groups.set(key, [...(groups.get(key) ?? []), { ...r, tr: t.tr }]);
    }),
  );
  return [...groups.values()];
}

export const roundGroupCount = (tests: TopicTest[]) => roundGroups(tests).length;

type Tr = NonNullable<TopicTest['tr']>;

/** Translations merged per language; earlier ones win. */
const mergeTr = (trs: (TopicTest['tr'] | undefined)[]): Tr =>
  Object.fromEntries(LANGS.map((l) => [l, Object.assign({}, ...[...trs].reverse().map((t) => t?.[l]))]));

/** Texts seen in a round, kept unique in every language: one set per language plus the source. */
function uniqueTexts(tr: Tr) {
  const used = [undefined, ...LANGS].map((l) => ({ show: (x: string) => (l && tr[l]?.[x]) ?? x, seen: new Set<string>() }));
  return {
    has: (texts: string[]) => used.some((u) => texts.some((x) => u.seen.has(u.show(x)))),
    add: (texts: string[]) => used.forEach((u) => texts.forEach((x) => u.seen.add(u.show(x)))),
  };
}

function mergeGroup(group: MatchRound[]): MatchRound {
  const take = split(group.map((r) => r.slots.length), MAX_SLOTS);
  const tr = mergeTr(group.map((r) => r.tr));
  const used = uniqueTexts(tr);
  let cards = 0;
  const slots = group.flatMap((r, i) => {
    const picked: MatchRound['slots'] = [];
    for (const slot of shuffle(r.slots)) {
      if (picked.length >= take[i]) break;
      const texts = [slot.label, ...slot.answers];
      if (used.has(texts) || (cards > 0 && cards + slot.answers.length > MAX_CARDS)) continue;
      used.add(texts);
      cards += slot.answers.length;
      picked.push(slot);
    }
    return picked;
  });
  const { kind, title, hint } = group[0];
  return { kind, title, hint, tr, slots: shuffle(slots) };
}

/** A round with fewer cards is padded with noise cards up to this. */
export const MIN_CARDS = 5;

/** Rounds whose cards are of one sort: the same kind, or the same round (by its title) for a round without a kind. */
const sameSort = (a: MatchRound, b: MatchRound) => (isKind(a.kind) ? a.kind === b.kind : !isKind(b.kind) && a.title === b.title);

/**
 * Pads a round with fewer than `MIN_CARDS` cards with random cards of the same sort from `sources` (all tests,
 * unfiltered): of rounds of the same kind, or, for a round without a kind, its own cards left out of the test.
 * Cards of a slot whose label is in the round are skipped (they would be right answers), and so is a card whose text,
 * in any language, already is in the round.
 */
function addDecoys(round: MatchRound, sources: TopicTest[]): MatchRound {
  const need = MIN_CARDS - round.slots.reduce((n, s) => n + s.answers.length, 0);
  if (need <= 0) return round;
  const pool = sources.flatMap((t) =>
    (t.match?.rounds ?? []).filter((r) => sameSort(round, r)).flatMap((r) => r.slots.map((s) => ({ s, tr: t.tr }))),
  );
  const used = uniqueTexts(mergeTr([round.tr, ...pool.map((p) => p.tr)]));
  round.slots.forEach((s) => used.add([s.label, ...s.answers]));
  const ordered = shuffle(pool.filter(({ s }) => !used.has([s.label])).flatMap(({ s, tr }) => s.answers.map((a) => ({ a, tr }))));
  const picked: typeof ordered = [];
  for (const p of ordered) {
    if (picked.length >= need) break;
    if (used.has([p.a])) continue;
    used.add([p.a]);
    picked.push(p);
  }
  if (!picked.length) return round;
  return { ...round, tr: mergeTr([round.tr, ...picked.map((p) => p.tr)]), decoys: picked.map((p) => p.a) };
}

/**
 * Picks `count` round groups, preferring those that span more topics, and merges each into one round;
 * a round with few cards gets noise cards from `sources` (all loaded tests, unfiltered).
 */
export function buildRounds(tests: TopicTest[], count: number, sources: TopicTest[] = []): MatchRound[] {
  return roundGroups(tests)
    .map((g) => [g, g.length + Math.random() * 0.5] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([g]) => addDecoys(mergeGroup(g), sources));
}

export const mergeWiki = (tests: TopicTest[]): Record<string, string> =>
  Object.assign({}, ...tests.map((t) => t.match?.wiki ?? {}));

import type { MatchRound, TestLevel, TestQuestion, TopicTest } from './types';

export interface MixedQuestion extends TestQuestion {
  topic: string;
}

export const MAX_SLOTS = 8;
export const MAX_CARDS = 16;

/** Round kinds that can be mixed across topics; each has one fixed meaning of slot → card. */
export const KINDS: Record<string, { title: string; hint: string }> = {
  dates: { title: 'Даты и события', hint: 'Соедините год и событие' },
  kinship: { title: 'Кто кому кем приходится', hint: 'Найдите, о ком идёт речь' },
  creators: { title: 'Кто что создал', hint: 'Соедините автора и его творение' },
  deeds: { title: 'Кто чем известен', hint: 'Соедините человека и то, чем он известен' },
  dynasty: { title: 'Кто из какой династии', hint: 'Перетащите правителей к их династии' },
  capitals: { title: 'Столицы', hint: 'Соедините государство и его столицу' },
};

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

export const LEVEL_LABELS: Record<TestLevel, string> = { easy: 'Easy', medium: 'Medium', hard: 'Hard' };

/** Keeps only questions of the given levels; visual rounds are not levelled. */
export const filterLevels = (tests: TopicTest[], levels: TestLevel[]): TopicTest[] =>
  tests.map((t) => ({ ...t, questions: t.questions.filter((q) => levels.includes(q.level)) }));

export function pickQuestions(tests: TopicTest[], total: number): MixedQuestion[] {
  const take = split(tests.map((t) => t.questions.length), total);
  return shuffle(
    tests.flatMap((t, i) =>
      shuffle(t.questions).slice(0, take[i]).map((q) => ({ ...shuffleOptions(q), topic: t.title })),
    ),
  );
}

/** Rounds grouped by `kind` across topics; a round without a known kind is a group of its own. */
function roundGroups(tests: TopicTest[]): MatchRound[][] {
  const groups = new Map<string, MatchRound[]>();
  tests.forEach((t, ti) =>
    (t.match?.rounds ?? []).forEach((r, ri) => {
      const key = r.kind && KINDS[r.kind] ? r.kind : `#${ti}/${ri}`;
      groups.set(key, [...(groups.get(key) ?? []), r]);
    }),
  );
  return [...groups.values()];
}

export const roundGroupCount = (tests: TopicTest[]) => roundGroups(tests).length;

function mergeGroup(group: MatchRound[]): MatchRound {
  const take = split(group.map((r) => r.slots.length), MAX_SLOTS);
  const used = new Set<string>();
  let cards = 0;
  const slots = group.flatMap((r, i) => {
    const picked: MatchRound['slots'] = [];
    for (const slot of shuffle(r.slots)) {
      if (picked.length >= take[i]) break;
      const texts = [slot.label, ...slot.answers];
      if (texts.some((x) => used.has(x)) || (cards > 0 && cards + slot.answers.length > MAX_CARDS)) continue;
      texts.forEach((x) => used.add(x));
      cards += slot.answers.length;
      picked.push(slot);
    }
    return picked;
  });
  const meta = (group[0].kind && KINDS[group[0].kind]) || group[0];
  return { kind: group[0].kind, title: meta.title, hint: meta.hint, slots: shuffle(slots) };
}

/** Picks `count` round groups, preferring those that span more topics, and merges each into one round. */
export function buildRounds(tests: TopicTest[], count: number): MatchRound[] {
  return roundGroups(tests)
    .map((g) => [g, g.length + Math.random() * 0.5] as const)
    .sort((a, b) => b[1] - a[1])
    .slice(0, count)
    .map(([g]) => mergeGroup(g));
}

export const mergeWiki = (tests: TopicTest[]): Record<string, string> =>
  Object.assign({}, ...tests.map((t) => t.match?.wiki ?? {}));

import { useEffect, useState } from 'react';

const CACHE_KEY = 'learner.wikiThumbs';
const API = 'https://en.wikipedia.org/w/api.php';

function loadCache(): Record<string, string | null> {
  try {
    return JSON.parse(localStorage.getItem(CACHE_KEY) ?? '{}');
  } catch {
    return {};
  }
}

function saveCache(cache: Record<string, string | null>) {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(cache));
  } catch {
    /* storage unavailable: keep in memory only */
  }
}

/** Thumbnail URLs for Wikipedia page titles, fetched in batches of 50 (one request each), cached in localStorage. */
async function fetchThumbs(titles: string[]): Promise<Record<string, string | null>> {
  const out: Record<string, string | null> = {};
  for (let i = 0; i < titles.length; i += 50) {
    const batch = titles.slice(i, i + 50);
    const params = new URLSearchParams({
      action: 'query', prop: 'pageimages', piprop: 'thumbnail', pithumbsize: '240',
      redirects: '1', format: 'json', formatversion: '2', origin: '*', titles: batch.join('|'),
    });
    const res = await fetch(`${API}?${params}`);
    if (!res.ok) throw new Error(`wiki ${res.status}`);
    const { query } = await res.json();
    // Follow normalization and redirects back to the requested title.
    const alias = new Map<string, string>();
    for (const r of [...(query.normalized ?? []), ...(query.redirects ?? [])]) alias.set(r.to, alias.get(r.from) ?? r.from);
    for (const t of batch) out[t] = null;
    for (const page of query.pages ?? []) {
      const src: string | null = page.thumbnail?.source ?? null;
      out[page.title] = src;
      for (const [to, from] of alias) if (to === page.title) out[from] = src;
    }
  }
  return out;
}

/** Map of page title → thumbnail URL (null = no picture). Missing keys are still loading. */
export function useWikiThumbs(titles: string[]): Record<string, string | null> {
  const key = [...new Set(titles)].sort().join('|');
  const [thumbs, setThumbs] = useState<Record<string, string | null>>(loadCache);

  useEffect(() => {
    const cache = loadCache();
    const missing = key.split('|').filter((t) => t && !(t in cache));
    if (missing.length === 0) return;
    let alive = true;
    fetchThumbs(missing).then(
      (got) => {
        const next = { ...loadCache(), ...got };
        saveCache(next);
        if (alive) setThumbs(next);
      },
      () => {
        /* offline or rate-limited: cards fall back to initials; not cached, so it retries next time */
      },
    );
    return () => {
      alive = false;
    };
  }, [key]);

  return thumbs;
}

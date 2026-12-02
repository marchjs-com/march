// Find in a worker for big documents: the text is sent once per change, every query runs here,
// so typing in the find box never freezes the page.
import { findMatches } from './find.ts';
import type { Query } from './find.ts';

type Req = { id: number, text?: string, q: Query, locale?: string, limit?: number };
type Res = { id: number, matches: ReturnType<typeof findMatches>['matches'], error: ReturnType<typeof findMatches>['error'], ms: number };
const scope = self as unknown as { onmessage: ((e: MessageEvent<Req>) => void) | null, postMessage(m: Res): void };

let text = '';
scope.onmessage = (e) => {
  const d = e.data;
  if (typeof d.text === 'string') text = d.text;
  const t0 = performance.now();
  const r = findMatches(text, d.q, { locale: d.locale, limit: d.limit });
  scope.postMessage({ id: d.id, matches: r.matches, error: r.error, ms: performance.now() - t0 });
};

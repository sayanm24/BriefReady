import { useEffect, useMemo, useRef, useState } from 'react';
import { CATEGORY_IDS, CATEGORY_LABELS, STATUS_IDS } from '../../shared/categories';
import type { ItemStatus, ReviewItem } from '../../shared/types';
import { ReviewItemCard } from './ReviewItemCard';

const STATUS_WORDS: Record<ItemStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

type Filter = 'all' | ItemStatus;

interface ReviewPanelProps {
  items: ReviewItem[];
  selectedId: string | null;
  /** Changes when a highlight was clicked and the point should be scrolled into view. */
  focusNonce: number;
  onSelect: (id: string) => void;
}

export function ReviewPanel({ items, selectedId, focusNonce, onSelect }: ReviewPanelProps) {
  const [filter, setFilter] = useState<Filter>('all');
  const cardRefs = useRef(new Map<string, HTMLLIElement>());

  const counts = useMemo(() => {
    const c: Record<Filter, number> = { all: items.length, confirmed: 0, unclear: 0, missing: 0 };
    for (const item of items) c[item.status] += 1;
    return c;
  }, [items]);

  const groups = useMemo(
    () =>
      CATEGORY_IDS.map((cat) => ({
        id: cat,
        label: CATEGORY_LABELS[cat],
        items: items.filter((i) => i.category === cat && (filter === 'all' || i.status === filter)),
      })).filter((g) => g.items.length > 0),
    [items, filter],
  );

  // A highlight was clicked: make sure its point is visible, then bring it into view.
  useEffect(() => {
    if (!selectedId || focusNonce === 0) return;
    const item = items.find((i) => i.id === selectedId);
    if (item && filter !== 'all' && item.status !== filter) {
      setFilter('all');
      return; // effect re-runs after the filter change renders
    }
    const el = cardRefs.current.get(selectedId);
    if (!el) return;
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches === true;
    el.scrollIntoView({ block: 'nearest', behavior: reduce ? 'auto' : 'smooth' });
    el.querySelector<HTMLButtonElement>('button')?.focus({ preventScroll: true });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [focusNonce, filter]);

  const filters: Filter[] = ['all', ...STATUS_IDS];

  if (items.length === 0) {
    return (
      <p className="ws-empty">
        No points were found in this request. Try adding more detail and review again.
      </p>
    );
  }

  return (
    <div className="ws-review">
      <div className="ws-filters" role="group" aria-label="Filter points by label">
        {filters.map((f) => (
          <button
            key={f}
            type="button"
            data-status={f}
            className={`ws-filter${filter === f ? ' is-active' : ''}`}
            aria-pressed={filter === f}
            onClick={() => setFilter(f)}
          >
            {f === 'all' ? 'All' : STATUS_WORDS[f]} {counts[f]}
          </button>
        ))}
      </div>
      {groups.length === 0 && <p className="ws-empty">No points with this label.</p>}
      {groups.map((group, gi) => (
        <section key={group.id} className="ws-group" aria-labelledby={`ws-group-${group.id}`}>
          <h3 id={`ws-group-${group.id}`} className="ws-group-title">
            <span className="ws-group-num" aria-hidden="true">
              {String(gi + 1).padStart(2, '0')}
            </span>
            {group.label}
            <span className="ws-group-count">{group.items.length}</span>
          </h3>
          <ul className="ws-points">
            {group.items.map((item) => (
              <ReviewItemCard
                key={item.id}
                ref={(el) => {
                  if (el) cardRefs.current.set(item.id, el);
                  else cardRefs.current.delete(item.id);
                }}
                item={item}
                selected={item.id === selectedId}
                onSelect={() => onSelect(item.id)}
              />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

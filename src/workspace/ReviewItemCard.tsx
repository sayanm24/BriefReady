import { forwardRef } from 'react';
import { buildHint } from '../../shared/build/buildHints';
import type { ReviewItem } from '../../shared/types';
import { AlertIcon } from '../components/icons';
import { StatusTag } from '../components/StatusTag';

interface ReviewItemCardProps {
  item: ReviewItem;
  selected: boolean;
  onSelect: () => void;
}

export const ReviewItemCard = forwardRef<HTMLLIElement, ReviewItemCardProps>(
  function ReviewItemCard({ item, selected, onSelect }, ref) {
    const hasQuotes = item.quotes.length > 0;
    const hint = buildHint(item);
    return (
      <li ref={ref} className={`ws-point${selected ? ' is-selected' : ''}`} data-item-id={item.id}>
        <button
          type="button"
          className="ws-point-button"
          aria-pressed={selected}
          onClick={onSelect}
          aria-describedby={hasQuotes ? undefined : `${item.id}-noquote`}
        >
          <span className="ws-point-head">
            <StatusTag status={item.status} />
            <span className="ws-point-text">{item.text}</span>
          </span>
          {hasQuotes ? (
            <span className="ws-point-quotes">
              <span className="ws-point-label">Client's exact words</span>
              {item.quotes.map((q, i) => (
                <q key={`${q.start}-${i}`} className="client-words ws-point-quote">
                  {q.text}
                </q>
              ))}
            </span>
          ) : (
            <span id={`${item.id}-noquote`} className="ws-point-noquote">
              Not in the client's text.
            </span>
          )}
          {hint && (
            <span className="ws-point-reason ws-point-hint">
              <strong>What to build: </strong>
              {hint}
            </span>
          )}
          {item.reason && !(item.status === 'confirmed' && item.vagueTerm) && (
            <span className="ws-point-reason">
              <strong>Why: </strong>
              {item.reason}
            </span>
          )}
          {item.vagueTerm && (
            <span className="ws-point-vague">
              <AlertIcon aria-hidden="true" /> Vague term: <q>{item.vagueTerm}</q>
              {item.status === 'confirmed' && item.reason ? ` — ${item.reason}` : ''}
            </span>
          )}
          {item.blocked && (
            <span className="ws-point-blocked">
              <strong>Blocked: </strong>
              {item.blocked}
            </span>
          )}
        </button>
      </li>
    );
  },
);

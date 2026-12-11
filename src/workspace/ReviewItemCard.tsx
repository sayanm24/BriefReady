import { forwardRef } from 'react';
import type { ItemStatus, ReviewItem } from '../../shared/types';
import { AlertIcon, CheckIcon, DashIcon } from '../components/icons';

import '../styles/statusBurst.css';

const BURST_SLOTS = [0, 1, 2, 3, 4, 5];

const STATUS_WORDS: Record<ItemStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

function StatusTag({ status }: { status: ItemStatus }) {
  const Icon = status === 'confirmed' ? CheckIcon : status === 'unclear' ? AlertIcon : DashIcon;
  const symbol = status === 'confirmed' ? '✓' : status === 'unclear' ? '?' : '!';
  return (
    <span className={`tag tag-${status} tag-burst tag-burst-${status}`}>
      {BURST_SLOTS.map((n) => (
        <span key={n} className="tag-burst-sym" aria-hidden="true">
          {symbol}
        </span>
      ))}
      <Icon aria-hidden="true" /> {STATUS_WORDS[status]}
    </span>
  );
}

interface ReviewItemCardProps {
  item: ReviewItem;
  selected: boolean;
  onSelect: () => void;
}

export const ReviewItemCard = forwardRef<HTMLLIElement, ReviewItemCardProps>(
  function ReviewItemCard({ item, selected, onSelect }, ref) {
    const hasQuotes = item.quotes.length > 0;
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
          {item.status !== 'confirmed' && item.reason && (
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

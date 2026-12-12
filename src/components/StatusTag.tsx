import type { ItemStatus } from '../../shared/types';
import { AlertIcon, CheckIcon, DashIcon } from './icons';

import '../styles/statusBurst.css';

const BURST_SLOTS = [0, 1, 2, 3, 4, 5];

const STATUS_WORDS: Record<ItemStatus, string> = {
  confirmed: 'Confirmed',
  unclear: 'Unclear',
  missing: 'Missing',
};

/** Status tag; hovering it bursts 6 symbols (✓ / ? / !) around it. */
export function StatusTag({ status, iconSize }: { status: ItemStatus; iconSize?: number }) {
  const Icon = status === 'confirmed' ? CheckIcon : status === 'unclear' ? AlertIcon : DashIcon;
  const symbol = status === 'confirmed' ? '✓' : status === 'unclear' ? '?' : '!';
  return (
    <span className={`tag tag-${status} tag-burst tag-burst-${status}`}>
      {BURST_SLOTS.map((n) => (
        <span key={n} className="tag-burst-sym" aria-hidden="true">
          {symbol}
        </span>
      ))}
      <Icon size={iconSize} aria-hidden="true" /> {STATUS_WORDS[status]}
    </span>
  );
}

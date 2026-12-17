import type { Readiness } from '../../shared/briefModel';
import type { TrustSummary } from '../../shared/types';

function plural(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function trustLine(trust: TrustSummary): string {
  return `${plural(trust.quotesChecked, 'quote', 'quotes')} checked against the original. ${plural(
    trust.claimsBlocked,
    'unsupported claim',
    'unsupported claims',
  )} blocked.`;
}

interface TrustBarProps {
  trust: TrustSummary;
  rechecked?: boolean;
  readiness: Readiness;
  onStartOver: () => void;
}

export function TrustBar({ trust, rechecked = false, readiness, onStartOver }: TrustBarProps) {
  const { confirmed, total } = readiness;
  const pct = total > 0 ? Math.round((confirmed / total) * 100) : 0;
  const label = `${confirmed} of ${plural(total, 'point', 'points')} confirmed`;
  return (
    <div className="ws-topbar">
      <div className="ws-topbar-main">
        <p className="ws-trust-line">{trustLine(trust)}</p>
        <p className="ws-recheck-note" role="status" aria-live="polite">
          {rechecked ? 'Rechecked by AI' : ''}
        </p>
      </div>
      <div className="ws-readiness">
        <span id="ws-readiness-label" className="ws-readiness-label">
          {label}
        </span>
        <div
          className="ws-readiness-track"
          role="progressbar"
          aria-labelledby="ws-readiness-label"
          aria-valuemin={0}
          aria-valuemax={total}
          aria-valuenow={confirmed}
          aria-valuetext={label}
        >
          <div className="ws-readiness-fill" style={{ width: `${pct}%` }} />
        </div>
      </div>
      <button type="button" className="text-link ws-start-over" onClick={onStartOver}>
        Start over
      </button>
    </div>
  );
}

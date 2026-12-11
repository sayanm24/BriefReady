import { Logo } from './Logo';

export type StepId = 'paste' | 'review' | 'edit' | 'ask';

const STEPS: { id: StepId; label: string }[] = [
  { id: 'paste', label: 'Paste' },
  { id: 'review', label: 'Review' },
  { id: 'edit', label: 'Edit' },
  { id: 'ask', label: 'Ask' },
];

interface HeaderProps {
  current: StepId;
  onHome?: () => void;
}

export function Header({ current, onHome }: HeaderProps) {
  return (
    <header className="app-header">
      <div className="container-wide app-header-inner">
        {onHome ? (
          <button
            type="button"
            className="wordmark"
            onClick={onHome}
            aria-label="BriefReady, start over"
          >
            <Brand />
          </button>
        ) : (
          <span className="wordmark">
            <Brand />
          </span>
        )}
        <nav aria-label="Progress">
          <ol className="steps">
            {STEPS.map((s) => (
              <li key={s.id} aria-current={s.id === current ? 'step' : undefined}>
                {s.label}
              </li>
            ))}
          </ol>
        </nav>
      </div>
    </header>
  );
}

function Brand() {
  return (
    <>
      <span className="brand-mark">
        <Logo />
      </span>
      <span className="brand-text">
        <span className="wordmark-name">
          Brief<span>Ready</span>
        </span>
        <span className="brand-tagline">Brief generation &amp; a freelancer platform</span>
      </span>
    </>
  );
}

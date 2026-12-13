import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
} from 'react';
import { AskIcon, ClipboardIcon, EditIcon, HomeIcon, ScanIcon } from './icons';
import '../styles/rail.css';

export type StepId = 'paste' | 'review' | 'edit' | 'ask';
type RailId = StepId | 'home';

const STEPS: { id: RailId; label: string; Icon: ComponentType<{ size?: number }> }[] = [
  { id: 'home', label: 'Home', Icon: HomeIcon },
  { id: 'paste', label: 'Paste', Icon: ClipboardIcon },
  { id: 'review', label: 'Review', Icon: ScanIcon },
  { id: 'edit', label: 'Edit', Icon: EditIcon },
  { id: 'ask', label: 'Ask', Icon: AskIcon },
];

interface StepRailProps {
  current: StepId;
  /** Steps that can't be reached yet are shown dimmed with aria-disabled. */
  isEnabled: (id: StepId) => boolean;
  onSelect: (id: StepId) => void;
  /** Home is a separate action: never "current", always enabled. */
  onHome: () => void;
}

/** True while the scroll intro ([data-scroll-intro]) still covers the viewport. */
function useIntroCovering(): boolean {
  const [covering, setCovering] = useState(false);

  useEffect(() => {
    let target: Element | null = null;
    let io: IntersectionObserver | null = null;

    const attach = () => {
      const next = document.querySelector('[data-scroll-intro]');
      if (next === target) return;
      io?.disconnect();
      io = null;
      target = next;
      if (!next || typeof IntersectionObserver === 'undefined') {
        setCovering(false);
        return;
      }
      // Bottom margin of -50%: intersecting means the intro still fills the top half of the screen.
      io = new IntersectionObserver(
        (entries) => {
          const last = entries[entries.length - 1];
          if (last) setCovering(last.isIntersecting);
        },
        { rootMargin: '0px 0px -50% 0px' },
      );
      io.observe(next);
    };

    attach();
    const mo = new MutationObserver(attach);
    mo.observe(document.body, { childList: true, subtree: true });
    return () => {
      mo.disconnect();
      io?.disconnect();
    };
  }, []);

  return covering;
}

export function StepRail({ current, isEnabled, onSelect, onHome }: StepRailProps) {
  const index = Math.max(
    1,
    STEPS.findIndex((s) => s.id === current),
  );
  const navRef = useRef<HTMLElement>(null);
  const [widths, setWidths] = useState<Partial<Record<RailId, number>>>({});
  // The current step. On desktop its label only shows once the rail is opened (see rail.css).
  const shown: RailId = current;
  // Direction of the last move, so the glide pill stretches toward the new step first.
  const [track, setTrack] = useState({ index, dir: 'down' as 'down' | 'up' });
  if (track.index !== index) setTrack({ index, dir: index > track.index ? 'down' : 'up' });
  const hidden = useIntroCovering();

  // Measure each pill's full width (icon + label), passed to CSS as --rail-pill-w.
  useLayoutEffect(() => {
    const measure = () => {
      const next: Partial<Record<RailId, number>> = {};
      navRef.current?.querySelectorAll<HTMLElement>('.rail-btn').forEach((btn) => {
        const pill = btn.querySelector<HTMLElement>('.rail-pill');
        // Full natural width: icon + label + padding (scrollWidth covers any overflow).
        if (pill) {
          next[btn.dataset.step as RailId] = Math.ceil(
            Math.max(pill.getBoundingClientRect().width, pill.scrollWidth, pill.offsetWidth),
          );
        }
      });
      setWidths((prev) => {
        const same = STEPS.every((s) => prev[s.id] === next[s.id]);
        return same ? prev : next;
      });
    };
    measure();
    let alive = true;
    void document.fonts?.ready.then(() => {
      if (alive) measure();
    });
    window.addEventListener('resize', measure);
    return () => {
      alive = false;
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    const nav = navRef.current;
    if (!nav) return;
    if (hidden) nav.setAttribute('inert', '');
    else nav.removeAttribute('inert');
  }, [hidden]);

  // Auto-expand (desktop only): hover (mouse) or keyboard focus opens the rail over the page.
  const [expanded, setExpanded] = useState(false);
  const timer = useRef<number | undefined>(undefined);
  const canExpand = () => window.matchMedia('(min-width: 720px)').matches;
  const schedule = (open: boolean, delay: number) => {
    window.clearTimeout(timer.current);
    if (open && !canExpand()) return;
    timer.current = window.setTimeout(() => setExpanded(open), delay);
  };
  const closeNow = () => {
    window.clearTimeout(timer.current);
    setExpanded(false);
  };

  useEffect(() => () => window.clearTimeout(timer.current), []);

  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') closeNow();
    };
    const onDown = (e: PointerEvent) => {
      if (!navRef.current?.contains(e.target as Node)) closeNow();
    };
    const onResize = () => {
      if (!canExpand()) closeNow();
    };
    document.addEventListener('keydown', onKey);
    document.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', onResize);
    return () => {
      document.removeEventListener('keydown', onKey);
      document.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', onResize);
    };
  }, [expanded]);

  const open = expanded && !hidden;

  return (
    <nav
      ref={navRef}
      className={`rail${hidden ? ' is-hidden' : ''} is-open${open ? ' is-expanded' : ''} glide-${track.dir}`}
      aria-label="Steps"
      aria-expanded={open}
      aria-hidden={hidden ? true : undefined}
      onPointerEnter={(e) => {
        if (e.pointerType === 'mouse') schedule(true, 120);
      }}
      onPointerLeave={(e) => {
        if (e.pointerType === 'mouse') schedule(false, 250);
      }}
      onFocus={(e) => {
        if (e.target.matches(':focus-visible')) schedule(true, 0);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) closeNow();
      }}
      style={
        {
          '--rail-index': index,
          '--rail-pill-w': `${widths[shown] ?? 0}px`,
        } as CSSProperties
      }
    >
      <span className="rail-ledger" aria-hidden="true" />
      <span className="rail-glide" aria-hidden="true" />
      <ol className="rail-list">
        {STEPS.map(({ id, label, Icon }, i) => {
          const active = id !== 'home' && id === current;
          const enabled = id === 'home' || isEnabled(id);
          return (
            <li key={id} className="rail-item" style={{ '--i': i } as CSSProperties}>
              <button
                type="button"
                aria-label={label}
                className={`rail-btn${active ? ' is-active' : ''}${shown === id ? ' is-open' : ''}`}
                data-step={id}
                aria-current={active ? 'step' : undefined}
                aria-disabled={enabled ? undefined : true}
                onClick={() => {
                  if (id === 'home') onHome();
                  else if (enabled && !active) onSelect(id);
                }}
              >
                <span className="rail-pill">
                  <span className="rail-icon">
                    <Icon size={18} />
                  </span>
                  <span className="rail-label">{label}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
  type ComponentType,
} from 'react';
import type { Role } from '../../shared/flow/types';
import {
  ApprovalsIcon,
  AskIcon,
  BriefcaseIcon,
  ClipboardIcon,
  EditIcon,
  HomeIcon,
  InboxIcon,
  ListIcon,
  PlusIcon,
  ScanIcon,
  SignOutIcon,
  UserIcon,
} from './icons';
import { ConfirmDialog } from './ConfirmDialog';
import '../styles/rail.css';

export type StepId = 'paste' | 'review' | 'edit' | 'ask';
export type RailItemId =
  | 'home'
  | 'paste'
  | 'review'
  | 'edit'
  | 'ask' // anonymous + freelancer
  | 'jobs' // freelancer "Client jobs"
  | 'post'
  | 'myJobs' // both roles: client's posted jobs, freelancer's taken jobs
  | 'approvals' // client
  | 'inbox' // both signed-in roles
  | 'profile'; // both signed-in roles

export interface RailItem {
  id: RailItemId;
  label: string;
  Icon: ComponentType<{ size?: number }>;
}

const HOME_ITEM: RailItem = { id: 'home', label: 'Home', Icon: HomeIcon };

const PROFILE_ITEM: RailItem = { id: 'profile', label: 'Profile', Icon: UserIcon };

/** Signed-out list (today's rail). */
export const ANON_ITEMS: RailItem[] = [
  HOME_ITEM,
  { id: 'paste', label: 'Paste', Icon: ClipboardIcon },
  { id: 'review', label: 'Review', Icon: ScanIcon },
  { id: 'edit', label: 'Edit', Icon: EditIcon },
  { id: 'ask', label: 'Ask', Icon: AskIcon },
];

export const FREELANCER_ITEMS: RailItem[] = [
  ...ANON_ITEMS,
  { id: 'jobs', label: 'Client jobs', Icon: BriefcaseIcon },
  { id: 'myJobs', label: 'My jobs', Icon: ListIcon },
  { id: 'inbox', label: 'Inbox', Icon: InboxIcon },
  PROFILE_ITEM,
];

export const CLIENT_ITEMS: RailItem[] = [
  HOME_ITEM,
  { id: 'post', label: 'Post a job', Icon: PlusIcon },
  { id: 'myJobs', label: 'My jobs', Icon: ListIcon },
  { id: 'approvals', label: 'Approvals', Icon: ApprovalsIcon },
  { id: 'inbox', label: 'Inbox', Icon: InboxIcon },
  PROFILE_ITEM,
];

const roleLabel = (role: Role) => (role === 'client' ? 'Client' : 'Freelancer');
const badgeText = (n: number) => (n > 99 ? '99+' : String(n));

interface StepRailProps {
  items: RailItem[];
  /** 'home' is never shown active. */
  current: RailItemId;
  /** Items that can't be reached yet are shown dimmed with aria-disabled. 'home' is always enabled. */
  isEnabled: (id: RailItemId) => boolean;
  /** Includes 'home' (always fires for home, even though it is never active). */
  onSelect: (id: RailItemId) => void;
  /**
   * An active item that still leads somewhere: on a brief page the Inbox item is marked, and a click
   * on it goes back to the Inbox list.
   */
  canReselect?: (id: RailItemId) => boolean;
  /** A count above 0 shows a small pill on that item (99+), announced as "N new". */
  badges?: Partial<Record<RailItemId, number>>;
  /** Signed in: bottom block with the role and Sign out (desktop), last column (phones). */
  account?: { role: Role; busy: boolean; onSignOut: () => void };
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

export function StepRail({
  items,
  current,
  isEnabled,
  onSelect,
  canReselect,
  badges,
  account,
}: StepRailProps) {
  const index = Math.max(
    1,
    items.findIndex((s) => s.id === current),
  );
  const idsKey = items.map((s) => s.id).join('|');
  const navRef = useRef<HTMLElement>(null);
  const [widths, setWidths] = useState<Partial<Record<RailItemId, number>>>({});
  // The current step. On desktop its label only shows once the rail is opened (see rail.css).
  const shown: RailItemId = current;
  // Direction of the last move, so the glide pill stretches toward the new step first.
  const [track, setTrack] = useState({ index, dir: 'down' as 'down' | 'up' });
  if (track.index !== index) setTrack({ index, dir: index > track.index ? 'down' : 'up' });
  const hidden = useIntroCovering();
  // Sign out only asks first; nothing navigates until "Yes".
  const [confirmOpen, setConfirmOpen] = useState(false);
  const signOutBtn = useRef<HTMLButtonElement>(null);
  const closeConfirm = () => {
    setConfirmOpen(false);
    window.setTimeout(() => signOutBtn.current?.focus(), 0);
  };

  // Measure each pill's full width (icon + label), passed to CSS as --rail-pill-w.
  useLayoutEffect(() => {
    const measure = () => {
      const next: Partial<Record<RailItemId, number>> = {};
      navRef.current?.querySelectorAll<HTMLElement>('.rail-list .rail-btn').forEach((btn) => {
        const pill = btn.querySelector<HTMLElement>('.rail-pill');
        // Full natural width: icon + label + padding (scrollWidth covers any overflow).
        if (pill) {
          next[btn.dataset.step as RailItemId] = Math.ceil(
            Math.max(pill.getBoundingClientRect().width, pill.scrollWidth, pill.offsetWidth),
          );
        }
      });
      setWidths((prev) => {
        const keys = new Set([...Object.keys(prev), ...Object.keys(next)]) as Set<RailItemId>;
        const same = [...keys].every((k) => prev[k] === next[k]);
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
  }, [idsKey]);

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
      className={`rail${hidden ? ' is-hidden' : ''} is-open${open ? ' is-expanded' : ''}${account ? ' has-account' : ''} glide-${track.dir}`}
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
          // Columns on the phone bar: the items plus the Sign out column.
          '--rail-count': items.length + (account ? 1 : 0),
          '--rail-pill-w': `${widths[shown] ?? 0}px`,
        } as CSSProperties
      }
    >
      <span className="rail-ledger" aria-hidden="true" />
      <span className="rail-glide" aria-hidden="true" />
      <ol className="rail-list">
        {items.map(({ id, label, Icon }, i) => {
          const active = id !== 'home' && id === current;
          const enabled = id === 'home' || isEnabled(id);
          const count = badges?.[id] ?? 0;
          return (
            <li key={id} className="rail-item" style={{ '--i': i } as CSSProperties}>
              <button
                type="button"
                aria-label={count > 0 ? `${label}, ${count} new` : label}
                className={`rail-btn${active ? ' is-active' : ''}${shown === id ? ' is-open' : ''}`}
                data-step={id}
                aria-current={active ? 'step' : undefined}
                aria-disabled={enabled ? undefined : true}
                onClick={() => {
                  if (id === 'home') onSelect('home');
                  else if (enabled && (!active || canReselect?.(id))) onSelect(id);
                }}
              >
                <span className="rail-pill">
                  <span className="rail-icon">
                    <Icon size={18} />
                  </span>
                  <span className="rail-label">{label}</span>
                </span>
                {count > 0 && (
                  // Keyed on the count so a new count replays the pop.
                  <span key={count} className="rail-badge" aria-hidden="true">
                    {badgeText(count)}
                  </span>
                )}
              </button>
            </li>
          );
        })}
      </ol>
      {account && (
        <div
          className="rail-account"
          role="group"
          aria-label="Account"
          style={{ '--i': items.length } as CSSProperties}
        >
          <span className="rail-role">{roleLabel(account.role)}</span>
          <button
            ref={signOutBtn}
            type="button"
            className="rail-btn rail-signout"
            aria-label={`Sign out (${roleLabel(account.role)})`}
            aria-disabled={account.busy || undefined}
            aria-haspopup="dialog"
            onClick={() => {
              if (!account.busy) setConfirmOpen(true);
            }}
          >
            <span className="rail-pill">
              <span className="rail-icon">
                <SignOutIcon size={18} />
              </span>
              <span className="rail-label">{account.busy ? 'Signing out…' : 'Sign out'}</span>
            </span>
          </button>
        </div>
      )}
      {account && (
        <ConfirmDialog
          open={confirmOpen}
          title="Sign out?"
          message="Do you want to sign out of BriefReady?"
          confirmLabel="Yes, I want to sign out"
          cancelLabel="No"
          onConfirm={() => {
            setConfirmOpen(false);
            account.onSignOut();
          }}
          onCancel={closeConfirm}
        />
      )}
    </nav>
  );
}

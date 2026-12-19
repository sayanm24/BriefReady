// Email/password accounts must verify their email before they can use the app.
// Google accounts are already verified; the seeded demo and test accounts are created verified.
import { useCallback, useEffect, useState, type ReactNode } from 'react';
import { sendEmailVerification, type User } from 'firebase/auth';
import { verifyLinkSettings } from '../firebase/authLinks';
import { useSession } from '../firebase/sessionContext';

function needsEmailVerification(user: User | null | undefined): boolean {
  if (!user || user.isAnonymous || user.emailVerified) return false;
  return user.providerData.some((p) => p.providerId === 'password');
}

export function VerifyEmailGate({ children }: { children: ReactNode }) {
  const session = useSession();
  const { user } = session;
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);
  const blocked = needsEmailVerification(user) && !verified;

  const check = useCallback(
    async (quiet: boolean) => {
      if (!user) return;
      if (!quiet) setBusy(true);
      try {
        await user.reload();
        if (user.emailVerified) {
          // A fresh token carries email_verified, so the API sees it too.
          await user.getIdToken(true);
          setVerified(true);
        } else if (!quiet) {
          setMsg({ text: 'Not verified yet. Open the link in the email first.', error: true });
        }
      } catch {
        if (!quiet) setMsg({ text: 'Could not check right now. Please try again.', error: true });
      } finally {
        if (!quiet) setBusy(false);
      }
    },
    [user],
  );

  // Coming back to this tab after clicking the link in the email: check without a click.
  useEffect(() => {
    if (!blocked) return;
    const onFocus = () => void check(true);
    window.addEventListener('focus', onFocus);
    return () => window.removeEventListener('focus', onFocus);
  }, [blocked, check]);

  if (!blocked || !user) return <>{children}</>;

  const resend = async () => {
    setBusy(true);
    try {
      await sendEmailVerification(user, verifyLinkSettings());
      setMsg({ text: `We sent a new link to ${user.email}.` });
    } catch (err) {
      const code = (err as { code?: string }).code ?? '';
      setMsg({
        text: code.includes('too-many-requests')
          ? 'Too many emails sent. Please wait a few minutes and try again.'
          : 'Could not send the email. Please try again.',
        error: true,
      });
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className="portal-narrow card portal-verify-gate" aria-labelledby="verify-title">
      <h1 id="verify-title" className="portal-title">
        Verify your email
      </h1>
      <p className="portal-lede">
        We sent a link to <strong>{user.email}</strong>. Open it to confirm this is your email, then
        come back here to continue. Check your spam folder too.
      </p>
      <button
        type="button"
        className="btn portal-wide-btn"
        onClick={() => void check(false)}
        disabled={busy}
      >
        I have verified, continue
      </button>
      {msg && (
        <p
          className={msg.error ? 'message-error' : 'portal-verify-ok'}
          role={msg.error ? 'alert' : 'status'}
        >
          {msg.text}
        </p>
      )}
      <p className="portal-switch">
        <button type="button" className="text-link" onClick={() => void resend()} disabled={busy}>
          Resend link
        </button>
        {' · '}
        <button
          type="button"
          className="text-link"
          onClick={() => void session.signOutNow()}
          disabled={busy}
        >
          Use a different email
        </button>
      </p>
    </section>
  );
}

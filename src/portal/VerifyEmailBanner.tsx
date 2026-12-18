// Reminds an email/password account to verify its address. It does not block the app:
// the demo and test accounts use @example.com, which cannot receive mail.
import { useState } from 'react';
import { sendEmailVerification } from 'firebase/auth';
import { verifyLinkSettings } from '../firebase/authLinks';
import { useSession } from '../firebase/sessionContext';

export function VerifyEmailBanner() {
  const { user } = useSession();
  const [verified, setVerified] = useState(false);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ text: string; error?: boolean } | null>(null);

  const usesPassword = user?.providerData.some((p) => p.providerId === 'password');
  if (!user || user.isAnonymous || !usesPassword || user.emailVerified || verified) return null;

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

  const check = async () => {
    setBusy(true);
    try {
      await user.reload();
      if (user.emailVerified) {
        await user.getIdToken(true);
        setVerified(true);
      } else setMsg({ text: 'Not verified yet. Open the link in the email first.', error: true });
    } catch {
      setMsg({ text: 'Could not check right now. Please try again.', error: true });
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="portal-verify card" role="region" aria-label="Verify your email">
      <p className="portal-verify-text">
        Please verify your email. We sent a link to <strong>{user.email}</strong>.
      </p>
      <div className="portal-verify-actions">
        <button type="button" className="btn" onClick={() => void check()} disabled={busy}>
          I have verified
        </button>
        <button type="button" className="text-link" onClick={() => void resend()} disabled={busy}>
          Resend link
        </button>
      </div>
      {msg && (
        <p
          className={msg.error ? 'message-error' : 'portal-verify-ok'}
          role={msg.error ? 'alert' : 'status'}
        >
          {msg.text}
        </p>
      )}
    </div>
  );
}

import { useId, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '../firebase/client';
import { useAction } from './actions';
import { TermsChecks, termsKey } from './TermsChecks';
import { verifyLinkSettings } from '../firebase/authLinks';

const DEMO_ACCOUNTS = [
  {
    role: 'client',
    name: 'Priya Sharma',
    email: 'client.demo@example.com',
    password: 'BriefReady@2026',
  },
  {
    role: 'freelancer',
    name: 'Arjun Mehta',
    email: 'freelancer.demo@example.com',
    password: 'BriefReady@2026',
  },
] as const;

/** Shared demo logins: nobody may reset their password. */
const PROTECTED_EMAILS: readonly string[] = DEMO_ACCOUNTS.map((a) => a.email);

function friendlyAuthError(err: unknown): string {
  const code = (err as { code?: string }).code ?? '';
  if (
    code.includes('invalid-credential') ||
    code.includes('wrong-password') ||
    code.includes('user-not-found')
  )
    return 'That email and password do not match an account.';
  if (code.includes('email-already-in-use'))
    return 'An account with this email already exists. Sign in instead.';
  if (code.includes('weak-password')) return 'Use a password of at least 6 characters.';
  if (code.includes('invalid-email')) return 'Enter a valid email address.';
  if (code.includes('too-many-requests'))
    return 'Too many attempts. Please wait a few minutes and try again.';
  if (code.includes('popup-closed')) return 'The Google window was closed before signing in.';
  return 'Sign-in failed. Please try again.';
}

export function SignIn() {
  const ids = {
    email: useId(),
    password: useId(),
    name: useId(),
    confirm: useId(),
    confirmError: useId(),
  };
  const [mode, setMode] = useState<'in' | 'up' | 'reset'>('in');
  const [resetSent, setResetSent] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState('');
  const [confirmError, setConfirmError] = useState(false);
  const [terms, setTerms] = useState({ terms: false, adult: false });
  const [termsError, setTermsError] = useState(false);
  const action = useAction();

  const signInWith = (addr: string, pass: string) =>
    action.run(async () => {
      try {
        await signInWithEmailAndPassword(auth, addr.trim(), pass);
      } catch (err) {
        throw new Error(friendlyAuthError(err));
      }
    });

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (mode === 'up' && password !== confirm) {
      setConfirmError(true);
      return;
    }
    setConfirmError(false);
    if (mode === 'up' && !(terms.terms && terms.adult)) {
      setTermsError(true);
      return;
    }
    setTermsError(false);
    if (mode === 'reset') {
      const addr = email.trim().toLowerCase();
      await action.run(async () => {
        if (PROTECTED_EMAILS.includes(addr))
          throw new Error(
            'The demo account passwords cannot be reset. Use the password shown below.',
          );
        try {
          await sendPasswordResetEmail(auth, addr, verifyLinkSettings());
        } catch (err) {
          throw new Error(friendlyAuthError(err));
        }
        setResetSent(addr);
      });
      return;
    }
    if (mode === 'in') {
      await signInWith(email, password);
      return;
    }
    await action.run(async () => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) sessionStorage.setItem(`briefready.name.${cred.user.uid}`, name.trim());
        sessionStorage.setItem(termsKey(cred.user.uid), '1');
        // The app stays behind the "Verify your email" screen until the link is opened.
        await sendEmailVerification(cred.user, verifyLinkSettings()).catch(() => undefined);
      } catch (err) {
        throw new Error(friendlyAuthError(err));
      }
    });
  };

  const google = () =>
    action.run(async () => {
      try {
        await signInWithPopup(auth, new GoogleAuthProvider());
      } catch (err) {
        throw new Error(friendlyAuthError(err));
      }
    });

  return (
    <>
      <section className="portal-narrow card portal-signin" aria-labelledby="signin-title">
        <h1 id="signin-title" className="portal-title">
          {mode === 'in' ? 'Sign in' : mode === 'up' ? 'Create an account' : 'Reset your password'}
        </h1>
        <p className="portal-lede">
          {mode === 'reset'
            ? 'Enter your account email. We will email you a link to confirm it is you and choose a new password.'
            : 'Freelancers find jobs and send briefs. Clients post jobs, answer questions and approve the final brief.'}
        </p>
        {mode === 'reset' ? (
          <ResetPanel
            emailId={ids.email}
            email={email}
            setEmail={setEmail}
            sent={resetSent}
            busy={action.busy}
            error={action.error}
            onSubmit={(e) => void submit(e)}
            onBack={() => {
              setMode('in');
              setResetSent('');
              action.setError(null);
            }}
          />
        ) : (
          <>
            <button
              type="button"
              className="btn portal-wide-btn"
              onClick={() => void google()}
              disabled={action.busy}
            >
              Continue with Google
            </button>
            <p className="portal-or" aria-hidden="true">
              or
            </p>
            <form onSubmit={(e) => void submit(e)} className="portal-form" noValidate>
              {mode === 'up' && (
                <div className="portal-field">
                  <label className="field-label" htmlFor={ids.name}>
                    Your name
                  </label>
                  <input
                    id={ids.name}
                    className="portal-input"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    autoComplete="name"
                  />
                </div>
              )}
              <div className="portal-field">
                <label className="field-label" htmlFor={ids.email}>
                  Email
                </label>
                <input
                  id={ids.email}
                  className="portal-input"
                  type="email"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  autoComplete="email"
                  required
                />
              </div>
              <div className="portal-field">
                <label className="field-label" htmlFor={ids.password}>
                  Password
                </label>
                <input
                  id={ids.password}
                  className="portal-input"
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  autoComplete={mode === 'in' ? 'current-password' : 'new-password'}
                  minLength={6}
                  required
                />
                {mode === 'in' && (
                  <button
                    type="button"
                    className="text-link portal-forgot"
                    onClick={() => {
                      setMode('reset');
                      setResetSent('');
                      action.setError(null);
                    }}
                  >
                    Forgot password?
                  </button>
                )}
              </div>
              {mode === 'up' && (
                <div className="portal-field">
                  <label className="field-label" htmlFor={ids.confirm}>
                    Confirm password
                  </label>
                  <input
                    id={ids.confirm}
                    className="portal-input"
                    type="password"
                    value={confirm}
                    onChange={(e) => {
                      setConfirm(e.target.value);
                      if (confirmError && e.target.value === password) setConfirmError(false);
                    }}
                    autoComplete="new-password"
                    minLength={6}
                    required
                    aria-invalid={confirmError || undefined}
                    aria-describedby={confirmError ? ids.confirmError : undefined}
                  />
                  {confirmError && (
                    <p id={ids.confirmError} className="message-error" role="alert">
                      Passwords do not match.
                    </p>
                  )}
                </div>
              )}
              {mode === 'up' && (
                <TermsChecks
                  value={terms}
                  showError={termsError}
                  onChange={(next) => {
                    setTerms(next);
                    if (next.terms && next.adult) setTermsError(false);
                  }}
                />
              )}
              {action.error && (
                <p className="message-error" role="alert">
                  {action.error}
                </p>
              )}
              <button type="submit" className="btn portal-wide-btn" disabled={action.busy}>
                {mode === 'in' ? 'Sign in' : 'Create account'}
              </button>
            </form>
            <p className="portal-switch portal-switch-box">
              {mode === 'in' ? 'New here? ' : 'Already have an account? '}
              <button
                type="button"
                className="portal-switch-btn"
                onClick={() => {
                  setMode(mode === 'in' ? 'up' : 'in');
                  setConfirm('');
                  setConfirmError(false);
                  setTermsError(false);
                }}
              >
                {mode === 'in' ? 'Create an account' : 'Sign in'}
              </button>
            </p>
          </>
        )}
      </section>
      <section className="portal-narrow card portal-demo-box" aria-labelledby="demo-accounts-title">
        <h2 id="demo-accounts-title" className="portal-subtitle">
          Demo accounts for judges
        </h2>
        <ul className="portal-demo-list">
          {DEMO_ACCOUNTS.map((acct) => (
            <li key={acct.role} className="portal-demo-item">
              <p className="portal-demo-role">
                {acct.role === 'client' ? 'Client' : 'Freelancer'} ({acct.name})
              </p>
              <p className="portal-demo-cred">
                Email: <span className="portal-demo-value">{acct.email}</span>
              </p>
              <p className="portal-demo-cred">
                Password: <span className="portal-demo-value">{acct.password}</span>
              </p>
              <button
                type="button"
                className="btn portal-wide-btn"
                onClick={() => {
                  setMode('in');
                  void signInWith(acct.email, acct.password);
                }}
                disabled={action.busy}
              >
                Sign in as {acct.role}
              </button>
            </li>
          ))}
        </ul>
      </section>
      <section className="portal-narrow card portal-guide" aria-labelledby="journey-title">
        <h2 id="journey-title" className="portal-subtitle">
          Try the full journey in 2 minutes
        </h2>
        <ol className="portal-guide-steps">
          <li>
            Click <strong>Sign in as client</strong> above. In <strong>Inbox</strong>, open{' '}
            <em>Online store for handloom sarees</em>. It is ready for approval: compare the two
            versions under <strong>Version history</strong>, then click{' '}
            <strong>Approve version 2</strong>.
          </li>
          <li>
            Open <em>Website for a home bakery in Pune</em> and click{' '}
            <strong>Answer the questions</strong>. On <em>Who gives the final approval</em>, try a
            vague answer such as &ldquo;someone from my family&rdquo; and read the follow-up, then
            give a clear one, or choose <strong>Not decided yet</strong>.
          </li>
          <li>
            Sign out and click <strong>Sign in as freelancer</strong>. In <strong>My jobs</strong>,
            open the saree brief and approve it. It locks, and you can download the PDF or Markdown.
          </li>
          <li>
            In <strong>Client jobs</strong>, take <em>Website for my Kolkata cafe</em>, check the
            draft brief and send it to the client. Either side can use{' '}
            <strong>Request changes</strong> on a brief at any time before it locks.
          </li>
        </ol>
        <p className="muted">
          Someone else changed the demo? Click <strong>Reset demo</strong> on My jobs (client) or
          Client jobs (freelancer).
        </p>
      </section>
    </>
  );
}

function ResetPanel(props: {
  emailId: string;
  email: string;
  setEmail: (v: string) => void;
  sent: string;
  busy: boolean;
  error: string | null;
  onSubmit: (e: FormEvent) => void;
  onBack: () => void;
}) {
  return (
    <>
      {props.sent ? (
        <p className="portal-notice portal-notice-info" role="status">
          If an account exists for <strong>{props.sent}</strong>, we have emailed it a link. Open
          the link to confirm it is your email, then choose a new password. Check your spam folder
          too.
        </p>
      ) : (
        <form onSubmit={props.onSubmit} className="portal-form" noValidate>
          <div className="portal-field">
            <label className="field-label" htmlFor={props.emailId}>
              Email
            </label>
            <input
              id={props.emailId}
              className="portal-input"
              type="email"
              value={props.email}
              onChange={(e) => props.setEmail(e.target.value)}
              autoComplete="email"
              required
            />
          </div>
          {props.error && (
            <p className="message-error" role="alert">
              {props.error}
            </p>
          )}
          <button
            type="submit"
            className="btn portal-wide-btn"
            disabled={props.busy || !props.email.trim()}
          >
            Send reset link
          </button>
        </form>
      )}
      <p className="portal-switch">
        <button type="button" className="text-link" onClick={props.onBack}>
          Back to sign in
        </button>
      </p>
    </>
  );
}

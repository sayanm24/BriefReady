import { useId, useState, type FormEvent } from 'react';
import {
  createUserWithEmailAndPassword,
  GoogleAuthProvider,
  signInWithEmailAndPassword,
  signInWithPopup,
} from 'firebase/auth';
import { auth } from '../firebase/client';
import { useSession } from '../firebase/sessionContext';
import { HOME_FOR, navigate } from './router';
import { useAction } from './actions';
import { TermsChecks, termsKey } from './TermsChecks';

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
  const [mode, setMode] = useState<'in' | 'up'>('in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [confirm, setConfirm] = useState('');
  const [confirmError, setConfirmError] = useState(false);
  const [terms, setTerms] = useState({ terms: false, adult: false });
  const [termsError, setTermsError] = useState(false);
  const action = useAction();
  const { startDemo } = useSession();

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
    if (mode === 'in') {
      await signInWith(email, password);
      return;
    }
    await action.run(async () => {
      try {
        const cred = await createUserWithEmailAndPassword(auth, email.trim(), password);
        if (name.trim()) sessionStorage.setItem(`briefready.name.${cred.user.uid}`, name.trim());
        sessionStorage.setItem(termsKey(cred.user.uid), '1');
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

  const demo = () =>
    action.run(async () => {
      await startDemo();
      navigate(HOME_FOR.freelancer);
    });

  return (
    <>
      <section className="portal-narrow card portal-signin" aria-labelledby="signin-title">
        <h1 id="signin-title" className="portal-title">
          {mode === 'in' ? 'Sign in' : 'Create an account'}
        </h1>
        <p className="portal-lede">
          Freelancers find jobs and send briefs. Clients post jobs, answer questions and approve the
          final brief.
        </p>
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
        <p className="portal-switch">
          {mode === 'in' ? 'New here? ' : 'Already have an account? '}
          <button
            type="button"
            className="text-link"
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
        <p className="portal-switch">
          Just looking?{' '}
          <button
            type="button"
            className="text-link"
            onClick={() => void demo()}
            disabled={action.busy}
          >
            Try the demo
          </button>
        </p>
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
    </>
  );
}

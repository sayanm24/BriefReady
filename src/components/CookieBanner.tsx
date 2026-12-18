import { useState } from 'react';
import '../styles/cookie.css';

const KEY = 'briefready-cookie-consent';

function alreadyChosen(): boolean {
  try {
    return localStorage.getItem(KEY) !== null;
  } catch {
    return false;
  }
}

export function CookieBanner() {
  const [shown, setShown] = useState(() => !alreadyChosen());
  if (!shown) return null;

  const choose = (value: 'all' | 'essential') => {
    try {
      localStorage.setItem(KEY, JSON.stringify({ value, date: new Date().toISOString() }));
    } catch {
      /* storage blocked: just hide for this visit */
    }
    setShown(false);
  };

  return (
    <div className="cookie-banner" role="region" aria-label="Cookie notice">
      <p className="cookie-text">
        We use essential cookies and local storage to keep you signed in and remember your choices.
        No ads or tracking.{' '}
        <a href="/terms.html#cookies" target="_blank" rel="noopener noreferrer">
          Learn more
        </a>
      </p>
      <div className="cookie-actions">
        <button type="button" className="btn btn-small" onClick={() => choose('all')}>
          Accept all
        </button>
        <button type="button" className="btn btn-small" onClick={() => choose('essential')}>
          Essential only
        </button>
      </div>
    </div>
  );
}

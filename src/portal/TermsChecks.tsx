// The two sign-up checkboxes: Terms & Conditions and the 18+ age check. Both are required.
import { useId } from 'react';

export interface TermsValue {
  terms: boolean;
  adult: boolean;
}

/** Session key that remembers an email sign-up already ticked both boxes (for RoleChoice). */
export const termsKey = (uid: string): string => `briefready.terms.${uid}`;

export function TermsChecks({
  value,
  onChange,
  showError,
}: {
  value: TermsValue;
  onChange: (next: TermsValue) => void;
  showError: boolean;
}) {
  const errorId = useId();
  const describedBy = showError ? errorId : undefined;
  return (
    <fieldset className="terms-checks">
      <legend className="visually-hidden">Terms and age</legend>
      <label className="terms-check">
        <input
          type="checkbox"
          checked={value.terms}
          onChange={(e) => onChange({ ...value, terms: e.target.checked })}
          aria-invalid={showError && !value.terms ? true : undefined}
          aria-describedby={describedBy}
        />
        <span>
          I agree to the{' '}
          <a href="/terms.html" target="_blank" rel="noopener noreferrer" className="text-link">
            Terms &amp; Conditions
          </a>
        </span>
      </label>
      <label className="terms-check">
        <input
          type="checkbox"
          checked={value.adult}
          onChange={(e) => onChange({ ...value, adult: e.target.checked })}
          aria-invalid={showError && !value.adult ? true : undefined}
          aria-describedby={describedBy}
        />
        <span>I am 18 or older</span>
      </label>
      {showError && (
        <p id={errorId} className="message-error" role="alert">
          Please agree to the Terms &amp; Conditions and confirm you are 18 or older.
        </p>
      )}
    </fieldset>
  );
}

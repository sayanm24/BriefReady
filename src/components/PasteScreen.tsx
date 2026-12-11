import { useEffect, useId, useRef, useState, type FormEvent } from 'react';
import type { AnalyzeResult } from '../../shared/types';
import { MAX_INPUT_CHARS } from '../../shared/categories';
import { validateInput } from '../../shared/validateInput';
import { analyzeText } from '../api/analyzeClient';
import { loadLastSession } from '../state/persistence';
import { ExamplePicker } from './ExamplePicker';
import { HowItWorks } from './HowItWorks';
import { AlertIcon, ArrowRightIcon } from './icons';

interface PasteScreenProps {
  initialText?: string;
  onReady: (original: string, result: AnalyzeResult) => void;
}

const fmt = (n: number) => n.toLocaleString('en-US');

export function PasteScreen({ initialText = '', onReady }: PasteScreenProps) {
  const [text, setText] = useState(initialText);
  const [touched, setTouched] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSession] = useState(() => {
    try {
      return loadLastSession();
    } catch {
      return null;
    }
  });
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const errorRef = useRef<HTMLDivElement>(null);
  const mounted = useRef(true);

  const ids = {
    input: useId(),
    count: useId(),
    hint: useId(),
    privacy: useId(),
  };

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);

  const validation = validateInput(text);
  const showFieldError = touched && !validation.ok;
  const over = text.length > MAX_INPUT_CHARS;

  async function handleSubmit(e: FormEvent) {
    e.preventDefault();
    if (loading) return;
    setTouched(true);
    setError(null);
    const v = validateInput(text);
    if (!v.ok) {
      textareaRef.current?.focus();
      return;
    }
    setLoading(true);
    try {
      const result = await analyzeText(v.text);
      if (!mounted.current) return;
      onReady(v.text, result);
    } catch (err) {
      if (!mounted.current) return;
      setError(
        err instanceof Error && err.message
          ? err.message
          : 'Something went wrong while reviewing. Please try again.',
      );
      setLoading(false);
      requestAnimationFrame(() => errorRef.current?.focus());
    }
  }

  const describedBy = [ids.count, ids.hint, ids.privacy].join(' ');

  return (
    <main id="main" className="container paste-main">
      <h1>Turn a client message into a clear brief</h1>
      <p className="paste-intro">
        Paste what the client sent you. We&rsquo;ll show what is confirmed, what is unclear and what
        is missing, then give you a draft brief and the questions to ask.
      </p>

      <form onSubmit={handleSubmit} noValidate>
        <label className="field-label" htmlFor={ids.input}>
          Client&rsquo;s message
        </label>
        <textarea
          id={ids.input}
          ref={textareaRef}
          className="textarea client-words"
          value={text}
          maxLength={MAX_INPUT_CHARS}
          onChange={(e) => setText(e.target.value)}
          onBlur={() => text.length > 0 && setTouched(true)}
          aria-describedby={describedBy}
          aria-invalid={showFieldError || undefined}
          disabled={loading}
          placeholder="e.g. Namaste! We'd like a new website for our sweet shop in Pune before Diwali…"
          spellCheck
        />
        <div className="paste-meta">
          <span
            id={ids.hint}
            className={showFieldError ? 'field-hint is-error' : 'field-hint'}
            aria-live="polite"
          >
            {showFieldError ? validation.error : 'Emails, chat messages or call notes all work.'}
          </span>
          <span id={ids.count} className={over ? 'char-count is-over' : 'char-count'}>
            {fmt(text.length)} / {fmt(MAX_INPUT_CHARS)}
            <span className="visually-hidden"> characters</span>
          </span>
        </div>
        <p id={ids.privacy} className="privacy-note">
          Your text is sent to an AI service to be reviewed. Remove private details first.
        </p>

        <div className="paste-actions">
          <button
            type="submit"
            className="btn btn-primary"
            disabled={loading}
            aria-describedby={ids.privacy}
          >
            {loading ? 'Reviewing…' : 'Review request'}
          </button>
          <span role="status" className="loading-note">
            {loading && (
              <>
                <span className="spinner" aria-hidden="true" />
                Reviewing&hellip; this can take up to 30 seconds
              </>
            )}
          </span>
        </div>

        {error && (
          <div ref={errorRef} className="message-error paste-error" role="alert" tabIndex={-1}>
            <AlertIcon />
            <span>{error}</span>
          </div>
        )}
      </form>

      {lastSession && !loading && (
        <p className="resume-row">
          <button
            type="button"
            className="text-link"
            onClick={() => onReady(lastSession.original, lastSession.result)}
          >
            Resume last brief <ArrowRightIcon />
          </button>
        </p>
      )}

      <ExamplePicker onPick={onReady} disabled={loading} />
      <HowItWorks />
    </main>
  );
}

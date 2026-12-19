// "Reset demo" for the two shared demo accounts: many judges use them, so anyone can put the demo
// back to a known start (an open job, a brief waiting for answers, one ready for approval).
import { useRef, useState } from 'react';
import { isDemoAccountEmail } from '../../shared/flow/demoAccounts';
import { ConfirmDialog } from '../components/ConfirmDialog';
import { callApi } from '../firebase/api';
import { useSession } from '../firebase/sessionContext';
import { useAction } from './actions';

export function DemoReset() {
  const { user } = useSession();
  const [open, setOpen] = useState(false);
  const [done, setDone] = useState<string | null>(null);
  const [step, setStep] = useState<string | null>(null);
  const action = useAction();
  const button = useRef<HTMLButtonElement>(null);
  if (!isDemoAccountEmail(user?.email)) return null;

  const reset = () => {
    setOpen(false);
    setDone(null);
    void action.run(async () => {
      const started = performance.now();
      try {
        setStep('Step 1 of 2: clearing the old demo data…');
        await callApi('demo/reset-accounts', { phase: 'clear' });
        setStep('Step 2 of 2: creating 3 clean jobs and briefs…');
        await callApi('demo/reset-accounts', { phase: 'seed' });
      } finally {
        setStep(null);
      }
      setDone(
        `Demo reset in ${((performance.now() - started) / 1000).toFixed(1)} s. The 3 jobs are ready.`,
      );
    });
  };

  return (
    <div className="demo-reset" role="region" aria-label="Demo account">
      <p>
        <strong>Shared demo account.</strong> Other judges may have changed it. Reset demo puts back
        3 clean jobs: one open, one waiting for answers, one ready for approval.
      </p>
      <button
        ref={button}
        type="button"
        className="btn btn-small"
        aria-haspopup="dialog"
        onClick={() => setOpen(true)}
        disabled={action.busy}
      >
        {action.busy ? 'Resetting…' : 'Reset demo'}
      </button>
      {step && (
        <p className="demo-reset-step" role="status">
          {step}
        </p>
      )}
      {done && !action.busy && (
        <p className="message-ok" role="status">
          {done}
        </p>
      )}
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
      <ConfirmDialog
        open={open}
        title="Reset the demo?"
        message="This deletes every job and brief of both demo accounts and seeds 3 clean jobs."
        confirmLabel="Yes, reset the demo"
        cancelLabel="No"
        onConfirm={reset}
        onCancel={() => {
          setOpen(false);
          window.setTimeout(() => button.current?.focus(), 0);
        }}
      />
    </div>
  );
}

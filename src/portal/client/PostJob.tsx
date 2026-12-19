import { useId, useState, type FormEvent } from 'react';
import { MAX_INPUT_CHARS } from '../../../shared/categories';
import { callApi } from '../../firebase/api';
import { useSession } from '../../firebase/sessionContext';
import { navigate } from '../router';
import { useAction } from '../actions';
import { PageHead } from '../ui';
import { savePendingJob } from './pendingJob';

export function PostJob() {
  const ids = {
    title: useId(),
    message: useId(),
    hint: useId(),
    titleErr: useId(),
    messageErr: useId(),
  };
  const { actingAs } = useSession();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [errors, setErrors] = useState<{ title?: string; message?: string }>({});
  const post = useAction();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    const found: { title?: string; message?: string } = {};
    if (title.trim().length < 5) found.title = 'Enter a job title of at least 5 characters.';
    if (message.trim().length < 20)
      found.message = 'Describe what you need in at least 20 characters.';
    setErrors(found);
    if (found.title || found.message) {
      document.getElementById(found.title ? ids.title : ids.message)?.focus();
      return;
    }
    void post.run(async () => {
      const res = await callApi<{ jobId: string }>('jobs/create', { title, message, ...actingAs });
      if (res?.jobId) savePendingJob({ id: res.jobId, title, message, at: Date.now() });
      navigate('/my-jobs');
    });
  };

  return (
    <section>
      <PageHead
        title="Post a job"
        lede="Describe what you need in your own words. A freelancer will turn it into a brief and ask you about anything unclear."
      />
      <form className="card portal-form" onSubmit={submit} noValidate>
        <div className="portal-field">
          <label className="field-label" htmlFor={ids.title}>
            Job title
          </label>
          <input
            id={ids.title}
            className="portal-input"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title && e.target.value.trim().length >= 5)
                setErrors({ ...errors, title: undefined });
            }}
            maxLength={120}
            placeholder="For example: Website for my bakery"
            aria-invalid={errors.title ? true : undefined}
            aria-describedby={errors.title ? ids.titleErr : undefined}
            required
          />
          {errors.title && (
            <p id={ids.titleErr} className="message-error">
              {errors.title}
            </p>
          )}
        </div>
        <div className="portal-field">
          <label className="field-label" htmlFor={ids.message}>
            What do you need?
          </label>
          <textarea
            id={ids.message}
            className="textarea portal-textarea"
            value={message}
            onChange={(e) => {
              setMessage(e.target.value);
              if (errors.message && e.target.value.trim().length >= 20)
                setErrors({ ...errors, message: undefined });
            }}
            maxLength={MAX_INPUT_CHARS}
            aria-invalid={errors.message ? true : undefined}
            aria-describedby={errors.message ? `${ids.hint} ${ids.messageErr}` : ids.hint}
            rows={8}
            required
          />
          <p id={ids.hint} className="field-hint">
            Mention what to build, your budget and when you need it, if you know.
          </p>
          {errors.message && (
            <p id={ids.messageErr} className="message-error">
              {errors.message}
            </p>
          )}
        </div>
        {post.error && (
          <p className="message-error" role="alert">
            {post.error}
          </p>
        )}
        <button type="submit" className="btn" disabled={post.busy}>
          {post.busy ? 'Posting…' : 'Post job'}
        </button>
      </form>
    </section>
  );
}

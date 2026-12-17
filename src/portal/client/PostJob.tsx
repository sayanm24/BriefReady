import { useId, useState, type FormEvent } from 'react';
import { MAX_INPUT_CHARS } from '../../../shared/categories';
import { callApi } from '../../firebase/api';
import { useSession } from '../../firebase/sessionContext';
import { navigate } from '../router';
import { useAction } from '../actions';
import { PageHead } from '../ui';

export function PostJob() {
  const ids = { title: useId(), message: useId(), hint: useId() };
  const { actingAs } = useSession();
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const post = useAction();

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void post.run(async () => {
      await callApi('jobs/create', { title, message, ...actingAs });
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
            onChange={(e) => setTitle(e.target.value)}
            maxLength={120}
            placeholder="For example: Website for my bakery"
            required
          />
        </div>
        <div className="portal-field">
          <label className="field-label" htmlFor={ids.message}>
            What do you need?
          </label>
          <textarea
            id={ids.message}
            className="textarea portal-textarea"
            value={message}
            onChange={(e) => setMessage(e.target.value)}
            maxLength={MAX_INPUT_CHARS}
            aria-describedby={ids.hint}
            rows={8}
            required
          />
          <p id={ids.hint} className="field-hint">
            Mention what to build, your budget and when you need it, if you know.
          </p>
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

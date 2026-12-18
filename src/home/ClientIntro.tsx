// Signed-in client home hero: how hiring works here, with "Post a job" as the main action.
// Sits right after the client scroll intro (ScrollIntro variant="client"), which hands over here.
import type { CSSProperties } from 'react';
import { ArrowRightIcon } from '../components/icons';

const STEPS = [
  { title: 'Post a job', text: 'Describe the work in your own words.' },
  { title: 'Freelancers send briefs', text: 'Each one turns your post into a clear brief.' },
  { title: 'Answer and compare', text: 'Reply to their questions and see who understood you.' },
  { title: 'Accept one', text: 'Pick the freelancer you want; the others are closed.' },
] as const;

export function ClientIntro({ onPost, id }: { onPost: () => void; id?: string }) {
  return (
    <section id={id} className="client-intro" aria-labelledby="client-intro-title">
      <p className="client-intro-kicker">Client workspace</p>
      <h2 id="client-intro-title" className="client-intro-title">
        Hire with a brief you both agree on
      </h2>
      <ol className="client-intro-steps">
        {STEPS.map((s, i) => (
          <li key={s.title} className="client-intro-step" style={{ '--i': i } as CSSProperties}>
            <span className="client-intro-n" aria-hidden="true">
              {i + 1}
            </span>
            <span>
              <strong>{s.title}</strong>
              <span className="client-intro-text">{s.text}</span>
            </span>
          </li>
        ))}
      </ol>
      <div className="client-intro-actions">
        <button type="button" className="btn btn-primary" onClick={onPost}>
          Post a job <ArrowRightIcon />
        </button>
        <a className="btn btn-small client-intro-secondary" href="#/my-jobs">
          See my jobs
        </a>
      </div>
    </section>
  );
}

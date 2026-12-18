import type { Role } from '../../shared/flow/types';
import { callApi } from '../firebase/api';
import { useSession } from '../firebase/sessionContext';
import { setHomeRole } from '../home/homeSession';
import { goHome } from './router';
import { useAction } from './actions';

/** Asked once after a real sign-up; the API saves the role and it cannot be changed later. */
export function RoleChoice() {
  const { user } = useSession();
  const action = useAction();

  const choose = (role: Role) =>
    action.run(async () => {
      const name = user ? sessionStorage.getItem(`briefready.name.${user.uid}`) : null;
      await callApi('users/role', name ? { role, name } : { role });
      setHomeRole(role);
      goHome();
    });

  return (
    <section className="portal-narrow card" aria-labelledby="role-title">
      <h1 id="role-title" className="portal-title">
        How will you use BriefReady?
      </h1>
      <p className="portal-lede">You choose this once for this account.</p>
      <div className="role-options">
        <button
          type="button"
          className="role-option"
          onClick={() => void choose('freelancer')}
          disabled={action.busy}
        >
          <span className="role-option-title">I&rsquo;m a freelancer</span>
          <span className="role-option-text">
            Find jobs, review requests and send briefs with questions.
          </span>
        </button>
        <button
          type="button"
          className="role-option"
          onClick={() => void choose('client')}
          disabled={action.busy}
        >
          <span className="role-option-title">I&rsquo;m a client</span>
          <span className="role-option-text">
            Post a job, answer the freelancer&rsquo;s questions and approve the brief.
          </span>
        </button>
      </div>
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
    </section>
  );
}

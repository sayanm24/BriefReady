// Home page entry to the job board. Plain links, so the home page does not load Firebase;
// pasting a request needs neither.
import '../styles/homeAccess.css';

export function HomeAccess() {
  return (
    <div className="home-access" role="group" aria-label="Work with a client">
      <p className="home-access-text">
        Want the full flow? A client posts a job, you send the brief, they answer your questions and
        you both approve.
      </p>
      <div className="home-access-actions">
        <a className="btn btn-small" href="#/demo">
          Try the demo
        </a>
        <a className="btn btn-small" href="#/signin">
          Sign in
        </a>
      </div>
    </div>
  );
}

import { AlertIcon, CheckIcon, DashIcon } from './icons';

export function HowItWorks() {
  return (
    <section className="section" aria-labelledby="how-heading">
      <h2 id="how-heading">How it works</h2>
      <p className="section-lede">
        We ask an AI to pull out what the client actually asked for. Then we check every quote
        against the client&rsquo;s message. If a point can&rsquo;t be traced back to their words, we
        don&rsquo;t show it as confirmed.
      </p>

      <div className="card how-demo">
        <p className="how-demo-label">Small example</p>
        <p className="client-words">
          &ldquo;We need a{' '}
          <mark className="quote-highlight">simple website for our mithai shop</mark> with{' '}
          <mark className="quote-highlight">our opening hours</mark>. It should look{' '}
          <mark className="quote-highlight">modern</mark> and be ready before Diwali.&rdquo;
        </p>

        <ul className="how-points">
          <li className="how-point">
            <span className="tag tag-confirmed">
              <CheckIcon size={14} /> Confirmed
            </span>
            <span className="how-point-text">
              A website for the mithai shop that shows opening hours.
            </span>
          </li>
          <li className="how-point">
            <span className="tag tag-unclear">
              <AlertIcon size={14} /> Unclear
            </span>
            <span className="how-point-text">
              &ldquo;Modern&rdquo; can mean many things. Ask for two sites they like.
            </span>
          </li>
          <li className="how-point">
            <span className="tag tag-missing">
              <DashIcon size={14} /> Missing
            </span>
            <span className="how-point-text">
              No exact launch date. &ldquo;Before Diwali&rdquo; needs a day.
            </span>
          </li>
        </ul>

        <p className="how-blocked">
          <strong>1 claim blocked.</strong> The AI said &ldquo;budget ₹25,000&rdquo;, but the client
          never wrote a number, so we removed it.
        </p>
      </div>

      <ol className="how-steps">
        <li>Paste the client&rsquo;s message.</li>
        <li>
          Review what is confirmed, unclear or missing. Each point links to the words it came from.
        </li>
        <li>Edit the draft brief and checklist.</li>
        <li>Copy the questions to send back to the client.</li>
      </ol>
    </section>
  );
}

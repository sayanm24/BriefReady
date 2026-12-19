import type { FinalBrief, FinalEntry } from '../../../shared/flow/types';
import { StatusTag } from '../../components/StatusTag';

export function EntryTag({ source }: { source: FinalEntry['source'] }) {
  if (source === 'request') return <StatusTag status="confirmed" />;
  if (source === 'answer') return <span className="tag tag-answer">Client&rsquo;s answer</span>;
  return <span className="tag tag-tbc">To be confirmed</span>;
}

/** The brief as code builds it: Confirmed points, clear client answers, and To be confirmed. */
export function FinalBriefView({
  brief,
  headingLevel = 2,
}: {
  brief: FinalBrief;
  headingLevel?: 2 | 3 | 4;
}) {
  const H = `h${headingLevel}` as 'h2' | 'h3' | 'h4';
  if (brief.sections.length === 0) return <p className="portal-empty">No points yet.</p>;
  return (
    <div className="final-brief">
      {brief.sections.map((section) => (
        <section key={section.id} className="final-section">
          <H className="final-section-title">{section.label}</H>
          <ul className="final-entries">
            {section.entries.map((entry) => (
              <li key={entry.key} className={`final-entry final-entry-${entry.source}`}>
                <EntryTag source={entry.source} />
                <div className="final-entry-body">
                  {entry.source === 'tbc' ? (
                    <p className="final-entry-text">
                      {entry.topic ? <span className="ws-tbc-topic">{entry.topic}: </span> : null}
                      To be confirmed
                    </p>
                  ) : (
                    <p className="final-entry-text">{entry.text}</p>
                  )}
                  {entry.source === 'answer' &&
                    entry.quote &&
                    !entry.text.includes(entry.quote) && (
                      <p className="final-entry-quote">
                        Client&rsquo;s answer: <q className="client-words">{entry.quote}</q>
                      </p>
                    )}
                  {entry.source === 'answer' && (entry.question ?? entry.topic) && (
                    <p className="final-entry-topic">Answer to: {entry.question ?? entry.topic}</p>
                  )}
                  {entry.source === 'answer' && entry.requestQuote && (
                    <p className="final-entry-quote">
                      Client wrote: <q className="client-words">{entry.requestQuote}</q>
                    </p>
                  )}
                  {entry.source === 'request' && entry.quote && entry.quote !== entry.text && (
                    <p className="final-entry-quote">
                      Client wrote: <q className="client-words">{entry.quote}</q>
                    </p>
                  )}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}

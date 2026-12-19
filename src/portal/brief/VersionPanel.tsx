import { useId, useState } from 'react';
import {
  compareVersions,
  settledChange,
  hasDifferences,
  type DiffEntry,
} from '../../../shared/flow/compareVersions';
import type { VersionDoc, VersionReason } from '../../../shared/flow/types';
import { EntryTag } from './FinalBriefView';
import { formatDateTime } from '../actions';

const REASON: Record<VersionReason, string> = {
  sent: 'Sent to the client',
  answers: 'Client answers',
  changes_requested: 'Changes requested',
  approved: 'Approved by both',
};

const who = (v: VersionDoc) => (v.createdBy === 'client' ? 'client' : 'freelancer');

function DiffLine({ d }: { d: DiffEntry }) {
  return (
    <>
      <EntryTag source={d.entry.source} /> <span className="diff-section">{d.section}:</span>{' '}
      {d.entry.source === 'tbc' ? `${d.entry.topic ?? 'Point'}: To be confirmed` : d.entry.text}
    </>
  );
}

function Compare({ versions }: { versions: VersionDoc[] }) {
  const ids = { a: useId(), b: useId() };
  const [a, setA] = useState(versions.at(-2)?.n ?? 1);
  const [b, setB] = useState(versions.at(-1)?.n ?? 1);
  const older = versions.find((v) => v.n === a);
  const newer = versions.find((v) => v.n === b);
  const diff = older && newer ? compareVersions(older.final, newer.final) : null;

  return (
    <div className="compare">
      <div className="portal-filters">
        {[
          { id: ids.a, label: 'Compare version', value: a, set: setA },
          { id: ids.b, label: 'with version', value: b, set: setB },
        ].map((f) => (
          <div className="portal-field" key={f.id}>
            <label className="field-label" htmlFor={f.id}>
              {f.label}
            </label>
            <select
              id={f.id}
              className="portal-input"
              value={f.value}
              onChange={(e) => f.set(Number(e.target.value))}
            >
              {versions.map((v) => (
                <option key={v.n} value={v.n}>
                  Version {v.n}: {REASON[v.reason]}
                  {v.approvedAt ? ' (final)' : ''}
                </option>
              ))}
            </select>
          </div>
        ))}
      </div>
      {diff && (
        <div className="compare-result" aria-live="polite">
          {!hasDifferences(diff) ? (
            <p className="portal-empty">No differences between these versions.</p>
          ) : (
            <>
              {diff.titleChanged && (
                <p>
                  Title changed from &ldquo;{diff.titleChanged.before}&rdquo; to &ldquo;
                  {diff.titleChanged.after}&rdquo;.
                </p>
              )}
              {diff.added.length > 0 && (
                <div className="diff-group diff-added">
                  <h4>Added ({diff.added.length})</h4>
                  <ul>
                    {diff.added.map((d) => (
                      <li key={d.entry.key}>
                        <span className="diff-mark" aria-hidden="true">
                          +
                        </span>{' '}
                        <DiffLine d={d} />
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {diff.removed.length > 0 && (
                <div className="diff-group diff-removed">
                  <h4>Removed ({diff.removed.length})</h4>
                  <ul>
                    {diff.removed.map((d) => (
                      <li key={d.entry.key}>
                        <span className="diff-mark" aria-hidden="true">
                          −
                        </span>{' '}
                        <del>
                          <DiffLine d={d} />
                        </del>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
              {diff.changed.length > 0 && (
                <div className="diff-group diff-changed">
                  <h4>Changed ({diff.changed.length})</h4>
                  <ul>
                    {diff.changed.map((c) => {
                      const settled = settledChange(c);
                      return settled ? (
                        <li key={c.after.entry.key}>
                          <span className="diff-section">{c.after.section}:</span> Changed:{' '}
                          <q className="client-words">{settled.from}</q>{' '}
                          <span className="diff-arrow" aria-hidden="true">
                            →
                          </span>
                          <span className="visually-hidden"> to </span>{' '}
                          <q className="client-words">{settled.to}</q>
                          <span className="diff-after diff-settled">
                            <DiffLine d={c.after} />
                          </span>
                        </li>
                      ) : (
                        <li key={c.after.entry.key}>
                          <span className="diff-before">
                            <span className="visually-hidden">Before: </span>
                            <DiffLine d={c.before} />
                          </span>
                          <span className="diff-arrow" aria-hidden="true">
                            →
                          </span>
                          <span className="diff-after">
                            <span className="visually-hidden">After: </span>
                            <DiffLine d={c.after} />
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                </div>
              )}
              <p className="muted">{diff.unchanged} unchanged.</p>
            </>
          )}
        </div>
      )}
    </div>
  );
}

export function VersionPanel({ versions }: { versions: VersionDoc[] }) {
  if (versions.length === 0) return null;
  return (
    <section className="card portal-panel" aria-labelledby="versions-title">
      <h2 id="versions-title" className="portal-subtitle">
        Version history
      </h2>
      <ol className="version-list">
        {versions.map((v) => (
          <li key={v.n}>
            <strong>Version {v.n}</strong> · {REASON[v.reason]} by the {who(v)} ·{' '}
            {formatDateTime(v.createdAt)}
            {v.note && <span className="version-note"> · &ldquo;{v.note}&rdquo;</span>}
            {v.approvedAt ? (
              <span className="version-final">
                {' '}
                · <strong>Final (version {v.n})</strong>, approved by both on{' '}
                {formatDateTime(v.approvedAt)}
              </span>
            ) : null}
          </li>
        ))}
      </ol>
      {versions.length > 1 ? (
        <Compare versions={versions} />
      ) : (
        <p className="muted">Compare becomes available once there is a second version.</p>
      )}
    </section>
  );
}

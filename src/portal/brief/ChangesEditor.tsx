// While changes are requested, the freelancer edits points or adds questions, then sends it back.
import { useId, useState, type FormEvent } from 'react';
import type { BriefDoc } from '../../../shared/flow/types';
import { StatusTag } from '../../components/StatusTag';
import { callApi } from '../../firebase/api';
import { useAction } from '../actions';

function PointRow({ briefId, point }: { briefId: string; point: BriefDoc['points'][number] }) {
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState(point.text);
  const action = useAction();
  const inputId = useId();

  const save = (e: FormEvent) => {
    e.preventDefault();
    void action.run(async () => {
      await callApi('briefs/edit-point', { briefId, pointId: point.id, text });
      setEditing(false);
    });
  };

  return (
    <li className="change-point">
      <StatusTag status={point.status} />
      {editing ? (
        <form onSubmit={save} className="change-point-form">
          <label className="visually-hidden" htmlFor={inputId}>
            Edit point
          </label>
          <input
            id={inputId}
            className="portal-input"
            value={text}
            onChange={(e) => setText(e.target.value)}
          />
          <button type="submit" className="btn btn-small" disabled={action.busy}>
            Save
          </button>
          <button type="button" className="btn btn-small" onClick={() => setEditing(false)}>
            Cancel
          </button>
        </form>
      ) : (
        <>
          <span className="change-point-text">{point.text}</span>
          <span className="change-point-actions">
            <button type="button" className="btn btn-small" onClick={() => setEditing(true)}>
              Edit<span className="visually-hidden">: {point.text}</span>
            </button>
            <button
              type="button"
              className="btn btn-small"
              disabled={action.busy}
              onClick={() =>
                void action.run(() =>
                  callApi('briefs/remove-point', { briefId, pointId: point.id }),
                )
              }
            >
              Remove<span className="visually-hidden">: {point.text}</span>
            </button>
          </span>
        </>
      )}
      {action.error && (
        <p className="message-error" role="alert">
          {action.error}
        </p>
      )}
    </li>
  );
}

export function ChangesEditor({ briefId, brief }: { briefId: string; brief: BriefDoc }) {
  const [question, setQuestion] = useState('');
  const add = useAction();
  const finish = useAction();
  const qId = useId();
  const requestPoints = brief.points.filter((p) => p.source === 'request');

  const addQuestion = (e: FormEvent) => {
    e.preventDefault();
    void add.run(async () => {
      await callApi('briefs/add-question', { briefId, text: question });
      setQuestion('');
    });
  };

  return (
    <section className="card portal-panel" aria-labelledby="changes-title">
      <h2 id="changes-title" className="portal-subtitle">
        Update the brief
      </h2>
      <p className="muted">
        Edit or remove points, or ask the client a new question. Then send it back for approval.
      </p>
      <ul className="change-points">
        {requestPoints.map((p) => (
          <PointRow key={p.id} briefId={briefId} point={p} />
        ))}
      </ul>
      <form onSubmit={addQuestion} className="portal-form">
        <div className="portal-field">
          <label className="field-label" htmlFor={qId}>
            New question for the client
          </label>
          <input
            id={qId}
            className="portal-input"
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
          />
        </div>
        {add.error && (
          <p className="message-error" role="alert">
            {add.error}
          </p>
        )}
        <button type="submit" className="btn btn-small" disabled={add.busy || !question.trim()}>
          Add question
        </button>
      </form>
      <div className="portal-actions">
        <button
          type="button"
          className="btn"
          disabled={finish.busy}
          onClick={() => void finish.run(() => callApi('briefs/finish-changes', { briefId }))}
        >
          Done: send back to the client
        </button>
      </div>
      {finish.error && (
        <p className="message-error" role="alert">
          {finish.error}
        </p>
      )}
    </section>
  );
}

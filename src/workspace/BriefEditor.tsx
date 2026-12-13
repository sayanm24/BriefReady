import type { Brief } from '../../shared/briefModel';
import type { WorkspaceAction } from '../state/workspaceReducer';
import { newId } from '../state/useWorkspace';
import { BriefEntryRow } from './BriefEntryRow';
import { AddForm, EditableText, EditedTag } from './EditableText';

interface BriefEditorProps {
  brief: Brief;
  /** Ids of questions that still exist; a "To be confirmed" tag only links when its question does. */
  questionIds: ReadonlySet<string>;
  dispatch: (action: WorkspaceAction) => void;
  onGoToQuestion: (questionId: string) => void;
}

export function BriefEditor({ brief, questionIds, dispatch, onGoToQuestion }: BriefEditorProps) {
  return (
    <div className="ws-brief">
      <div className="ws-brief-title">
        <span className="ws-field-label">Title</span>
        <EditableText
          className="ws-brief-title-text"
          value={brief.title.text}
          label="Title"
          onSave={(text) => dispatch({ type: 'editTitle', text })}
        >
          {brief.title.source === 'edited' && <EditedTag />}
        </EditableText>
      </div>
      <div className="ws-brief-summary">
        <span className="ws-field-label">Summary</span>
        <EditableText
          value={brief.summary.text}
          label="Summary"
          multiline
          onSave={(text) => dispatch({ type: 'editSummary', text })}
        >
          {brief.summary.source === 'edited' && <EditedTag />}
        </EditableText>
      </div>
      {brief.sections.map((section) => (
        <section
          key={section.id}
          className="ws-brief-section"
          aria-labelledby={`ws-sec-${section.id}`}
        >
          <h3 id={`ws-sec-${section.id}`} className="ws-section-title">
            {section.label}
          </h3>
          {section.entries.length === 0 ? (
            <p className="ws-empty">Nothing here yet.</p>
          ) : (
            <ul className="ws-rows">
              {section.entries.map((entry, i) => (
                <BriefEntryRow
                  key={entry.id}
                  entry={entry}
                  index={i}
                  count={section.entries.length}
                  onEdit={(text) =>
                    dispatch({ type: 'editEntry', section: section.id, id: entry.id, text })
                  }
                  onMove={(dir) =>
                    dispatch({ type: 'moveEntry', section: section.id, id: entry.id, dir })
                  }
                  onDelete={() =>
                    dispatch({ type: 'deleteEntry', section: section.id, id: entry.id })
                  }
                  hasQuestion={entry.tbc !== undefined && questionIds.has(entry.tbc)}
                  onGoToQuestion={onGoToQuestion}
                />
              ))}
            </ul>
          )}
          <AddForm
            label={`Add to ${section.label}`}
            placeholder={`Add to ${section.label.toLowerCase()}`}
            onAdd={(text) => dispatch({ type: 'addEntry', section: section.id, id: newId(), text })}
          />
        </section>
      ))}
    </div>
  );
}

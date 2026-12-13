import { isTbcEntry, type BriefEntry } from '../../shared/briefModel';
import { EditableText, EditedTag, RowControls } from './EditableText';

interface BriefEntryRowProps {
  entry: BriefEntry;
  index: number;
  count: number;
  onEdit: (text: string) => void;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
  onGoToQuestion: (questionId: string) => void;
  hasQuestion: boolean;
}

export function BriefEntryRow({
  entry,
  index,
  count,
  onEdit,
  onMove,
  onDelete,
  onGoToQuestion,
  hasQuestion,
}: BriefEntryRowProps) {
  // A "To be confirmed" row is named by its open point, so buttons read "Delete: Budget not stated".
  const name = isTbcEntry(entry) && entry.topic ? entry.topic : entry.text;
  const short = name.length > 40 ? `${name.slice(0, 40)}…` : name;
  return (
    <li className="ws-row">
      {isTbcEntry(entry) ? (
        <div className="ws-editable">
          {entry.topic && <span className="ws-tbc-topic">{entry.topic}</span>}
          {hasQuestion ? (
            <button
              type="button"
              className="tag tag-tbc ws-tbc-link"
              onClick={() => onGoToQuestion(entry.tbc ?? '')}
              aria-label="To be confirmed: go to the question that resolves this"
            >
              To be confirmed
            </button>
          ) : (
            <span className="tag tag-tbc" title="Its question was deleted; edit this to settle it">
              To be confirmed (no question)
            </span>
          )}
          <EditableText
            value={entry.text}
            label={`to-be-confirmed entry: ${short}`}
            onSave={onEdit}
            multiline
            hideText
          />
        </div>
      ) : (
        <EditableText value={entry.text} label={`entry: ${short}`} onSave={onEdit} multiline>
          {entry.source === 'edited' && <EditedTag />}
        </EditableText>
      )}
      <RowControls label={short} index={index} count={count} onMove={onMove} onDelete={onDelete} />
    </li>
  );
}

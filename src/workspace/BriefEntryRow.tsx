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
  const short = entry.text.length > 40 ? `${entry.text.slice(0, 40)}…` : entry.text;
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
            <span className="tag tag-tbc">To be confirmed</span>
          )}
          <EditableText
            value={entry.text}
            label="this to-be-confirmed entry"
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

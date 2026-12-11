import {
  useEffect,
  useId,
  useRef,
  useState,
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import type { Priority } from '../../shared/categories';
import { ArrowDownIcon, ArrowUpIcon, EditIcon, PlusIcon, TrashIcon } from '../components/icons';

interface EditableTextProps {
  value: string;
  label: string;
  onSave: (text: string) => void;
  multiline?: boolean;
  className?: string;
  /** Hide the text when not editing (e.g. a "To be confirmed" placeholder shown as a tag). */
  hideText?: boolean;
  /** Rendered next to the text when not editing (tags etc.). */
  children?: ReactNode;
}

/** Shows text with an edit button; switches to an input with Save / Cancel. */
export function EditableText({
  value,
  label,
  onSave,
  multiline,
  className,
  hideText,
  children,
}: EditableTextProps) {
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState(value);
  const fieldRef = useRef<HTMLTextAreaElement & HTMLInputElement>(null);
  const editBtnRef = useRef<HTMLButtonElement>(null);
  const returnFocus = useRef(false);
  const id = useId();

  useEffect(() => {
    if (editing) fieldRef.current?.focus();
    else if (returnFocus.current) {
      returnFocus.current = false;
      editBtnRef.current?.focus();
    }
  }, [editing]);

  const close = () => {
    returnFocus.current = true;
    setEditing(false);
  };

  const save = (e?: FormEvent) => {
    e?.preventDefault();
    const text = draft.trim();
    if (text && text !== value) onSave(text);
    close();
  };

  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
    } else if (e.key === 'Enter' && (!multiline || e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      save();
    }
  };

  if (editing) {
    return (
      <form className={`ws-edit-form ${className ?? ''}`} onSubmit={save}>
        <label htmlFor={id} className="visually-hidden">
          {label}
        </label>
        {multiline ? (
          <textarea
            id={id}
            ref={fieldRef}
            className="ws-input"
            rows={3}
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
          />
        ) : (
          <input
            id={id}
            ref={fieldRef}
            className="ws-input"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={onKeyDown}
          />
        )}
        <div className="ws-edit-actions">
          <button type="submit" className="btn btn-primary">
            Save
          </button>
          <button type="button" className="btn btn-secondary" onClick={close}>
            Cancel
          </button>
        </div>
      </form>
    );
  }

  return (
    <div className={`ws-editable ${className ?? ''}`}>
      {!hideText && <span className="ws-editable-text">{value}</span>}
      {children}
      <button
        ref={editBtnRef}
        type="button"
        className="btn-icon"
        aria-label={`Edit ${label}`}
        title="Edit"
        onClick={() => {
          setDraft(value);
          setEditing(true);
        }}
      >
        <EditIcon />
      </button>
    </div>
  );
}

interface RowControlsProps {
  label: string;
  index: number;
  count: number;
  onMove: (dir: -1 | 1) => void;
  onDelete: () => void;
}

/** Move up / move down / delete buttons for a list row. */
export function RowControls({ label, index, count, onMove, onDelete }: RowControlsProps) {
  return (
    <div className="ws-row-controls">
      <button
        type="button"
        className="btn-icon"
        aria-label={`Move up: ${label}`}
        title="Move up"
        disabled={index === 0}
        onClick={() => onMove(-1)}
      >
        <ArrowUpIcon />
      </button>
      <button
        type="button"
        className="btn-icon"
        aria-label={`Move down: ${label}`}
        title="Move down"
        disabled={index >= count - 1}
        onClick={() => onMove(1)}
      >
        <ArrowDownIcon />
      </button>
      <button
        type="button"
        className="btn-icon"
        aria-label={`Delete: ${label}`}
        title="Delete"
        onClick={onDelete}
      >
        <TrashIcon />
      </button>
    </div>
  );
}

interface AddFormProps {
  label: string;
  placeholder: string;
  onAdd: (text: string, priority?: Priority) => void;
  /** Show a High / Medium / Low picker (default Medium). */
  withPriority?: boolean;
}

const PRIORITY_CHOICES: { value: Priority; label: string }[] = [
  { value: 'high', label: 'High' },
  { value: 'medium', label: 'Medium' },
  { value: 'low', label: 'Low' },
];

/** Single-line input + Add button for appending a user-written entry. */
export function AddForm({ label, placeholder, onAdd, withPriority }: AddFormProps) {
  const [text, setText] = useState('');
  const [priority, setPriority] = useState<Priority>('medium');
  const id = useId();
  const submit = (e: FormEvent) => {
    e.preventDefault();
    const value = text.trim();
    if (!value) return;
    onAdd(value, withPriority ? priority : undefined);
    setText('');
    setPriority('medium');
  };
  return (
    <form className="ws-add-form" onSubmit={submit}>
      <label htmlFor={id} className="visually-hidden">
        {label}
      </label>
      <input
        id={id}
        className="ws-input"
        value={text}
        placeholder={placeholder}
        onChange={(e) => setText(e.target.value)}
      />
      {withPriority && (
        <fieldset className="ws-priority-picker">
          <legend className="ws-field-label">Priority</legend>
          {PRIORITY_CHOICES.map((c) => (
            <label key={c.value} className={`ws-priority-option ws-priority-option-${c.value}`}>
              <input
                type="radio"
                name={`${id}-priority`}
                value={c.value}
                checked={priority === c.value}
                onChange={() => setPriority(c.value)}
              />{' '}
              {c.label}
            </label>
          ))}
        </fieldset>
      )}
      <button type="submit" className="btn btn-secondary" disabled={!text.trim()}>
        <PlusIcon /> Add
      </button>
    </form>
  );
}

export function EditedTag() {
  return <span className="tag tag-edited">Edited by you</span>;
}

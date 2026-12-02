import { forwardRef, useEffect, useId, useRef, type InputHTMLAttributes, type ReactNode, type SelectHTMLAttributes, type TextareaHTMLAttributes } from 'react';
import { Icon, type IconName } from './Icon';

interface FieldProps {
  label: ReactNode;
  description?: ReactNode;
  error?: ReactNode;
  /** Visually hide the label but keep it for assistive technology. */
  hideLabel?: boolean;
  className?: string;
  children: (ids: { id: string; describedBy?: string }) => ReactNode;
}

/** Astryx Field: label, control, supporting text and error, wired together by id. */
export function Field({ label, description, error, hideLabel, className = '', children }: FieldProps) {
  const id = useId();
  const descriptionId = description ? `${id}-description` : undefined;
  const errorId = error ? `${id}-error` : undefined;
  const describedBy = [descriptionId, errorId].filter(Boolean).join(' ') || undefined;
  return (
    <div className={`ax-field ${className}`.trim()}>
      <label className={`ax-field__label${hideLabel ? ' sr-only' : ''}`} htmlFor={id}>{label}</label>
      {children({ id, describedBy })}
      {description && <small className="ax-field__description" id={descriptionId}>{description}</small>}
      {error && <small className="ax-field__error" id={errorId} role="alert">{error}</small>}
    </div>
  );
}

/** A labelled group of controls (checkbox chips, radio cards). */
export function Fieldset({ legend, description, className = '', children }: { legend: ReactNode; description?: ReactNode; className?: string; children: ReactNode }) {
  return (
    <fieldset className={`ax-field ${className}`.trim()}>
      <legend className="ax-field__label">{legend}</legend>
      {children}
      {description && <small className="ax-field__description">{description}</small>}
    </fieldset>
  );
}

interface TextInputProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'size'> {
  icon?: IconName;
  size?: 'md' | 'lg';
  invalid?: boolean;
}

/** Astryx TextInput: bordered chrome with an optional leading icon. */
export const TextInput = forwardRef<HTMLInputElement, TextInputProps>(function TextInput(
  { icon, size = 'md', invalid, className = '', disabled, ...rest },
  ref,
) {
  return (
    <div className={`ax-input ax-input--${size} ${className}`.trim()} data-invalid={invalid || undefined} data-disabled={disabled || undefined}>
      {icon && <Icon name={icon} />}
      <input ref={ref} className="ax-input__control" disabled={disabled} aria-invalid={invalid || undefined} {...rest} />
    </div>
  );
});

export const TextArea = forwardRef<HTMLTextAreaElement, TextareaHTMLAttributes<HTMLTextAreaElement>>(function TextArea({ className = '', ...rest }, ref) {
  return (
    <div className={`ax-input ax-input--textarea ${className}`.trim()}>
      <textarea ref={ref} className="ax-input__control" {...rest} />
    </div>
  );
});

/** Astryx Selector, built on a native select for full keyboard and screen reader support. */
export const Select = forwardRef<HTMLSelectElement, SelectHTMLAttributes<HTMLSelectElement>>(function Select({ className = '', children, ...rest }, ref) {
  return (
    <div className={`ax-input ax-input--select ${className}`.trim()}>
      <select ref={ref} className="ax-input__control" {...rest}>{children}</select>
      <Icon name="chevronDown" />
    </div>
  );
});

interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label?: ReactNode;
  indeterminate?: boolean;
  bordered?: boolean;
}

/** Astryx CheckboxInput with a mixed (indeterminate) state. */
export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(function Checkbox(
  { label, indeterminate = false, bordered = false, className = '', ...rest },
  forwarded,
) {
  const inner = useRef<HTMLInputElement | null>(null);
  useEffect(() => { if (inner.current) inner.current.indeterminate = indeterminate; }, [indeterminate]);
  const setRef = (node: HTMLInputElement | null) => {
    inner.current = node;
    if (typeof forwarded === 'function') forwarded(node);
    else if (forwarded) forwarded.current = node;
  };
  const input = <input ref={setRef} type="checkbox" {...rest} />;
  if (!label) return <span className={`ax-checkbox ${className}`.trim()}>{input}</span>;
  return <label className={`ax-checkbox${bordered ? ' ax-checkbox--bordered' : ''} ${className}`.trim()}>{input}<span>{label}</span></label>;
});

interface ChipOption { id: string; label: ReactNode; count?: number }

/** Multi-select pill toggles (tags, categories). */
export function ChipGroup({ options, selected, onToggle, empty, name }: {
  options: ChipOption[];
  selected: ReadonlySet<string> | string[];
  onToggle: (id: string, checked: boolean) => void;
  empty?: ReactNode;
  name?: string;
}) {
  const has = (id: string) => (Array.isArray(selected) ? selected.includes(id) : selected.has(id));
  if (!options.length) return <span className="text-secondary">{empty}</span>;
  return (
    <div className="ax-chips">
      {options.map((option) => (
        <label className="ax-chip" key={option.id}>
          <input type="checkbox" name={name} value={option.id} checked={has(option.id)} onChange={(event) => onToggle(option.id, event.target.checked)} />
          <span>{option.label}{option.count !== undefined && <small>{option.count}</small>}</span>
        </label>
      ))}
    </div>
  );
}

export function FormError({ children }: { children?: ReactNode }) {
  return <p className="ax-form-error" role="alert">{children}</p>;
}

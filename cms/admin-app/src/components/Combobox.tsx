import { useEffect, useId, useRef, useState, type KeyboardEvent } from 'react';
import { Button } from './Button';
import { Icon } from './Icon';

export interface ComboOption { id: string; label: string }

interface MultiComboboxProps {
  label: string;
  options: ComboOption[];
  selected: string[];
  onChange: (ids: string[]) => void;
  /** Label of the first option, which clears the selection. */
  noneLabel: string;
  searchPlaceholder: string;
  emptyText: string;
}

/**
 * Searchable multi-select combobox (Astryx ComplexSelector pattern). The first
 * option clears everything; Arrow keys move the active option, Enter toggles it,
 * Escape closes and returns focus to the trigger.
 */
export function MultiCombobox({ label, options, selected, onChange, noneLabel, searchPlaceholder, emptyText }: MultiComboboxProps) {
  const id = useId();
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [active, setActive] = useState(-1);
  const rootRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  const all: ComboOption[] = [{ id: '', label: noneLabel }, ...options];
  const visible = all.filter((option) => option.label.toLocaleLowerCase('de').includes(query.trim().toLocaleLowerCase('de')));
  const isSelected = (optionId: string) => (optionId ? selected.includes(optionId) : !selected.length);
  const summary = selected.map((value) => options.find((option) => option.id === value)?.label).filter(Boolean).join(', ') || noneLabel;

  const show = (last = false) => {
    setQuery('');
    setOpen(true);
    const first = all.findIndex((option) => isSelected(option.id));
    setActive(last ? all.length - 1 : Math.max(0, first));
  };
  const hide = (returnFocus = false) => {
    setOpen(false);
    if (returnFocus) triggerRef.current?.focus({ preventScroll: true });
  };
  const toggle = (optionId: string) => {
    if (!optionId) onChange([]);
    else onChange(selected.includes(optionId) ? selected.filter((value) => value !== optionId) : [...selected, optionId]);
    searchRef.current?.focus({ preventScroll: true });
  };

  useEffect(() => {
    if (!open) return;
    searchRef.current?.focus({ preventScroll: true });
    rootRef.current?.scrollIntoView?.({ block: 'nearest' });
    const outside = (event: PointerEvent) => { if (!rootRef.current?.contains(event.target as Node)) hide(); };
    document.addEventListener('pointerdown', outside);
    return () => document.removeEventListener('pointerdown', outside);
  }, [open]);

  useEffect(() => {
    listRef.current?.querySelector(`[data-index="${active}"]`)?.scrollIntoView?.({ block: 'nearest' });
  }, [active]);

  const onSearchKey = (event: KeyboardEvent) => {
    if (event.key === 'ArrowDown' || event.key === 'ArrowUp') {
      event.preventDefault();
      if (visible.length) setActive((current) => (current + (event.key === 'ArrowDown' ? 1 : -1) + visible.length) % visible.length);
    } else if (event.key === 'Enter') {
      event.preventDefault();
      const option = visible[active];
      if (option) toggle(option.id);
    }
  };

  return (
    <div
      className="ax-field ax-combobox"
      ref={rootRef}
      onKeyDown={(event) => { if (event.key === 'Escape' && open) { event.preventDefault(); event.stopPropagation(); hide(true); } }}
      onBlur={(event) => { if (event.relatedTarget && !rootRef.current?.contains(event.relatedTarget as Node)) hide(); }}
    >
      <span className="ax-field__label" id={`${id}-label`}>{label}</span>
      <Button
        ref={triggerRef}
        className="ax-combobox__trigger"
        aria-labelledby={`${id}-label ${id}-value`}
        aria-haspopup="listbox"
        aria-expanded={open}
        aria-controls={`${id}-list`}
        onClick={() => (open ? hide(true) : show())}
        onKeyDown={(event) => { if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); show(event.key === 'ArrowUp'); } }}
      >
        <span id={`${id}-value`}>{summary}</span>
        <Icon name="chevronsUpDown" />
      </Button>
      {open && (
        <div className="ax-combobox__panel">
          <label className="ax-menu-search">
            <Icon name="search" />
            <input
              ref={searchRef}
              type="text"
              role="combobox"
              aria-label={searchPlaceholder.replace('…', '')}
              aria-autocomplete="list"
              aria-expanded="true"
              aria-controls={`${id}-list`}
              aria-activedescendant={active >= 0 && visible[active] ? `${id}-option-${active}` : undefined}
              placeholder={searchPlaceholder}
              autoComplete="off"
              value={query}
              onChange={(event) => { setQuery(event.target.value); setActive(0); }}
              onKeyDown={onSearchKey}
            />
          </label>
          <div className="ax-menu-list" id={`${id}-list`} role="listbox" aria-multiselectable="true" aria-labelledby={`${id}-label`} ref={listRef}>
            {visible.map((option, index) => (
              <button
                key={option.id || '__none'}
                id={`${id}-option-${index}`}
                data-index={index}
                type="button"
                role="option"
                tabIndex={-1}
                className="ax-menu-item"
                data-active={index === active || undefined}
                aria-selected={isSelected(option.id)}
                onClick={() => { setActive(index); toggle(option.id); }}
              >
                <span>{option.label}</span>
                {isSelected(option.id) && <Icon name="check" />}
              </button>
            ))}
          </div>
          {!visible.length && <p className="ax-menu-empty">{emptyText}</p>}
        </div>
      )}
    </div>
  );
}

import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { Checkbox, FormError } from './Field';
import { Icon } from './Icon';
import { Popover } from './Popover';

export type CheckState = 'on' | 'off' | 'mixed';

export interface CheckListOption { id: string; label: string; count?: number }

interface CheckListPopoverProps {
  anchor: RefObject<HTMLElement | null>;
  title: string;
  options: CheckListOption[];
  stateOf: (id: string) => CheckState;
  onToggle: (id: string, checked: boolean) => void;
  onClose: (returnFocus: boolean) => void;
  searchPlaceholder?: string;
  noMatch?: string;
  none?: ReactNode;
  busy?: boolean;
  error?: string;
  footer?: ReactNode;
  /** Focus a specific option after re-render (e.g. the one just saved). */
  focusId?: string | null;
}

/**
 * Astryx MultiSelector dropdown: an optional search field over a checkbox list
 * with mixed states. Arrow keys move between the search field and the options.
 */
export function CheckListPopover({ anchor, title, options, stateOf, onToggle, onClose, searchPlaceholder, noMatch = 'Keine Treffer.', none, busy, error, footer, focusId }: CheckListPopoverProps) {
  const [query, setQuery] = useState('');
  const titleId = useId();
  const searchRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const visible = options.filter((option) => option.label.toLowerCase().includes(query.trim().toLowerCase()));

  useEffect(() => { (searchRef.current ?? listRef.current?.querySelector<HTMLInputElement>('input'))?.focus(); }, []);
  useEffect(() => {
    if (focusId && !busy) listRef.current?.querySelector<HTMLInputElement>(`input[data-option="${CSS.escape(focusId)}"]`)?.focus();
  }, [focusId, busy]);

  const onKeyDown = (event: KeyboardEvent) => {
    if (event.key !== 'ArrowDown' && event.key !== 'ArrowUp') return;
    const items = [searchRef.current, ...(listRef.current?.querySelectorAll<HTMLInputElement>('input') ?? [])].filter(Boolean) as HTMLElement[];
    const index = items.indexOf(document.activeElement as HTMLElement);
    event.preventDefault();
    items[Math.max(0, Math.min(items.length - 1, index + (event.key === 'ArrowDown' ? 1 : -1)))]?.focus();
  };

  return (
    <Popover anchor={anchor} onClose={onClose} scroll="reposition" width={260} role="dialog" aria-labelledby={titleId} onKeyDown={onKeyDown} layoutKey={`${visible.length}-${error}`}>
      {searchPlaceholder && (
        <label className="ax-menu-search">
          <Icon name="search" />
          <input ref={searchRef} type="text" value={query} placeholder={searchPlaceholder} aria-label={searchPlaceholder.replace('…', '')} autoComplete="off" onChange={(event) => setQuery(event.target.value)} />
        </label>
      )}
      <p className="ax-menu-label" id={titleId}>{title}</p>
      <div className="ax-menu-list" ref={listRef} role="group" aria-labelledby={titleId}>
        {visible.length ? visible.map((option) => {
          const state = stateOf(option.id);
          return (
            <Checkbox
              key={option.id}
              className="ax-menu-item"
              data-option={option.id}
              label={<>{option.label}{option.count !== undefined && <span className="text-secondary" style={{ marginLeft: 'auto', fontSize: 'var(--text-supporting-size)' }}>{option.count}</span>}</>}
              checked={state === 'on'}
              indeterminate={state === 'mixed'}
              disabled={busy}
              onChange={(event) => onToggle(option.id, event.target.checked)}
            />
          );
        }) : <p className="ax-menu-empty">{options.length ? noMatch : none}</p>}
      </div>
      {error && <div style={{ padding: 'var(--spacing-2)' }}><FormError>{error}</FormError></div>}
      {footer}
    </Popover>
  );
}

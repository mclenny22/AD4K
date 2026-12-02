import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode, type RefObject } from 'react';
import { IconButton } from './Button';
import { Icon, type IconName } from './Icon';
import { Popover } from './Popover';

export interface MenuItem {
  key: string;
  label: ReactNode;
  icon?: IconName;
  danger?: boolean;
  /** Turns the item into a radio item (menuitemradio) with a check mark. */
  checked?: boolean;
  separatorBefore?: boolean;
  onSelect: () => void;
}

interface MenuProps {
  anchor: RefObject<HTMLElement | null>;
  label: string;
  items: MenuItem[];
  /** Which item receives focus when the menu opens. */
  initial?: 'first' | 'last' | 'checked';
  align?: 'start' | 'end';
  onClose: (returnFocus: boolean) => void;
}

/** Astryx DropdownMenu: arrow keys, Home/End, Escape and Tab return focus to the trigger. */
export function Menu({ anchor, label, items, initial = 'first', align = 'start', onClose }: MenuProps) {
  const listRef = useRef<HTMLDivElement>(null);
  const buttons = () => [...(listRef.current?.querySelectorAll<HTMLButtonElement>('[role^="menuitem"]') ?? [])];

  useEffect(() => {
    const all = buttons();
    const checked = all.findIndex((item) => item.getAttribute('aria-checked') === 'true');
    const index = initial === 'last' ? all.length - 1 : initial === 'checked' && checked >= 0 ? checked : 0;
    all[index]?.focus();
  }, [initial]);

  const onKeyDown = (event: KeyboardEvent) => {
    const all = buttons();
    const current = all.indexOf(document.activeElement as HTMLButtonElement);
    const next = { ArrowDown: (current + 1) % all.length, ArrowUp: (current - 1 + all.length) % all.length, Home: 0, End: all.length - 1 }[event.key];
    if (next !== undefined) { event.preventDefault(); all[next]?.focus(); }
    else if (event.key === 'Tab') onClose(true);
  };

  return (
    <Popover anchor={anchor} onClose={onClose} align={align} role="menu" aria-label={label} onKeyDown={onKeyDown}>
      <div ref={listRef}>
        {items.map((item) => (
          <div key={item.key}>
            {item.separatorBefore && <div className="ax-menu-separator" role="separator" />}
            <button
              type="button"
              className={`ax-menu-item${item.danger ? ' ax-menu-item--danger' : ''}`}
              role={item.checked === undefined ? 'menuitem' : 'menuitemradio'}
              aria-checked={item.checked === undefined ? undefined : item.checked}
              tabIndex={-1}
              onClick={() => { onClose(true); item.onSelect(); }}
            >
              {item.checked !== undefined ? <Icon name="check" /> : item.icon && <Icon name={item.icon} />}
              <span>{item.label}</span>
            </button>
          </div>
        ))}
      </div>
    </Popover>
  );
}

/** Handles open state and keyboard opening (ArrowDown/ArrowUp) for any menu trigger. */
export function useMenuTrigger<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [open, setOpen] = useState<false | 'first' | 'last'>(false);
  const close = (returnFocus: boolean) => {
    setOpen(false);
    if (returnFocus) ref.current?.focus({ preventScroll: true });
  };
  const triggerProps = {
    ref,
    'aria-haspopup': 'menu' as const,
    'aria-expanded': Boolean(open),
    onClick: () => setOpen((value) => (value ? false : 'first')),
    onKeyDown: (event: KeyboardEvent) => {
      if (event.key === 'ArrowDown' || event.key === 'ArrowUp') { event.preventDefault(); setOpen(event.key === 'ArrowUp' ? 'last' : 'first'); }
    },
  };
  return { ref, open, close, triggerProps };
}

/** The ⋯ row action menu used in tables. */
export function ActionMenu({ label, items }: { label: string; items: MenuItem[] }) {
  const { ref, open, close, triggerProps } = useMenuTrigger<HTMLButtonElement>();
  return (
    <>
      <IconButton icon="more" label={label} {...triggerProps} ref={ref} />
      {open && <Menu anchor={ref} label="Aktionen" items={items} initial={open} align="end" onClose={close} />}
    </>
  );
}

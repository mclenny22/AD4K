import { useCallback, useEffect, useLayoutEffect, useRef, type CSSProperties, type HTMLAttributes, type ReactNode, type RefObject } from 'react';
import { createPortal } from 'react-dom';

interface PopoverProps extends Omit<HTMLAttributes<HTMLDivElement>, 'children'> {
  anchor: RefObject<HTMLElement | null>;
  /** Closes on outside press, Escape (returnFocus true), resize, or scroll when scroll is 'close'. */
  onClose: (returnFocus: boolean) => void;
  align?: 'start' | 'end';
  scroll?: 'close' | 'reposition';
  width?: number;
  children: ReactNode;
  /** Changing this re-measures the popover (e.g. after its content changes). */
  layoutKey?: unknown;
}

/**
 * A floating panel portalled to <body>, so table overflow never clips it.
 * Fixed-positioned below its anchor and flipped above when there is no room.
 */
export function Popover({ anchor, onClose, align = 'start', scroll = 'close', width, children, layoutKey, style, className = '', onKeyDown, ...rest }: PopoverProps) {
  const ref = useRef<HTMLDivElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;

  const position = useCallback(() => {
    const panel = ref.current;
    const trigger = anchor.current;
    if (!panel) return;
    if (!trigger?.isConnected) { onCloseRef.current(false); return; }
    const box = trigger.getBoundingClientRect();
    const menu = panel.getBoundingClientRect();
    const left = align === 'end' ? box.right - menu.width : box.left;
    const below = box.bottom + 4;
    panel.style.left = `${Math.max(8, Math.min(left, innerWidth - menu.width - 8))}px`;
    panel.style.top = `${below + menu.height > innerHeight - 8 ? Math.max(8, box.top - menu.height - 4) : below}px`;
  }, [anchor, align]);

  useLayoutEffect(position, [position, layoutKey]);

  useEffect(() => {
    const pointer = (event: PointerEvent) => {
      const target = event.target as Node;
      if (ref.current?.contains(target) || anchor.current?.contains(target)) return;
      onCloseRef.current(false);
    };
    const resize = () => onCloseRef.current(false);
    const scrolled = (event: Event) => {
      if (event.target instanceof Node && ref.current?.contains(event.target)) return;
      if (scroll === 'close') onCloseRef.current(false);
      else position();
    };
    document.addEventListener('pointerdown', pointer);
    window.addEventListener('resize', resize);
    window.addEventListener('scroll', scrolled, true);
    return () => {
      document.removeEventListener('pointerdown', pointer);
      window.removeEventListener('resize', resize);
      window.removeEventListener('scroll', scrolled, true);
    };
  }, [anchor, position, scroll]);

  const panelStyle: CSSProperties = { ...style, ...(width ? { width } : {}) };
  return createPortal(
    <div
      ref={ref}
      className={`ax-popover ${className}`.trim()}
      style={panelStyle}
      onKeyDown={(event) => {
        onKeyDown?.(event);
        if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); onCloseRef.current(true); }
      }}
      onBlur={(event) => {
        const next = event.relatedTarget as Node | null;
        if (next && !ref.current?.contains(next) && !anchor.current?.contains(next)) onCloseRef.current(false);
      }}
      {...rest}
    >
      {children}
    </div>,
    document.body,
  );
}

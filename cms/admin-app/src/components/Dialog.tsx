import { useEffect, useRef, type FormEvent, type ReactNode, type RefObject } from 'react';
import { IconButton } from './Button';

let openOverlays = 0;
function lockPage(lock: boolean) {
  openOverlays = Math.max(0, openOverlays + (lock ? 1 : -1));
  document.documentElement.classList.toggle('has-open-overlay', openOverlays > 0);
}

interface ModalProps {
  open: boolean;
  /** Called when the dialog closes by Escape, a close button or the backdrop. */
  onClose: () => void;
  title: ReactNode;
  eyebrow?: ReactNode;
  description?: ReactNode;
  children?: ReactNode;
  footer?: ReactNode;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  /** Escape and the close button do nothing while true (e.g. a request is running). */
  locked?: boolean;
  /** Focused when the dialog opens; otherwise the browser picks the first focusable control. */
  initialFocus?: RefObject<HTMLElement | null>;
  /** Show the × button in the header. */
  closeButton?: boolean;
  busy?: boolean;
}

/** Native modal <dialog>: focus containment, Escape and focus return come from the platform. */
function useNativeDialog(open: boolean, onClose: () => void, locked: boolean | undefined, initialFocus?: RefObject<HTMLElement | null>) {
  const ref = useRef<HTMLDialogElement>(null);
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const lockedRef = useRef(locked);
  lockedRef.current = locked;

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    if (open && !dialog.open) {
      dialog.showModal();
      lockPage(true);
      initialFocus?.current?.focus({ preventScroll: true });
      return () => {
        lockPage(false);
        dialog.querySelectorAll('video').forEach((video) => video.pause());
        if (dialog.open) dialog.close();
      };
    }
    return undefined;
  }, [open, initialFocus]);

  useEffect(() => {
    const dialog = ref.current;
    if (!dialog) return;
    const handleCancel = (event: Event) => { event.preventDefault(); if (!lockedRef.current) onCloseRef.current(); };
    dialog.addEventListener('cancel', handleCancel);
    return () => dialog.removeEventListener('cancel', handleCancel);
  }, []);

  return ref;
}

/** Closes when a press both starts and ends outside the panel (on the backdrop). */
function useBackdropClose(ref: RefObject<HTMLDialogElement | null>, onClose: () => void, locked?: boolean) {
  const pressed = useRef(false);
  const outside = (event: React.PointerEvent<HTMLDialogElement>) => {
    const box = event.currentTarget.getBoundingClientRect();
    return event.target === ref.current && (event.clientX < box.left || event.clientX > box.right || event.clientY < box.top || event.clientY > box.bottom);
  };
  return {
    onPointerDown: (event: React.PointerEvent<HTMLDialogElement>) => { pressed.current = outside(event); },
    onPointerUp: (event: React.PointerEvent<HTMLDialogElement>) => {
      if (pressed.current && outside(event) && !locked) onClose();
      pressed.current = false;
    },
  };
}

/** Astryx Dialog: a centered modal with title, body and actions. */
export function Dialog({ open, onClose, title, eyebrow, description, children, footer, onSubmit, locked, initialFocus, closeButton = true, busy, wide }: ModalProps & { wide?: boolean }) {
  const ref = useNativeDialog(open, onClose, locked, initialFocus);
  const content = (
    <>
      <div className="ax-dialog__header">
        <div>
          {eyebrow && <p className="ax-dialog__eyebrow">{eyebrow}</p>}
          <h2 className="ax-dialog__title">{title}</h2>
        </div>
        {closeButton && <IconButton icon="close" label="Schließen" onClick={onClose} disabled={locked} />}
      </div>
      {description && <p className="ax-dialog__description">{description}</p>}
      {children}
      {footer && <div className="ax-dialog__actions">{footer}</div>}
    </>
  );
  return (
    <dialog ref={ref} className={`ax-dialog${wide ? ' ax-dialog--wide' : ''}`} aria-busy={busy || undefined}>
      {open && (onSubmit
        ? <form className="ax-dialog__body" onSubmit={onSubmit}>{content}</form>
        : <div className="ax-dialog__body">{content}</div>)}
    </dialog>
  );
}

/**
 * Astryx Drawer: a right-side modal with a fixed header. Children are only
 * mounted while open, so every opening starts from fresh state; compose them
 * from DrawerContent (scrolls) and DrawerFooter (fixed), usually inside a form
 * with the `ax-drawer__form` class.
 */
export function Drawer({ open, onClose, title, eyebrow, description, children, locked, initialFocus, busy }: Omit<ModalProps, 'footer' | 'onSubmit'>) {
  const ref = useNativeDialog(open, onClose, locked, initialFocus);
  const backdrop = useBackdropClose(ref, onClose, locked);
  return (
    <dialog ref={ref} className="ax-drawer" aria-busy={busy || undefined} {...backdrop}>
      {open && (
        <div className="ax-drawer__frame">
          <div className="ax-drawer__header">
            <div>
              {eyebrow && <p className="ax-dialog__eyebrow">{eyebrow}</p>}
              <h2 className="ax-dialog__title">{title}</h2>
              {description && <p className="ax-dialog__description">{description}</p>}
            </div>
            <IconButton icon="close" label="Schließen" onClick={onClose} disabled={locked} />
          </div>
          {children}
        </div>
      )}
    </dialog>
  );
}

export function DrawerContent({ children }: { children: ReactNode }) {
  return <div className="ax-drawer__content">{children}</div>;
}

export function DrawerFooter({ children }: { children: ReactNode }) {
  return <div className="ax-drawer__footer">{children}</div>;
}

import { useState, type ReactNode } from 'react';
import { Button } from './Button';
import { Dialog } from './Dialog';
import { FormError } from './Field';

interface ConfirmDialogProps {
  open: boolean;
  title: ReactNode;
  description: ReactNode;
  confirmLabel: string;
  busyLabel?: string;
  onConfirm: () => Promise<void>;
  onClose: () => void;
}

/** Astryx AlertDialog: confirms a destructive action and keeps errors in place. */
export function ConfirmDialog({ open, title, description, confirmLabel, busyLabel = 'Wird gelöscht…', onConfirm, onClose }: ConfirmDialogProps) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const close = () => { if (!busy) { setError(''); onClose(); } };
  return (
    <Dialog
      open={open}
      onClose={close}
      locked={busy}
      busy={busy}
      closeButton={false}
      title={title}
      description={description}
      onSubmit={async (event) => {
        event.preventDefault();
        setBusy(true);
        setError('');
        try { await onConfirm(); }
        catch (reason) { setError((reason as Error).message); }
        finally { setBusy(false); }
      }}
      footer={<>
        <Button onClick={close} disabled={busy} autoFocus>Abbrechen</Button>
        <Button type="submit" variant="destructive" loading={busy}>{busy ? busyLabel : confirmLabel}</Button>
      </>}
    >
      <FormError>{error}</FormError>
    </Dialog>
  );
}

import { useRef, useState, type FormEvent } from 'react';
import { api, json } from '../../api';
import { Button, ConfirmDialog, Dialog, EmptyState, FormError, IconButton, TextInput, useToast } from '../../components';
import { plural } from '../../lib/format';
import { useStore } from '../../store';
import type { Tag } from '../../types';

/** Create, rename and delete tags. */
export function TagsDialog({ open, onClose, onDeleted }: { open: boolean; onClose: () => void; onDeleted: (id: string) => void }) {
  const { data, refresh } = useStore();
  const notify = useToast();
  const [name, setName] = useState('');
  const [names, setNames] = useState<Record<string, string>>({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState<string | null>(null);
  const [deleting, setDeleting] = useState<Tag | null>(null);
  const newRef = useRef<HTMLInputElement>(null);

  const add = async (event: FormEvent) => {
    event.preventDefault();
    if (!name.trim()) return;
    setBusy('new');
    setError('');
    try {
      await api('/api/tags', json('POST', { name }));
      setName('');
      await refresh();
      newRef.current?.focus();
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(null); }
  };

  const rename = async (tag: Tag) => {
    setBusy(tag.id);
    setError('');
    try {
      await api(`/api/tags/${tag.id}`, json('PUT', { name: names[tag.id] ?? tag.name }));
      await refresh();
      notify('Tag umbenannt');
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(null); }
  };

  const remove = async () => {
    if (!deleting) return;
    await api(`/api/tags/${deleting.id}`, { method: 'DELETE' });
    onDeleted(deleting.id);
    setDeleting(null);
    await refresh();
    notify('Tag gelöscht');
  };

  return (
    <>
      <Dialog open={open} onClose={onClose} eyebrow="Tag-Verwaltung" title="Tags verwalten" initialFocus={newRef}>
        <form className="tag-new" onSubmit={add}>
          <TextInput ref={newRef} maxLength={60} placeholder="Neuer Tag-Name" aria-label="Neuer Tag-Name" required value={name} onChange={(event) => setName(event.target.value)} />
          <Button type="submit" variant="primary" loading={busy === 'new'}>Tag hinzufügen</Button>
        </form>
        <FormError>{error}</FormError>
        <div className="tag-list">
          {data.tags.length ? data.tags.map((tag) => {
            const count = data.images.filter((image) => image.tag_ids.includes(tag.id)).length;
            return (
              <div className="tag-row" key={tag.id}>
                <TextInput maxLength={60} aria-label="Tag-Name" value={names[tag.id] ?? tag.name} onChange={(event) => setNames((current) => ({ ...current, [tag.id]: event.target.value }))} />
                <span className="tag-row__usage">{plural(count, 'Asset', 'Assets')}</span>
                <Button size="sm" loading={busy === tag.id} onClick={() => rename(tag)}>Speichern</Button>
                <IconButton size="sm" icon="trash" label="Tag löschen" onClick={() => setDeleting(tag)} />
              </div>
            );
          }) : <EmptyState compact text="Noch keine Tags." />}
        </div>
      </Dialog>
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`Tag „${deleting?.name ?? ''}“ löschen?`}
        description="Er wird von allen zugeordneten Assets entfernt."
        confirmLabel="Tag löschen"
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

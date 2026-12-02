import { useEffect, useRef, useState, type FormEvent } from 'react';
import { api, json, mediaUploadForm } from '../../api';
import { Button, ChipGroup, Drawer, DrawerContent, DrawerFooter, Field, Fieldset, FormError, MultiCombobox, TextInput, useToast } from '../../components';
import { isVideo, sameSelection } from '../../lib/format';
import { ACCEPT_ATTRIBUTE, ACCEPTED_TYPES, fileDimensions, mediaDimensions, uploadLimitBytes } from '../../lib/media';
import { useStore } from '../../store';
import type { Asset } from '../../types';

export type DrawerField = 'name' | 'tags' | 'project';

interface AssetDrawerProps {
  open: boolean;
  image: Asset | null;
  field?: DrawerField;
  /** Files dropped on the library before the drawer opened. */
  initialFiles?: File[];
  onClose: () => void;
}

/** Add one or many assets, or edit one (metadata, assignments, file replacement). */
export function AssetDrawer({ open, image, field = 'name', initialFiles, onClose }: AssetDrawerProps) {
  return (
    <Drawer
      open={open}
      onClose={onClose}
      eyebrow="Asset-Details"
      title={image ? 'Asset bearbeiten' : 'Asset hinzufügen'}
      description="Bilder und MP4-Videos, Zuordnung und Sichtbarkeit verwalten."
    >
      {open && <AssetForm image={image} field={field} initialFiles={initialFiles} onDone={onClose} />}
    </Drawer>
  );
}

function AssetForm({ image, field, initialFiles, onDone }: { image: Asset | null; field: DrawerField; initialFiles?: File[]; onDone: () => void }) {
  const { data, refresh } = useStore();
  const notify = useToast();
  const [name, setName] = useState(image?.original_name ?? '');
  const [alt, setAlt] = useState(image?.alt_text ?? '');
  const [tagIds, setTagIds] = useState<string[]>(image?.tag_ids ?? []);
  const [projectIds, setProjectIds] = useState<string[]>(image?.project_ids ?? []);
  const [queue, setQueue] = useState<File[]>([]);
  const [preview, setPreview] = useState<{ url: string; mime_type: string; original_name: string } | null>(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState('');
  const fileInput = useRef<HTMLInputElement>(null);
  const previewRef = useRef<HTMLImageElement & HTMLVideoElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);
  const formRoot = useRef<HTMLFormElement>(null);
  const replacing = Boolean(image);

  // Revoke the object URL of a staged file once it is replaced or the drawer closes.
  useEffect(() => () => { if (preview) URL.revokeObjectURL(preview.url); }, [preview]);

  useEffect(() => {
    if (initialFiles?.length) selectFiles(initialFiles);
    const target = field === 'tags' ? formRoot.current?.querySelector<HTMLElement>('.ax-chip input')
      : field === 'project' ? formRoot.current?.querySelector<HTMLElement>('.ax-combobox__trigger') : nameRef.current;
    (target ?? nameRef.current)?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: 'nearest' });
  }, []);

  function selectFiles(files: FileList | File[]) {
    const list = [...files];
    if (!list.length) return;
    if (replacing && list.length > 1) { setError('Wähle genau eine Datei als Ersatz aus.'); return; }
    const limit = uploadLimitBytes();
    const invalid = list.find((file) => !ACCEPTED_TYPES.includes(file.type) || file.size > limit);
    if (invalid) { setError(`${invalid.name}: Format nicht unterstützt oder Datei zu groß (max. ${limit / 1024 / 1024} MB pro Datei).`); return; }
    setError('');
    setQueue(list);
    setPreview({ url: URL.createObjectURL(list[0]), mime_type: list[0].type, original_name: list[0].name });
    setName((current) => current || list[0].name);
  }

  const shown = preview ?? image;
  const staged = queue[0] ?? null;
  const queueText = progress || (queue.length ? (replacing ? `Neue Datei · ${queue[0].name}` : `${queue.length} ${queue.length === 1 ? 'Datei' : 'Dateien'} · ${queue.map((file) => file.name).join(' · ')}`) : '');

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    if (busy) return;
    if (!image && !staged) { setError('Wähle zuerst ein Bild oder MP4-Video aus.'); return; }
    setBusy(true);
    setError('');
    const tagNames = tagIds.map((id) => data.tags.find((tag) => tag.id === id)?.name).filter(Boolean).join(', ');
    try {
      let aspectRatio = image?.aspect_ratio || 1;
      if (staged) {
        try { aspectRatio = previewRef.current ? await mediaDimensions(previewRef.current) : await fileDimensions(staged); }
        catch { throw new Error('Die Datei konnte nicht gelesen werden. Wähle ein gültiges Bild oder MP4-Video aus.'); }
      }
      // Every uploaded asset is findable: saving always publishes, including older archived assets.
      const shared = { original_name: name, alt_text: alt, aspect_ratio: aspectRatio, published: true, archived: false, tag_names: tagNames, project_ids: projectIds };
      if (image && staged) {
        const fields: Record<string, unknown> = { aspect_ratio: aspectRatio };
        if (name !== image.original_name) fields.original_name = name;
        if (alt !== (image.alt_text || '')) fields.alt_text = alt;
        if (!(image.published && !image.archived)) fields.published = true;
        if (!sameSelection(tagIds, image.tag_ids)) fields.tag_names = tagNames;
        if (!sameSelection(projectIds, image.project_ids)) fields.project_ids = projectIds;
        await api(`/api/images/${image.id}`, { method: 'PUT', body: mediaUploadForm(staged, fields) });
      } else if (image) {
        await api(`/api/images/${image.id}`, json('PUT', shared));
      } else {
        // One request per file; on failure only the files not yet uploaded stay queued.
        const remaining = [...queue];
        while (remaining.length) {
          const file = remaining[0];
          setProgress(`Lädt hoch… ${remaining.length} verbleibend`);
          const ratio = file === staged ? aspectRatio : await fileDimensions(file);
          const original = queue.length > 1 || file !== staged ? file.name : name;
          await api('/api/images', { method: 'POST', body: mediaUploadForm(file, { ...shared, aspect_ratio: ratio, original_name: original }) });
          remaining.shift();
          setQueue([...remaining]);
        }
      }
      onDone();
      await refresh();
      notify(image ? 'Asset aktualisiert' : 'Asset hinzugefügt');
    } catch (reason) {
      let message = (reason as Error).message;
      if (!image) {
        await refresh().catch(() => {});
        message += ' Bereits hochgeladene Assets bleiben gespeichert; erneut speichern setzt die Warteschlange fort.';
      }
      setError(message);
    } finally {
      setBusy(false);
      setProgress('');
    }
  };

  return (
    <form ref={formRoot} className="ax-drawer__form" onSubmit={submit} aria-busy={busy || undefined}>
      <DrawerContent>
      <label className="ax-dropzone" onDragOver={(event) => { if (!busy) event.preventDefault(); }} onDrop={(event) => { if (!busy) { event.preventDefault(); selectFiles(event.dataTransfer.files); } }}>
        <input ref={fileInput} type="file" multiple={!replacing} tabIndex={replacing ? -1 : 0} accept={ACCEPT_ATTRIBUTE} disabled={busy}
          onChange={(event) => { if (event.target.files) selectFiles(event.target.files); event.target.value = ''; }} />
        {shown
          ? isVideo(shown)
            ? <video ref={previewRef} key={shown.url} src={shown.url} muted playsInline controls preload="metadata" aria-label={alt || shown.original_name || 'Video-Vorschau'} />
            : <img ref={previewRef} key={shown.url} src={shown.url} alt={alt || 'Bild-Vorschau'} />
          : <span><strong>Assets auswählen</strong><small>Mehrere Bilder oder MP4 hierher ziehen · MP4 am besten mit H.264 · lokal max. 20 MB, online unter 4 MB</small></span>}
      </label>
      {replacing && <div><Button onClick={() => fileInput.current?.click()} disabled={busy}>Datei ersetzen</Button></div>}
      {queueText && <p className="text-secondary" role="status" style={{ fontSize: 'var(--text-supporting-size)', overflowWrap: 'anywhere' }}>{queueText}</p>}
      <Field label="Name">{({ id }) => <TextInput ref={nameRef} id={id} maxLength={240} required value={name} onChange={(event) => setName(event.target.value)} />}</Field>
      <Field label="Alternativtext">{({ id }) => <TextInput id={id} placeholder="Beschreibe das Bild oder Video" value={alt} onChange={(event) => setAlt(event.target.value)} />}</Field>
      <Fieldset legend="Tags">
        <ChipGroup
          name="image-tag"
          options={data.tags.map((tag) => ({ id: tag.id, label: tag.name }))}
          selected={tagIds}
          onToggle={(id, checked) => setTagIds((current) => (checked ? [...current, id] : current.filter((value) => value !== id)))}
          empty="Noch keine Optionen."
        />
      </Fieldset>
      <MultiCombobox
        label="Projekt"
        options={data.projects.map((project) => ({ id: project.id, label: project.title }))}
        selected={projectIds}
        onChange={setProjectIds}
        noneLabel="Kein Projekt"
        searchPlaceholder="Projekt suchen…"
        emptyText="Kein Projekt gefunden."
      />
      <FormError>{error}</FormError>
      </DrawerContent>
      <DrawerFooter>
        <Button onClick={onDone} disabled={busy}>Abbrechen</Button>
        <Button type="submit" variant="primary" loading={busy} style={{ minWidth: 150 }}>
          {busy ? (progress || (image && !staged ? 'Speichert…' : 'Lädt hoch…')) : 'Asset speichern'}
        </Button>
      </DrawerFooter>
    </form>
  );
}

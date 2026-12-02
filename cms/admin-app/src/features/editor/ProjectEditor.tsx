import { useEffect, useReducer, useRef, useState, type FormEvent, type RefObject } from 'react';
import { api, json } from '../../api';
import { Button, Checkbox, Dialog, Field, FormError, IconButton, Media, Select, TextArea, TextInput, useToast } from '../../components';
import { useStore } from '../../store';
import type { Project } from '../../types';
import { LayoutCanvas, type LayoutAction } from './LayoutCanvas';
import {
  applyAsset, applyText, changeHero, compositionPayload, createDraft, removeSelection, selectionSummary, selectionTarget, toggleFill,
  type LayoutDraft, type SelectionTarget,
} from './layoutModel';
import './editor.css';

interface Props { project: Project | null; navRef: RefObject<HTMLElement | null>; onClose: () => void }

/** Full-page project editor: metadata, thumbnail and the twelve-column layout canvas. */
export function ProjectEditor({ project, navRef, onClose }: Props) {
  const { data, refresh } = useStore();
  const notify = useToast();
  const [title, setTitle] = useState(project?.title ?? '');
  const [client, setClient] = useState(project?.client ?? '');
  const [description, setDescription] = useState(project?.description ?? '');
  const [published, setPublished] = useState(project ? Boolean(project.published) : false);
  const draftRef = useRef<LayoutDraft>(null as unknown as LayoutDraft);
  if (!draftRef.current) draftRef.current = createDraft(project, data);
  const draft = draftRef.current;
  const [thumbnailId, setThumbnailId] = useState(() => (draft.visible.some((image) => image.id === project?.thumbnail_id) ? project!.thumbnail_id! : ''));
  const [, rerender] = useReducer((count: number) => count + 1, 0);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [saving, setSaving] = useState(false);
  const [picker, setPicker] = useState<{ target: SelectionTarget; trigger: HTMLElement } | null>(null);
  const [textDraft, setTextDraft] = useState<{ target: SelectionTarget; trigger: HTMLElement; existing: boolean } | null>(null);
  const focusRef = useRef<string | null>(null);
  const headerRef = useRef<HTMLDivElement>(null);
  const headingRef = useRef<HTMLHeadingElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  const changed = (message?: string, focus?: string) => {
    if (message !== undefined) setStatus(message);
    if (focus) focusRef.current = focus;
    rerender();
  };

  useEffect(() => { (project ? headingRef.current : titleRef.current)?.focus({ preventScroll: true }); }, []);

  // The sticky header sits below the navigation only when narrow screens turn it into a top bar.
  useEffect(() => {
    const nav = navRef.current;
    const header = headerRef.current;
    if (!nav || !header) return;
    const update = () => {
      const bar = nav.getBoundingClientRect();
      header.style.top = `${bar.height && !(bar.width < innerWidth / 2) ? bar.height : 0}px`;
    };
    update();
    window.addEventListener('resize', update);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(update) : null;
    observer?.observe(nav);
    return () => { window.removeEventListener('resize', update); observer?.disconnect(); };
  }, [navRef]);

  const thumbnail = draft.visible.find((image) => image.id === thumbnailId) || draft.visible[0];

  const selectThumbnail = (id: string) => {
    setThumbnailId(id);
    // Without a separately chosen hero, the thumbnail also opens the project page.
    if (!draft.heroId) { changeHero(draft, id || draft.visible[0]?.id || '', false); rerender(); }
  };

  const focusSelection = () => {
    const page = '.layout-page';
    if (draft.selected === 'hero') return `[data-select-hero]`;
    if (draft.selected) return `[data-layout-image="${CSS.escape(draft.selected)}"] .layout-move`;
    if (draft.empty) return `[data-empty-cell][data-row="${draft.empty.row}"][data-column="${draft.empty.column}"]`;
    return page;
  };

  const onAction = (action: LayoutAction, trigger: HTMLElement) => {
    if (action === 'fill') { toggleFill(draft); changed(undefined, '.is-selected [data-layout-action="fill"]'); return; }
    if (action === 'remove') { if (removeSelection(draft)) changed(undefined, focusSelection()); return; }
    const target = selectionTarget(draft);
    if (!target) return;
    if (action === 'asset') setPicker({ target, trigger });
    if (action === 'text' && target.kind === 'slot' && !target.id) setTextDraft({ target, trigger, existing: false });
  };
  const onEditText = (trigger: HTMLElement) => {
    const target = selectionTarget(draft);
    if (target?.kind === 'slot' && target.id && draft.texts[target.id]) setTextDraft({ target, trigger, existing: true });
  };

  const save = async (event: FormEvent) => {
    event.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api('/api/projects', json('POST', {
        id: project?.id || undefined,
        title, client, description, published,
        sort_order: project ? project.sort_order || 0 : Math.max(-10, ...data.projects.map((item) => item.sort_order || 0)) + 10,
        thumbnail_id: thumbnailId,
        ...(draft.dirty ? { composition: compositionPayload(draft) } : {}),
      }));
      await refresh();
      onClose();
      notify(project ? 'Projekt aktualisiert' : 'Projekt erstellt');
    } catch (reason) { setError((reason as Error).message); }
    finally { setSaving(false); }
  };

  return (
    <section className="project-editor" aria-labelledby="project-editor-title">
      <form onSubmit={save}>
        <div className="project-editor__header" ref={headerRef}>
          <div className="project-editor__identity">
            <IconButton icon="back" label="Zurück zu den Projekten" variant="secondary" onClick={onClose} />
            <div>
              <p className="ax-page-header__eyebrow">Projekte</p>
              <h1 id="project-editor-title" tabIndex={-1} ref={headingRef}>{title.trim() || 'Neues Projekt'}</h1>
            </div>
          </div>
          <div className="project-editor__actions">
            <Button onClick={onClose}>Abbrechen</Button>
            <Button type="submit" variant="primary" loading={saving}>Projekt speichern</Button>
          </div>
        </div>

        <div className="project-editor__details">
          <div className="project-editor__fields">
            <Field label="Titel">{({ id }) => <TextInput ref={titleRef} id={id} maxLength={160} required value={title} onChange={(event) => setTitle(event.target.value)} />}</Field>
            <Field label="Kunde / Art">{({ id }) => <TextInput id={id} value={client} onChange={(event) => setClient(event.target.value)} />}</Field>
            <Field label="Beschreibung" className="project-editor__wide">{({ id }) => <TextArea id={id} value={description} onChange={(event) => setDescription(event.target.value)} />}</Field>
            <Checkbox label="Veröffentlicht" bordered checked={published} onChange={(event) => setPublished(event.target.checked)} />
          </div>
          <div>
            <Field label="Vorschaubild" description="Ohne Auswahl wird automatisch das erste veröffentlichte Projekt-Asset verwendet. Das Vorschaubild erscheint in Selected. Ohne separate Hero-Auswahl öffnet es auch die Projektseite als Hero-Asset.">
              {({ id, describedBy }) => (
                <Select id={id} aria-describedby={describedBy} value={thumbnailId} onChange={(event) => selectThumbnail(event.target.value)}>
                  <option value="">Automatisch{draft.visible[0] ? ` · ${draft.visible[0].original_name}` : ' · noch kein veröffentlichtes Asset'}</option>
                  {draft.visible.map((image) => <option key={image.id} value={image.id}>{image.original_name}</option>)}
                </Select>
              )}
            </Field>
            {thumbnail && <Media media={thumbnail} className="project-editor__thumbnail" label="Vorschau des Projekt-Vorschaubilds" />}
          </div>
        </div>
        <FormError>{error}</FormError>

        <section className="layout-editor" aria-labelledby="layout-heading">
          <h3 id="layout-heading" className="layout-editor__title">Asset-Layout</h3>
          <p className="layout-help" id="layout-help">
            {draft.custom
              ? 'Asset, Hero oder leere Spalte auswählen: + fügt ein Asset hinzu, ↔ tauscht es aus und der Papierkorb entfernt das Element. T fügt Text in eine leere Spalte ein. Vorhandenen Text zum Bearbeiten anklicken. Zeilen am Griff ziehen oder mit ↑ und ↓ verschieben. Mit + eine Zeile einfügen. Assets ziehen; am rechten Griff die Breite ändern. Tastatur: Pfeiltasten verschieben, Umschalt + Links/Rechts ändert die Breite. Escape bricht das Ziehen ab. Änderungen werden mit dem Projekt gespeichert.'
              : 'Hero oder Asset auswählen und über die Werkzeugleiste bearbeiten. Das gewählte Hero-Asset wird darüber dargestellt.'}
          </p>
          <p className="sr-only">{selectionSummary(draft)}</p>
          <LayoutCanvas draft={draft} title={title} client={client} changed={changed} onAction={onAction} onEditText={onEditText} headerRef={headerRef} focusRef={focusRef} />
          <p className="layout-help">{draft.hiddenCount} nicht veröffentlichte Assets werden auf der Website nicht angezeigt.</p>
          <p className="sr-only" role="status" aria-live="polite">{status}</p>
        </section>
      </form>

      <AssetPicker
        draft={draft}
        picker={picker}
        onCancel={() => { const trigger = picker?.trigger; setPicker(null); restoreFocus(trigger); }}
        onConfirm={(id) => {
          if (!picker || !applyAsset(draft, picker.target, id)) return false;
          setPicker(null);
          changed(undefined, focusSelection());
          return true;
        }}
      />
      <TextEditor
        draft={textDraft}
        initial={textDraft?.existing && textDraft.target.kind === 'slot' && textDraft.target.id ? draft.texts[textDraft.target.id]?.text ?? '' : ''}
        onCancel={() => { const trigger = textDraft?.trigger; setTextDraft(null); restoreFocus(trigger); }}
        onConfirm={(text) => {
          if (!textDraft) return null;
          const problem = applyText(draft, textDraft.target, text);
          if (problem) return problem;
          setTextDraft(null);
          changed(undefined, focusSelection());
          return null;
        }}
      />
    </section>
  );

  function restoreFocus(trigger?: HTMLElement) {
    requestAnimationFrame(() => {
      if (trigger?.isConnected) trigger.focus({ preventScroll: true });
      else document.querySelector<HTMLElement>(`.layout-page ${focusSelection()}`)?.focus({ preventScroll: true });
    });
  }
}

function AssetPicker({ draft, picker, onCancel, onConfirm }: {
  draft: LayoutDraft;
  picker: { target: SelectionTarget } | null;
  onCancel: () => void;
  onConfirm: (id: string) => boolean;
}) {
  const [query, setQuery] = useState('');
  const [chosen, setChosen] = useState('');
  const [error, setError] = useState('');
  const searchRef = useRef<HTMLInputElement>(null);
  useEffect(() => {
    if (!picker) return;
    setQuery('');
    setError('');
    setChosen(picker.target.id && !draft.texts[picker.target.id] ? picker.target.id : '');
  }, [picker]);
  const target = picker?.target;
  const q = query.trim().toLocaleLowerCase('de');
  const images = draft.visible.filter((image) => `${image.original_name} ${image.alt_text || ''}`.toLocaleLowerCase('de').includes(q));
  return (
    <Dialog
      open={Boolean(picker)}
      onClose={onCancel}
      wide
      initialFocus={searchRef}
      title={target?.kind === 'hero' ? 'Hero-Asset auswählen' : target?.id ? 'Asset austauschen' : 'Asset hinzufügen'}
      description="Veröffentlichte Assets dieses Projekts auswählen und bestätigen. Bereits platzierte Assets werden verschoben oder getauscht."
      onSubmit={(event) => { event.preventDefault(); if (!onConfirm(chosen)) setError('Das Asset kann hier nicht platziert werden. Wähle eine freie Position.'); }}
      footer={<><Button onClick={onCancel}>Abbrechen</Button><Button type="submit" variant="primary" disabled={!draft.visible.some((image) => image.id === chosen)}>Auswahl übernehmen</Button></>}
    >
      <Field label="Assets durchsuchen">{({ id }) => <TextInput ref={searchRef} id={id} type="search" icon="search" placeholder="Nach Namen suchen…" value={query} onChange={(event) => setQuery(event.target.value)} />}</Field>
      <fieldset className="asset-options">
        <legend className="sr-only">Projekt-Assets</legend>
        {images.length ? images.map((image) => (
          <label className="asset-option" key={image.id}>
            <input type="radio" name="layout-asset" value={image.id} checked={chosen === image.id} onChange={() => setChosen(image.id)} />
            <Media media={image} />
            <span>{image.original_name}</span>
            <small>{image === draft.hero ? 'Hero' : draft.placements[image.id] ? 'Bereits platziert' : 'Verfügbar'}</small>
          </label>
        )) : <p className="text-secondary">Keine passenden Assets in diesem Projekt.</p>}
      </fieldset>
      <FormError>{error}</FormError>
    </Dialog>
  );
}

function TextEditor({ draft, initial, onCancel, onConfirm }: {
  draft: { existing: boolean } | null;
  initial: string;
  onCancel: () => void;
  onConfirm: (text: string) => string | null;
}) {
  const [text, setText] = useState('');
  const [error, setError] = useState('');
  const ref = useRef<HTMLTextAreaElement>(null);
  useEffect(() => { if (draft) { setText(initial); setError(''); } }, [draft]);
  return (
    <Dialog
      open={Boolean(draft)}
      onClose={onCancel}
      initialFocus={ref}
      title={draft?.existing ? 'Text bearbeiten' : 'Text hinzufügen'}
      onSubmit={(event) => { event.preventDefault(); setError(onConfirm(text) ?? ''); }}
      footer={<><Button onClick={onCancel}>Abbrechen</Button><Button type="submit" variant="primary">Text übernehmen</Button></>}
    >
      <Field label="Weißer Text">{({ id }) => <TextArea ref={ref} id={id} maxLength={10000} rows={8} value={text} onChange={(event) => setText(event.target.value)} />}</Field>
      <FormError>{error}</FormError>
    </Dialog>
  );
}

import { useEffect, useMemo, useRef, useState, type DragEvent } from 'react';
import { api, json } from '../../api';
import { ActionMenu, BadgeList, Button, CheckListPopover, Checkbox, ConfirmDialog, EmptyState, Media, PageHeader, TextInput, useToast } from '../../components';
import { formatDate, plural, projectNames, tagNames } from '../../lib/format';
import { useStore } from '../../store';
import type { Asset } from '../../types';
import { AssetDrawer, type DrawerField } from './AssetDrawer';
import { RelationCell } from './RelationCell';
import { TagsDialog } from './TagsDialog';
import './library.css';

type DrawerState = { image: Asset | null; field?: DrawerField; files?: File[] } | null;

export function LibraryView({ active }: { active: boolean }) {
  const { data, update, refresh } = useStore();
  const notify = useToast();
  const [search, setSearch] = useState('');
  const [tags, setTags] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());
  const [drawer, setDrawer] = useState<DrawerState>(null);
  const [tagsOpen, setTagsOpen] = useState(false);
  const [filterOpen, setFilterOpen] = useState(false);
  const [deleteIds, setDeleteIds] = useState<string[] | null>(null);
  const [deleteOne, setDeleteOne] = useState<Asset | null>(null);
  const [fileDrag, setFileDrag] = useState(false);
  const dragDepth = useRef(0);
  const filterRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  // Drop selections and filters that no longer exist after a refresh.
  useEffect(() => {
    const imageIds = new Set(data.images.map((image) => image.id));
    const tagIds = new Set(data.tags.map((tag) => tag.id));
    setSelected((current) => (([...current].every((id) => imageIds.has(id))) ? current : new Set([...current].filter((id) => imageIds.has(id)))));
    setTags((current) => (([...current].every((id) => tagIds.has(id))) ? current : new Set([...current].filter((id) => tagIds.has(id)))));
  }, [data.images, data.tags]);

  const images = useMemo(() => {
    const query = search.trim().toLowerCase();
    return data.images.filter((image) => {
      const matchesTags = [...tags].every((id) => image.tag_ids.includes(id));
      const text = [image.original_name, image.alt_text, ...tagNames(data, image), ...projectNames(data, image)].join(' ').toLowerCase();
      return matchesTags && (!query || text.includes(query));
    });
  }, [data, search, tags]);

  const filtering = Boolean(search.trim()) || tags.size > 0;
  const visibleSelected = images.filter((image) => selected.has(image.id)).length;
  const tagCounts = new Map(data.tags.map((tag) => [tag.id, data.images.filter((image) => image.tag_ids.includes(tag.id)).length]));

  const toggleSelected = (id: string, on: boolean) => setSelected((current) => { const next = new Set(current); if (on) next.add(id); else next.delete(id); return next; });
  const toggleAll = (on: boolean) => setSelected((current) => { const next = new Set(current); images.forEach((image) => (on ? next.add(image.id) : next.delete(image.id))); return next; });

  const deleteSelection = async () => {
    const ids = new Set(deleteIds);
    await api('/api/images/batch-delete', json('POST', { ids: deleteIds }));
    update((current) => ({ ...current, images: current.images.filter((image) => !ids.has(image.id)) }));
    setSelected((current) => new Set([...current].filter((id) => !ids.has(id))));
    setDeleteIds(null);
    searchRef.current?.focus();
    notify(ids.size === 1 ? 'Asset gelöscht' : `${ids.size} Assets gelöscht`);
  };
  const deleteSingle = async () => {
    if (!deleteOne) return;
    await api(`/api/images/${deleteOne.id}`, { method: 'DELETE' });
    setDeleteOne(null);
    await refresh();
    notify('Asset gelöscht');
  };

  // Files dropped anywhere on Alle Assets open the upload drawer with the whole set queued.
  const draggingFiles = (event: DragEvent) => [...(event.dataTransfer?.types ?? [])].includes('Files') && active && !drawer;
  const dropHandlers = {
    onDragEnter: (event: DragEvent) => { if (!draggingFiles(event)) return; event.preventDefault(); dragDepth.current += 1; setFileDrag(true); },
    onDragOver: (event: DragEvent) => { if (!draggingFiles(event)) return; event.preventDefault(); event.dataTransfer.dropEffect = 'copy'; },
    onDragLeave: (event: DragEvent) => { if (!draggingFiles(event)) return; dragDepth.current = Math.max(0, dragDepth.current - 1); if (!dragDepth.current) setFileDrag(false); },
    onDrop: (event: DragEvent) => {
      if (!draggingFiles(event)) return;
      event.preventDefault();
      dragDepth.current = 0;
      setFileDrag(false);
      const files = [...event.dataTransfer.files];
      if (files.length) setDrawer({ image: null, files });
    },
  };

  const hiddenSelected = deleteIds ? deleteIds.length - images.filter((image) => deleteIds.includes(image.id)).length : 0;

  return (
    <div className="library" data-file-drag={fileDrag || undefined} {...dropHandlers}>
      <PageHeader eyebrow="Asset-Bibliothek" title="Alle Assets" actions={<span className="text-secondary">{plural(images.length, 'Asset', 'Assets')}</span>} />
      <div className="ax-toolbar">
        <div className="ax-toolbar__group">
          <TextInput ref={searchRef} className="library-search" icon="search" type="search" placeholder="Assets filtern…" aria-label="Assets filtern" value={search} onChange={(event) => setSearch(event.target.value)} />
          <Button ref={filterRef} icon="filter" aria-haspopup="dialog" aria-expanded={filterOpen} onClick={() => setFilterOpen((value) => !value)}>
            Tags{tags.size > 0 && <span className="ax-badge ax-badge--accent library-filter-count">{tags.size}</span>}
          </Button>
          {filterOpen && (
            <CheckListPopover
              anchor={filterRef}
              title="Nach Tags filtern"
              options={data.tags.map((tag) => ({ id: tag.id, label: tag.name, count: tagCounts.get(tag.id) }))}
              stateOf={(id) => (tags.has(id) ? 'on' : 'off')}
              onToggle={(id, on) => setTags((current) => { const next = new Set(current); if (on) next.add(id); else next.delete(id); return next; })}
              onClose={(returnFocus) => { setFilterOpen(false); if (returnFocus) filterRef.current?.focus(); }}
              none="Keine Tags verfügbar"
              footer={tags.size > 0 && <div className="ax-menu-footer"><button type="button" className="ax-menu-item" onClick={() => setTags(new Set())}>Filter zurücksetzen</button></div>}
            />
          )}
        </div>
        <div className="ax-toolbar__group">
          <Button icon="tag" onClick={() => setTagsOpen(true)}>Tags verwalten</Button>
          <Button variant="primary" icon="plus" onClick={() => setDrawer({ image: null })}>Asset hinzufügen</Button>
        </div>
      </div>

      <div className="library-selection" data-active={selected.size > 0 || undefined}>
        <span role="status" className="library-selection__count">{selected.size} ausgewählt</span>
        {selected.size > 0 && <>
          <Button size="sm" variant="ghost" onClick={() => setSelected(new Set())}>Auswahl aufheben</Button>
          <Button size="sm" variant="ghost" className="library-selection__delete" aria-haspopup="dialog" onClick={() => setDeleteIds([...selected])}>Auswahl löschen</Button>
        </>}
        <span className="library-selection__hint">Auswählen und Tags oder Projekte direkt in der Zeile bearbeiten.</span>
      </div>

      <div className="ax-table-shell">
        {images.length || filtering ? (
          <table className="ax-table library-table">
            <thead>
              <tr>
                <th className="col-select"><Checkbox aria-label="Alle angezeigten Assets auswählen" checked={images.length > 0 && visibleSelected === images.length} indeterminate={visibleSelected > 0 && visibleSelected < images.length} onChange={(event) => toggleAll(event.target.checked)} /></th>
                <th className="col-thumb">Vorschau</th><th className="col-name">Name</th><th>Tags</th><th>Projekt</th><th className="col-date">Hinzugefügt</th><th className="col-action"><span className="sr-only">Aktionen</span></th>
              </tr>
            </thead>
            <tbody>
              {images.length ? images.map((image) => (
                <tr key={image.id} data-selected={selected.has(image.id) || undefined}>
                  <td><Checkbox aria-label={`${image.original_name} auswählen`} checked={selected.has(image.id)} onChange={(event) => toggleSelected(image.id, event.target.checked)} /></td>
                  <td><Media media={image} className="ax-thumb" /></td>
                  <td>
                    <button type="button" className="ax-cell-button" onClick={() => setDrawer({ image, field: 'name' })}>
                      <span className="ax-cell-title">{image.original_name}</span>
                      <span className="ax-cell-subtitle">{image.alt_text || 'Kein Alternativtext'}</span>
                    </button>
                  </td>
                  <td><RelationCell image={image} field="tag_ids" selection={selected}><BadgeList items={tagNames(data, image)} empty="Tags auswählen" /></RelationCell></td>
                  <td><RelationCell image={image} field="project_ids" selection={selected}>{projectNames(data, image).join(', ') || <span className="text-secondary">Projekt auswählen</span>}</RelationCell></td>
                  <td className="text-secondary">{formatDate(image.created_at)}</td>
                  <td className="col-action">
                    <ActionMenu label={`Aktionen für ${image.original_name}`} items={[
                      { key: 'edit', label: 'Bearbeiten', icon: 'edit', onSelect: () => setDrawer({ image }) },
                      { key: 'delete', label: 'Löschen', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => setDeleteOne(image) },
                    ]} />
                  </td>
                </tr>
              )) : <tr><td colSpan={7}><EmptyState title="Keine Ergebnisse" text="Ändere die Suche oder die Filter." /></td></tr>}
            </tbody>
          </table>
        ) : (
          <EmptyState title="Noch keine Assets" text="Füge das erste Asset zum Archiv hinzu – Bild oder MP4-Video." action={<Button variant="primary" icon="plus" onClick={() => setDrawer({ image: null })}>Asset hinzufügen</Button>} />
        )}
        <div className="ax-table__footer">{plural(images.length, 'Eintrag', 'Einträge')}</div>
      </div>

      <AssetDrawer open={Boolean(drawer)} image={drawer?.image ?? null} field={drawer?.field} initialFiles={drawer?.files} onClose={() => setDrawer(null)} />
      <TagsDialog open={tagsOpen} onClose={() => setTagsOpen(false)} onDeleted={(id) => setTags((current) => { const next = new Set(current); next.delete(id); return next; })} />
      <ConfirmDialog
        open={Boolean(deleteIds)}
        title={deleteIds ? `${plural(deleteIds.length, 'Asset', 'Assets')} endgültig löschen?` : ''}
        description={`${deleteIds?.length === 1 ? 'Das Asset wird aus der Bibliothek und allen zugeordneten Projekten entfernt.' : 'Die Assets werden aus der Bibliothek und allen zugeordneten Projekten entfernt.'}${hiddenSelected ? ` Der aktuelle Filter blendet ${hiddenSelected} davon aus.` : ''}`}
        confirmLabel="Endgültig löschen"
        onConfirm={deleteSelection}
        onClose={() => setDeleteIds(null)}
      />
      <ConfirmDialog
        open={Boolean(deleteOne)}
        title="Dieses Asset dauerhaft löschen?"
        description={deleteOne ? `„${deleteOne.original_name}“ wird aus der Bibliothek und allen zugeordneten Projekten entfernt.` : ''}
        confirmLabel="Endgültig löschen"
        onConfirm={deleteSingle}
        onClose={() => setDeleteOne(null)}
      />
    </div>
  );
}

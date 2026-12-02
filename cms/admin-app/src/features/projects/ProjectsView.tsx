import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent } from 'react';
import { api, json } from '../../api';
import { ActionMenu, Button, ConfirmDialog, EmptyState, Icon, Menu, PageHeader, StatusBadge, useMenuTrigger, useToast } from '../../components';
import { plural } from '../../lib/format';
import { useStore } from '../../store';
import type { Project } from '../../types';
import './projects.css';

interface Drag { id: string; pointerId: number; startY: number; moved: boolean; handle: HTMLButtonElement }

export function ProjectsView({ onOpen }: { onOpen: (project: Project | null) => void }) {
  const { data, update, refresh } = useStore();
  const notify = useToast();
  const [order, setOrder] = useState<string[] | null>(null);
  const [saving, setSaving] = useState(false);
  const [deleting, setDeleting] = useState<Project | null>(null);
  const drag = useRef<Drag | null>(null);
  const bodyRef = useRef<HTMLTableSectionElement>(null);

  const byId = new Map(data.projects.map((project) => [project.id, project]));
  const projects = (order ?? data.projects.map((project) => project.id)).map((id) => byId.get(id)).filter((project): project is Project => Boolean(project));
  const counts = new Map(data.projects.map((project) => [project.id, data.images.filter((image) => image.project_ids.includes(project.id)).length]));

  // Moving a row in the DOM can drop pointer capture; take it back after each reorder.
  useLayoutEffect(() => {
    const current = drag.current;
    if (current?.moved && !current.handle.hasPointerCapture(current.pointerId)) {
      try { current.handle.setPointerCapture(current.pointerId); } catch { /* pointer already released */ }
    }
  }, [order]);

  // Handles are disabled while saving, so focus returns once they are enabled again.
  const pendingFocus = useRef<string | null>(null);
  const [focusTick, setFocusTick] = useState(0);
  const focusHandle = (id: string) => { pendingFocus.current = id; setFocusTick((tick) => tick + 1); };
  useEffect(() => {
    if (saving || !pendingFocus.current) return;
    bodyRef.current?.querySelector<HTMLElement>(`[data-drag-project="${CSS.escape(pendingFocus.current)}"]`)?.focus({ preventScroll: true });
    pendingFocus.current = null;
  }, [saving, focusTick]);

  const saveOrder = async (ids: string[], focusId: string) => {
    if (saving || ids.every((id, index) => id === data.projects[index]?.id)) { setOrder(null); focusHandle(focusId); return; }
    setSaving(true);
    setOrder(ids);
    try {
      await api('/api/projects/reorder', json('POST', { project_ids: ids }));
      update((current) => {
        const map = new Map(current.projects.map((project) => [project.id, project]));
        return { ...current, projects: ids.map((id, index) => ({ ...map.get(id)!, sort_order: index * 10 })) };
      });
      notify('Projektreihenfolge gespeichert');
    } catch (error) {
      notify((error as Error).message);
      // Restore the authoritative order after a stale list or a failed request.
      await refresh().catch(() => {});
    } finally {
      setOrder(null);
      setSaving(false);
      focusHandle(focusId);
    }
  };

  const onPointerDown = (event: PointerEvent<HTMLButtonElement>, id: string) => {
    if (saving || event.button !== 0 || !event.isPrimary) return;
    event.preventDefault();
    event.currentTarget.focus({ preventScroll: true });
    event.currentTarget.setPointerCapture(event.pointerId);
    drag.current = { id, pointerId: event.pointerId, startY: event.clientY, moved: false, handle: event.currentTarget };
  };
  const onPointerMove = (event: PointerEvent<HTMLButtonElement>) => {
    const current = drag.current;
    if (!current || event.pointerId !== current.pointerId) return;
    if (!current.moved && Math.abs(event.clientY - current.startY) < 5) return;
    event.preventDefault();
    current.moved = true;
    document.documentElement.classList.add('is-reordering');
    const rows = [...(bodyRef.current?.querySelectorAll<HTMLTableRowElement>('[data-project-row]') ?? [])];
    const others = rows.filter((row) => row.dataset.projectRow !== current.id);
    const index = others.filter((row) => { const box = row.getBoundingClientRect(); return event.clientY > box.top + box.height / 2; }).length;
    const ids = others.map((row) => row.dataset.projectRow!);
    ids.splice(index, 0, current.id);
    setOrder((previous) => (previous && previous.every((id, position) => id === ids[position]) ? previous : ids));
    if (event.clientY < 90) window.scrollBy(0, -16);
    else if (event.clientY > innerHeight - 70) window.scrollBy(0, 16);
  };
  const endDrag = (commit: boolean) => {
    const current = drag.current;
    drag.current = null;
    document.documentElement.classList.remove('is-reordering');
    if (!current) return;
    if (current.handle.hasPointerCapture(current.pointerId)) current.handle.releasePointerCapture(current.pointerId);
    if (commit && current.moved && order) saveOrder(order, current.id);
    else { setOrder(null); focusHandle(current.id); }
  };
  const onHandleKey = (event: KeyboardEvent<HTMLButtonElement>, id: string) => {
    if (event.key === 'Escape' && drag.current) { event.preventDefault(); endDrag(false); return; }
    if (saving || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
    event.preventDefault();
    const ids = data.projects.map((project) => project.id);
    const index = ids.indexOf(id);
    const destination = index + (event.key === 'ArrowUp' ? -1 : 1);
    if (destination < 0 || destination >= ids.length) return;
    ids.splice(destination, 0, ids.splice(index, 1)[0]);
    saveOrder(ids, id);
  };

  const remove = async () => {
    if (!deleting) return;
    await api(`/api/projects/${deleting.id}`, { method: 'DELETE' });
    setDeleting(null);
    await refresh();
    notify('Projekt gelöscht');
  };

  return (
    <>
      <PageHeader
        eyebrow="Projektübersicht"
        title="Projekte"
        description={<span id="project-order-help">Am Griff ziehen, um Projekte zu sortieren. Mit der Tastatur: Pfeil nach oben / unten. Das erste veröffentlichte Projekt mit Assets startet die Website.</span>}
        actions={<Button variant="primary" icon="plus" data-add-project onClick={() => onOpen(null)}>Neues Projekt</Button>}
      />
      <div className="ax-table-shell">
        {projects.length ? (
          <table className="ax-table projects-table" aria-busy={saving}>
            <thead><tr><th className="col-drag"><span className="sr-only">Reihenfolge</span></th><th>Name</th><th>Kunde / Art</th><th>Beschreibung</th><th className="col-count">Assets</th><th className="col-status">Status</th><th className="col-action"><span className="sr-only">Aktionen</span></th></tr></thead>
            <tbody ref={bodyRef}>
              {projects.map((project, index) => (
                <tr key={project.id} data-project-row={project.id} data-dragging={drag.current?.moved && drag.current.id === project.id ? true : undefined}>
                  <td>
                    <button
                      type="button"
                      className="drag-handle"
                      data-drag-project={project.id}
                      aria-label={`${project.title} verschieben, Position ${index + 1} von ${projects.length}`}
                      aria-describedby="project-order-help"
                      disabled={saving}
                      onPointerDown={(event) => onPointerDown(event, project.id)}
                      onPointerMove={onPointerMove}
                      onPointerUp={(event) => { if (event.pointerId === drag.current?.pointerId) endDrag(true); }}
                      onPointerCancel={() => endDrag(false)}
                      onKeyDown={(event) => onHandleKey(event, project.id)}
                    ><Icon name="grip" /></button>
                  </td>
                  <td><button type="button" className="ax-cell-button" data-edit-project={project.id} onClick={() => onOpen(project)}><span className="ax-cell-title">{project.title}</span></button></td>
                  <td className={project.client ? '' : 'text-secondary'}>{project.client || '—'}</td>
                  <td className="cell-truncate text-secondary">{project.description || 'Keine Beschreibung'}</td>
                  <td>{counts.get(project.id) ?? 0}</td>
                  <td><StatusCell project={project} /></td>
                  <td className="col-action">
                    <ActionMenu label={`Aktionen für ${project.title}`} items={[
                      { key: 'edit', label: 'Bearbeiten', icon: 'edit', onSelect: () => onOpen(project) },
                      { key: 'delete', label: 'Löschen', icon: 'trash', danger: true, separatorBefore: true, onSelect: () => setDeleting(project) },
                    ]} />
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        ) : (
          <EmptyState title="Noch keine Projekte" text="Erstelle ein Projekt und ordne ihm Assets zu." action={<Button variant="primary" icon="plus" onClick={() => onOpen(null)}>Neues Projekt</Button>} />
        )}
        <div className="ax-table__footer">{plural(projects.length, 'Eintrag', 'Einträge')}</div>
      </div>
      <ConfirmDialog
        open={Boolean(deleting)}
        title={`„${deleting?.title ?? ''}“ löschen?`}
        description="Seine Assets bleiben unter „Alle Assets“ erhalten."
        confirmLabel="Projekt löschen"
        onConfirm={remove}
        onClose={() => setDeleting(null)}
      />
    </>
  );
}

/** Status cell: a two-option menu that saves only the project's visibility. */
function StatusCell({ project }: { project: Project }) {
  const { update } = useStore();
  const notify = useToast();
  const { ref, open, close, triggerProps } = useMenuTrigger<HTMLButtonElement>();
  const published = Boolean(project.published);

  const save = async (value: boolean) => {
    if (published === value) return;
    try {
      await api('/api/projects', json('POST', { id: project.id, slug: project.slug, title: project.title, client: project.client || '', description: project.description || '', sort_order: project.sort_order || 0, published: value }));
      update((data) => ({ ...data, projects: data.projects.map((item) => (item.id === project.id ? { ...item, published: value ? 1 : 0 } : item)) }));
      notify(value ? 'Projekt veröffentlicht' : 'Projekt nicht mehr veröffentlicht');
    } catch (error) { notify((error as Error).message); }
  };

  return (
    <>
      <button type="button" className="ax-cell-button" aria-label={`Status von ${project.title}: ${published ? 'Veröffentlicht' : 'Nicht veröffentlicht'}`} {...triggerProps} ref={ref}>
        <StatusBadge published={published} />
      </button>
      {open && (
        <Menu anchor={ref} label="Projektstatus" initial="checked" onClose={close} items={[
          { key: 'on', label: 'Veröffentlicht', checked: published, onSelect: () => save(true) },
          { key: 'off', label: 'Nicht veröffentlicht', checked: !published, onSelect: () => save(false) },
        ]} />
      )}
    </>
  );
}

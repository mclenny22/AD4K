import { useRef, useState, type ReactNode } from 'react';
import { api, json } from '../../api';
import { CheckListPopover, type CheckState } from '../../components';
import { useStore } from '../../store';
import type { AdminData, Asset } from '../../types';

export type RelationField = 'tag_ids' | 'project_ids';

const RELATIONS: Record<RelationField, { label: string; items: (data: AdminData) => { id: string; label: string }[]; search: string; noMatch: string; none: string }> = {
  tag_ids: { label: 'Tags', items: (data) => data.tags.map((tag) => ({ id: tag.id, label: tag.name })), search: 'Tags suchen…', noMatch: 'Kein Tag gefunden.', none: 'Noch keine Tags. Lege sie unter „Tags verwalten“ an.' },
  project_ids: { label: 'Projekte', items: (data) => data.projects.map((project) => ({ id: project.id, label: project.title })), search: 'Projekte suchen…', noMatch: 'Kein Projekt gefunden.', none: 'Noch keine Projekte. Lege sie unter „Projekte“ an.' },
};

/**
 * Tag and project cells share one dropdown pattern; each checkbox saves at once
 * through /api/images/batch, for the row or, on a selected row, the whole selection.
 */
export function RelationCell({ image, field, selection, children }: { image: Asset; field: RelationField; selection: ReadonlySet<string>; children: ReactNode }) {
  const { data, update } = useStore();
  const ref = useRef<HTMLButtonElement>(null);
  const [ids, setIds] = useState<string[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [lastToggled, setLastToggled] = useState<string | null>(null);
  const config = RELATIONS[field];

  const close = (returnFocus: boolean) => {
    setIds(null);
    setError('');
    if (returnFocus) ref.current?.focus({ preventScroll: true });
  };
  const open = () => {
    if (ids) { close(true); return; }
    setIds(selection.has(image.id) ? [...selection] : [image.id]);
  };

  const stateOf = (value: string): CheckState => {
    const images = data.images.filter((item) => ids?.includes(item.id));
    const count = images.filter((item) => item[field].includes(value)).length;
    return count === 0 ? 'off' : count === images.length ? 'on' : 'mixed';
  };

  const toggle = async (value: string, add: boolean) => {
    if (!ids || busy) return;
    setBusy(true);
    setError('');
    setLastToggled(value);
    try {
      await api('/api/images/batch', json('POST', { ids, changes: { [`add_${field}`]: add ? [value] : [], [`remove_${field}`]: add ? [] : [value] } }));
      update((current) => ({
        ...current,
        images: current.images.map((item) => (ids.includes(item.id) ? { ...item, [field]: [...item[field].filter((id) => id !== value), ...(add ? [value] : [])] } : item)),
      }));
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <button ref={ref} type="button" className="ax-cell-button" aria-haspopup="dialog" aria-expanded={Boolean(ids)} data-relation-field={field} onClick={open}>
        {children}
      </button>
      {ids && (
        <CheckListPopover
          anchor={ref}
          title={ids.length > 1 ? `${config.label} für ${ids.length} Assets` : config.label}
          options={config.items(data)}
          stateOf={stateOf}
          onToggle={toggle}
          onClose={close}
          searchPlaceholder={config.search}
          noMatch={config.noMatch}
          none={config.none}
          busy={busy}
          error={error}
          focusId={lastToggled}
        />
      )}
    </>
  );
}

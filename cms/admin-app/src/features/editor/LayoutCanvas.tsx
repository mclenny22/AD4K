import { useLayoutEffect, useRef, type CSSProperties, type KeyboardEvent, type MouseEvent, type PointerEvent, type RefObject } from 'react';
import { Icon, Media } from '../../components';
// Same automatic rows as the public project page.
import { projectRows } from '@website/project-view.js';
import type { Asset } from '../../types';
import {
  allPlacements, canPlace, commitPlacement, freeColumns, insertRow, MAX_ROWS, moveRow, NO_ROOM, nudge, removeRow, selectEmptyCell,
  type LayoutDraft, type Placement,
} from './layoutModel';

export type LayoutAction = 'asset' | 'text' | 'fill' | 'remove';

interface CanvasProps {
  draft: LayoutDraft;
  title: string;
  client: string;
  /** Re-render after a draft mutation; optionally announce a status and focus an element. */
  changed: (status?: string, focus?: string) => void;
  onAction: (action: LayoutAction, trigger: HTMLElement) => void;
  onEditText: (trigger: HTMLElement) => void;
  /** Elements whose bottom edge bounds vertical autoscroll (the sticky editor header). */
  headerRef: RefObject<HTMLElement | null>;
  focusRef: RefObject<string | null>;
}

interface Drag {
  pointerId: number; tile: HTMLElement; grid: HTMLElement; moved: boolean;
  x: number; y: number; startX: number; startY: number; frame: number;
  row?: number; rows?: HTMLElement[]; next: number | Placement | null;
  id?: string; original?: Placement; resize?: boolean; offsetX?: number;
}

const css = (value: string) => CSS.escape(value);

export function LayoutCanvas({ draft, title, client, changed, onAction, onEditText, headerRef, focusRef }: CanvasProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const dragRef = useRef<Drag | null>(null);
  const suppressClick = useRef(false);

  // Apply pending focus, and keep the context toolbar inside the canvas.
  useLayoutEffect(() => {
    const page = pageRef.current;
    if (!page) return;
    if (focusRef.current) {
      page.querySelector<HTMLElement>(focusRef.current)?.focus({ preventScroll: true });
      focusRef.current = null;
    }
    const toolbar = page.querySelector<HTMLElement>('.layout-context-toolbar');
    if (toolbar) {
      toolbar.style.right = '5px';
      const minimumLeft = page.getBoundingClientRect().left + 4;
      const left = toolbar.getBoundingClientRect().left;
      if (left < minimumLeft) toolbar.style.right = `${5 - (minimumLeft - left)}px`;
    }
  });

  const placements = allPlacements(draft);

  /* ---------- click / keyboard / focus ---------- */
  const onClick = (event: MouseEvent<HTMLDivElement>) => {
    if (suppressClick.current) { suppressClick.current = false; return; }
    const target = event.target as HTMLElement;
    const action = target.closest<HTMLElement>('[data-layout-action]');
    if (action) { onAction(action.dataset.layoutAction as LayoutAction, action); return; }
    const insert = target.closest<HTMLElement>('[data-insert-row]');
    if (insert) { const row = Number(insert.dataset.insertRow); changed(insertRow(draft, row) ?? undefined, `[data-insert-row="${row}"]`); return; }
    const remove = target.closest<HTMLElement>('[data-remove-row]');
    if (remove) { const row = Number(remove.dataset.removeRow); changed(removeRow(draft, row) ?? undefined, `[data-insert-row="${row}"]`); return; }
    const empty = target.closest<HTMLElement>('[data-empty-cell]');
    if (empty) {
      const row = Number(empty.dataset.row), column = Number(empty.dataset.column);
      if (selectEmptyCell(draft, row, column)) changed(undefined, `[data-empty-cell][data-row="${row}"][data-column="${column}"]`);
      return;
    }
    if (target.closest('[data-layout-hero]')) { draft.selected = 'hero'; draft.empty = null; changed(); return; }
    const tile = target.closest<HTMLElement>('[data-layout-image]');
    if (!tile) return;
    draft.selected = tile.dataset.layoutImage!;
    draft.empty = null;
    changed();
    const textButton = target.closest<HTMLElement>('.layout-move');
    if (draft.texts[draft.selected] && textButton) onEditText(textButton);
  };

  const onKeyDown = (event: KeyboardEvent<HTMLDivElement>) => {
    if (event.key === 'Escape' && dragRef.current) { event.preventDefault(); event.stopPropagation(); finishDrag(false); return; }
    const target = event.target as HTMLElement;
    if (target.closest('[data-layout-action]')) return;
    const grip = target.closest<HTMLElement>('[data-move-row]');
    if (grip && (event.key === 'ArrowUp' || event.key === 'ArrowDown')) {
      event.preventDefault();
      const row = Number(grip.dataset.moveRow);
      const to = row + (event.key === 'ArrowUp' ? -1 : 1);
      if (!dragRef.current) { const status = moveRow(draft, row, to); if (status) changed(status, `[data-move-row="${to}"]`); }
      return;
    }
    const empty = target.closest<HTMLElement>('[data-empty-cell]');
    if (empty && (event.key === 'ArrowLeft' || event.key === 'ArrowRight')) {
      event.preventDefault();
      const row = Number(empty.dataset.row);
      const next = Number(empty.dataset.column) + (event.key === 'ArrowLeft' ? -1 : 1);
      if (freeColumns(draft, row).includes(next) && selectEmptyCell(draft, row, next)) changed(undefined, `[data-empty-cell][data-row="${row}"][data-column="${next}"]`);
      return;
    }
    const tile = target.closest<HTMLElement>('[data-layout-image]');
    if (!draft.custom || !tile || !['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'].includes(event.key)) return;
    event.preventDefault();
    const id = tile.dataset.layoutImage!;
    const resize = event.shiftKey || Boolean(target.closest('.layout-resize'));
    const status = nudge(draft, id, event.key, resize);
    changed(status || NO_ROOM, `[data-layout-image="${css(id)}"] ${resize && target.closest('.layout-resize') ? '.layout-resize' : '.layout-move'}`);
  };

  const onFocus = (event: React.FocusEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (target.closest('[data-layout-action]')) return;
    const tile = target.closest<HTMLElement>('[data-layout-image]');
    const hero = target.closest('[data-select-hero]');
    if (!tile && !hero) return;
    const next = hero ? 'hero' : tile!.dataset.layoutImage!;
    if (draft.selected === next && !draft.empty) return;
    draft.selected = next;
    draft.empty = null;
    changed();
  };

  /* ---------- pointer dragging ---------- */
  const updateDrag = () => {
    const drag = dragRef.current;
    if (!drag?.moved) return;
    const rect = drag.grid.getBoundingClientRect();
    const target = drag.grid.querySelector<HTMLElement>('.layout-target')!;
    if (drag.row) {
      let boundary = 0;
      let line = 0;
      for (const row of drag.rows!) {
        const bounds = row.getBoundingClientRect();
        line = bounds.top;
        if (drag.y < bounds.top + bounds.height / 2) break;
        boundary++;
        line = bounds.bottom;
      }
      drag.next = boundary + (boundary < drag.row ? 1 : 0);
      target.hidden = drag.next === drag.row;
      target.classList.remove('is-invalid');
      target.classList.add('is-row-target');
      Object.assign(target.style, { left: '0', top: `${line - rect.top}px`, width: '100%', height: '3px' });
      return;
    }
    const gap = rect.width * 0.01064;
    const unit = (rect.width + gap) / 12;
    const next = { ...drag.original! };
    if (drag.resize) next.span = Math.max(1, Math.min(13 - next.column, Math.round((drag.x - rect.left - (next.column - 1) * unit + gap) / unit)));
    else {
      next.column = Math.max(1, Math.min(13 - next.span, Math.round((drag.x - rect.left - drag.offsetX!) / unit) + 1));
      const rows = [...drag.grid.querySelectorAll<HTMLElement>('[data-layout-row]')];
      const row = rows.find((item) => { const r = item.getBoundingClientRect(); return drag.y >= r.top && drag.y < r.bottom; });
      if (!row) { drag.next = null; target.hidden = true; return; }
      next.row = Number(row.dataset.layoutRow);
    }
    drag.next = canPlace(draft, drag.id!, next) ? next : null;
    const row = drag.grid.querySelector<HTMLElement>(`[data-layout-row="${next.row}"]`)!.getBoundingClientRect();
    target.hidden = false;
    target.classList.toggle('is-invalid', !drag.next);
    Object.assign(target.style, { left: `${(next.column - 1) * unit}px`, top: `${row.top - rect.top}px`, width: `${next.span * unit - gap}px`, height: `${row.height}px` });
  };

  const finishDrag = (commit: boolean) => {
    const drag = dragRef.current;
    if (!drag) return;
    dragRef.current = null;
    suppressClick.current = drag.moved;
    if (drag.moved) setTimeout(() => { suppressClick.current = false; }, 0);
    cancelAnimationFrame(drag.frame);
    if (drag.tile.hasPointerCapture(drag.pointerId)) drag.tile.releasePointerCapture(drag.pointerId);
    drag.tile.classList.remove('is-dragging');
    const target = drag.grid.querySelector<HTMLElement>('.layout-target');
    if (target) { target.hidden = true; target.classList.remove('is-row-target'); }
    if (!commit || !drag.moved) return;
    if (drag.row) {
      const to = drag.next as number;
      const status = moveRow(draft, drag.row, to);
      if (status) changed(status, `[data-move-row="${to}"]`);
    } else if (drag.next) {
      const status = commitPlacement(draft, drag.id!, drag.next as Placement);
      changed(status || NO_ROOM, `[data-layout-image="${css(drag.id!)}"] .layout-move`);
    } else changed('Hier ist kein Platz. Das Asset bleibt an seiner bisherigen Position.');
  };

  const onPointerDown = (event: PointerEvent<HTMLDivElement>) => {
    const target = event.target as HTMLElement;
    if (dragRef.current || !draft.custom || event.button !== 0 || event.isPrimary === false || target.closest('[data-layout-action]')) return;
    const grip = target.closest<HTMLElement>('[data-move-row]');
    const tile = grip || target.closest<HTMLElement>('[data-layout-image]');
    if (!tile) return;
    const grid = tile.closest<HTMLElement>('.layout-grid')!;
    const drag: Drag = { pointerId: event.pointerId, tile, grid, next: null, moved: false, x: event.clientX, y: event.clientY, startX: event.clientX, startY: event.clientY, frame: 0 };
    if (grip) {
      drag.row = Number(grip.dataset.moveRow);
      drag.rows = [...grid.querySelectorAll<HTMLElement>('[data-layout-row]')];
      grip.focus({ preventScroll: true });
    } else {
      drag.id = tile.dataset.layoutImage!;
      drag.original = { ...allPlacements(draft)[drag.id] };
      drag.resize = Boolean(target.closest('.layout-resize'));
      drag.offsetX = event.clientX - tile.getBoundingClientRect().left;
      if (draft.selected !== drag.id || draft.empty) { draft.selected = drag.id; draft.empty = null; changed(); }
    }
    dragRef.current = drag;
    tile.setPointerCapture(event.pointerId);
    // Autoscroll the page near the header/bottom edges and the canvas near its sides.
    const scroll = () => {
      if (dragRef.current !== drag) return;
      if (drag.moved) {
        const top = headerRef.current?.getBoundingClientRect().bottom ?? 0;
        const step = drag.y < top + 55 ? -10 : drag.y > window.innerHeight - 55 ? 10 : 0;
        if (step) { window.scrollBy(0, step); updateDrag(); }
        const viewport = viewportRef.current;
        if (viewport && !drag.row) {
          const bounds = viewport.getBoundingClientRect();
          const horizontal = drag.x < bounds.left + 30 ? -8 : drag.x > bounds.right - 30 ? 8 : 0;
          if (horizontal) { viewport.scrollLeft += horizontal; updateDrag(); }
        }
      }
      drag.frame = requestAnimationFrame(scroll);
    };
    drag.frame = requestAnimationFrame(scroll);
  };

  const onPointerMove = (event: PointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    if (!drag || drag.pointerId !== event.pointerId) return;
    drag.x = event.clientX;
    drag.y = event.clientY;
    if (Math.hypot(drag.x - drag.startX, drag.y - drag.startY) > 4) drag.moved = true;
    if (drag.moved) { drag.tile.classList.add('is-dragging'); updateDrag(); }
  };
  const onPointerEnd = (commit: boolean) => (event: PointerEvent<HTMLDivElement>) => {
    if (event.pointerId === dragRef.current?.pointerId) finishDrag(commit);
  };

  /* ---------- rendering ---------- */
  const toolbar = (id: string) => {
    const isHero = id === 'hero';
    const isEmpty = id === 'empty' || (isHero && !draft.hero);
    const visible = id === 'empty' ? Boolean(draft.empty) : draft.selected === id;
    if (!visible) return null;
    const button = (action: LayoutAction, label: string, icon: React.ReactNode, pressed?: boolean) => (
      <button type="button" data-layout-action={action} title={label} aria-label={label} aria-pressed={pressed}>{icon}</button>
    );
    return (
      <div className="layout-context-toolbar" role="group" aria-label="Auswahl bearbeiten" data-toolbar-for={id}>
        {button('asset', isEmpty ? 'Asset hinzufügen' : 'Asset austauschen', <Icon name={isEmpty ? 'plus' : 'swap'} />)}
        {id === 'empty' && button('text', 'Text hinzufügen', <Icon name="text" />)}
        {!isHero && !isEmpty && !draft.texts[id] && button('fill', 'Zeilenhöhe ausfüllen', <Icon name="fillRow" />, Boolean(draft.placements[id]?.fill_row))}
        {!isEmpty && button('remove', 'Aus Layout entfernen', <Icon name="trash" />)}
      </div>
    );
  };

  const media = (image: Asset) => <Media media={image} label={image.alt_text || image.original_name} />;

  const hero = draft.hero ? (
    <>
      <div className="layout-meta"><span>{title}</span><span>{client}</span></div>
      <div className={`layout-hero${draft.selected === 'hero' ? ' is-selected' : ''}`} data-layout-hero>
        <button type="button" className="layout-hero-select" data-select-hero aria-label="Hero auswählen" aria-describedby="layout-help">{media(draft.hero)}</button>
        <span>Hero · volle Breite</span>
        {toolbar('hero')}
      </div>
    </>
  ) : draft.visible.length ? (
    <div className={`layout-hero layout-hero-empty${draft.selected === 'hero' ? ' is-selected' : ''}`} data-layout-hero>
      <button type="button" className="layout-hero-select" data-select-hero aria-label="Leeren Hero-Bereich auswählen">Hero hinzufügen</button>
      {toolbar('hero')}
    </div>
  ) : <p className="layout-empty">Noch keine veröffentlichten Assets zugeordnet. Assets unter „Alle Assets“ diesem Projekt zuordnen.</p>;

  const insertButton = (row: number, top = false) => (
    <button type="button" className={`layout-row-add${top ? ' is-top' : ''}`} data-insert-row={row} aria-label={`Zeile ${row} einfügen`} disabled={draft.rows >= MAX_ROWS}>+</button>
  );

  const manualBody = () => {
    const occupied = new Set(Object.values(placements).map((p) => p.row));
    const rows = Array.from({ length: Math.max(1, draft.rows) }, (_, index) => {
      const row = index + 1;
      const free = freeColumns(draft, row);
      const empty = draft.empty;
      return (
        <div key={`row-${row}`} className={`layout-row${occupied.has(row) ? '' : ' is-empty'}`} data-layout-row={row} style={{ gridRow: row }}>
          {row === 1 && insertButton(1, true)}
          {insertButton(row + 1)}
          {draft.rows > 1 && <button type="button" className="layout-row-grip" data-move-row={row} aria-label={`Zeile ${row} verschieben`} aria-describedby="layout-help" aria-keyshortcuts="ArrowUp ArrowDown">⠿</button>}
          {free.map((column) => (
            <button key={column} type="button" className={`layout-empty-cell${empty && empty.row === row && empty.column === column ? ' is-selected' : ''}`} data-empty-cell data-row={row} data-column={column}
              style={{ '--cell': column } as CSSProperties} aria-label={`Leere Spalte ${column} in Zeile ${row} auswählen`} />
          ))}
          {empty?.row === row && free.includes(empty.column) && (
            <div className="layout-empty-selection" style={{ '--cell': empty.column, '--span': empty.span } as CSSProperties}>{toolbar('empty')}</div>
          )}
          {!occupied.has(row) && <>
            <span className="layout-row-empty" aria-hidden="true">Freie Zeile</span>
            <button type="button" className="layout-row-remove" data-remove-row={row} aria-label={`Leere Zeile ${row} entfernen`}>×</button>
          </>}
        </div>
      );
    });
    return (
      <div className={`layout-grid${draft.composed ? ' composed-layout' : ''}`}>
        {rows}
        {draft.images.filter((image) => draft.placements[image.id]).map((image) => {
          const p = draft.placements[image.id];
          return (
            <div key={image.id} className={`layout-tile${p.fill_row ? ' fill-row' : ''}${draft.selected === image.id ? ' is-selected' : ''}`} data-layout-image={image.id}
              style={{ gridColumn: `${p.column}/span ${p.span}`, gridRow: p.row, ...(p.ratio ? { '--layout-ratio': p.ratio } : {}) } as CSSProperties}>
              <button type="button" className="layout-move" aria-describedby="layout-help" aria-label={`${image.original_name} verschieben`}>{media(image)}<span className="layout-tile-label">{image.original_name}</span></button>
              <button type="button" className="layout-resize" aria-label={`Breite von ${image.original_name} ändern`} aria-describedby="layout-help">↔</button>
              {toolbar(image.id)}
            </div>
          );
        })}
        {Object.entries(draft.texts).map(([id, p]) => (
          <div key={id} className={`layout-tile layout-text-tile${draft.selected === id ? ' is-selected' : ''}`} data-layout-image={id} style={{ gridColumn: `${p.column}/span ${p.span}`, gridRow: p.row }}>
            <button type="button" className="layout-move" aria-label="Text bearbeiten oder verschieben" aria-describedby="layout-help"><span className="layout-white-text">{p.text}</span></button>
            <button type="button" className="layout-resize" aria-label="Textbreite ändern">↔</button>
            {toolbar(id)}
          </div>
        ))}
        <div className="layout-target" hidden aria-hidden="true" />
      </div>
    );
  };

  const automaticBody = () => (
    <div className="layout-auto">
      {(projectRows(draft.images) as { image: Asset; span: number; ratio: number }[]).map(({ image, span, ratio }) => (
        <div key={image.id} className={`layout-tile layout-auto-tile${draft.selected === image.id ? ' is-selected' : ''}`} data-layout-image={image.id} style={{ gridColumn: `span ${span}`, '--preview-ratio': ratio } as CSSProperties}>
          <button type="button" className="layout-move" aria-label={`${image.original_name} auswählen`}>{media(image)}</button>
          {toolbar(image.id)}
        </div>
      ))}
    </div>
  );

  return (
    <div className="layout-viewport" ref={viewportRef}>
      <div
        className="layout-page"
        ref={pageRef}
        onClick={onClick}
        onKeyDown={onKeyDown}
        onFocus={onFocus}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerEnd(true)}
        onPointerCancel={onPointerEnd(false)}
        onLostPointerCapture={onPointerEnd(false)}
      >
        {hero}
        {draft.custom ? manualBody() : automaticBody()}
      </div>
    </div>
  );
}

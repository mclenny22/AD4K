// The project layout draft: twelve integer columns shared with the public site
// (website/project-view.js). All edits stay local until the project is saved.
// Functions mutate the draft in place and return a status message for screen readers.
import { automaticPlacements, projectComposition } from '@website/project-view.js';
import { isPublic } from '../../lib/format';
import type { AdminData, Asset, Project } from '../../types';

export interface Placement { column: number; span: number; row: number; ratio?: number; fill_row?: boolean; text?: string }
export interface TextPlacement extends Placement { text: string }
export interface EmptySelection { row: number; column: number; span: number }

export interface LayoutDraft {
  visible: Asset[];
  hero: Asset | null;
  heroId: string;
  heroHidden: boolean;
  images: Asset[];
  placements: Record<string, Placement>;
  texts: Record<string, TextPlacement>;
  custom: boolean;
  composed: boolean;
  rows: number;
  dirty: boolean;
  selected: string | null;
  empty: EmptySelection | null;
  hiddenCount: number;
}

export type SelectionTarget = { kind: 'hero'; id: string } | { kind: 'slot'; id: string | null; placement: Placement };

export const MAX_ROWS = 1000;
const round = (value: number) => Number(value.toFixed(2));

export function createDraft(project: Project | null, data: AdminData): LayoutDraft {
  const assigned = data.images.filter((image) => image.project_ids.includes(project?.id ?? '\0'));
  const visible = assigned.filter(isPublic);
  const composition = projectComposition(project || { id: '' }, data.settings, visible);
  const assignedIds = new Set(assigned.map((image) => image.id));
  composition.placements = Object.fromEntries(Object.entries(composition.placements as Record<string, Placement>).filter(([id]) => assignedIds.has(id)));
  const heroId = assignedIds.has(composition.hero_id) ? composition.hero_id : '';
  const heroHidden = Boolean(composition.hero_hidden);
  const hero = heroHidden ? null : visible.find((image) => image.id === (heroId || project?.thumbnail_id)) || visible[0] || null;
  const images = visible.filter((image) => image !== hero);
  const placements: Record<string, Placement> = composition.manual ? composition.placements : automaticPlacements(images);
  return {
    visible, hero, heroId, heroHidden, images, placements,
    texts: composition.texts || {},
    custom: composition.manual,
    composed: true,
    rows: Math.max(Number(composition.rows) || 0, 0, ...Object.values(placements).map((p) => p.row)),
    dirty: false,
    selected: null,
    empty: null,
    hiddenCount: assigned.length - visible.length,
  };
}

export function allPlacements(d: LayoutDraft): Record<string, Placement> {
  return { ...d.placements, ...d.texts };
}

export function canPlace(d: LayoutDraft, id: string, placement: Placement, placements = allPlacements(d)): boolean {
  return placement.column >= 1 && placement.span >= 1 && placement.column + placement.span <= 13 + 1e-6 && placement.row >= 1 && placement.row <= MAX_ROWS
    && !Object.entries(placements).some(([otherId, other]) => otherId !== id && other.row === placement.row && other.column < placement.column + placement.span - 1e-6 && placement.column < other.column + other.span - 1e-6);
}

function maxRow(d: LayoutDraft) {
  return Math.max(d.rows, 0, ...Object.values(d.placements).map((p) => p.row));
}

export function placeAsset(d: LayoutDraft, id: string): void {
  const image = d.visible.find((item) => item.id === id);
  if (!image || image === d.hero || d.placements[id]) return;
  const placement = { column: 1, span: 4, row: 1 };
  while (placement.row <= d.rows && !canPlace(d, id, placement)) placement.row++;
  commitPlacement(d, id, placement);
}

/** Swaps the hero; the previous hero takes the new hero's old slot. */
export function changeHero(d: LayoutDraft, id: string, explicit = true): void {
  const next = d.visible.find((image) => image.id === id);
  if (!next) return;
  const previous = d.hero;
  d.heroHidden = false;
  d.hero = next;
  const placement = d.placements[next.id];
  delete d.placements[next.id];
  if (previous && previous !== next) {
    if (placement) {
      const { column, span, row } = placement;
      d.placements[previous.id] = { column, span, row };
    } else if (d.custom) placeAsset(d, previous.id);
  }
  d.hero = next;
  if (explicit) d.heroId = next.id;
  d.images = d.visible.filter((image) => image !== next);
  if (!d.custom) d.placements = automaticPlacements(d.images);
  d.rows = maxRow(d);
  d.dirty = true;
}

/** Moves or resizes an element; returns false (and a message) when the cells are taken. */
export function commitPlacement(d: LayoutDraft, id: string, placement: Placement): string | false {
  if (!canPlace(d, id, placement)) return false;
  if (d.texts[id]) d.texts[id] = { ...placement, text: d.texts[id].text };
  else d.placements[id] = placement;
  d.selected = id;
  d.empty = null;
  d.dirty = true;
  d.rows = Math.min(MAX_ROWS, Math.max(d.rows, placement.row));
  return `Asset verschoben: Spalte ${round(placement.column)}, Breite ${round(placement.span)}, Zeile ${placement.row}.`;
}

export const NO_ROOM = 'Hier ist kein Platz. Wähle eine freie Position im Raster.';

export function insertRow(d: LayoutDraft, row: number): string | null {
  if (!Number.isInteger(row) || row < 1 || row > Math.max(1, d.rows) + 1 || d.rows >= MAX_ROWS) return null;
  for (const placement of Object.values(allPlacements(d))) if (placement.row >= row) placement.row++;
  d.rows = Math.max(1, d.rows) + 1;
  if (d.empty && d.empty.row >= row) d.empty.row++;
  d.dirty = true;
  d.composed = true;
  return `Leere Zeile ${row} eingefügt.`;
}

export function removeRow(d: LayoutDraft, row: number): string | null {
  if (!Number.isInteger(row) || row < 1 || row > d.rows || Object.values(allPlacements(d)).some((p) => p.row === row)) return null;
  for (const placement of Object.values(allPlacements(d))) if (placement.row > row) placement.row--;
  d.rows--;
  if (d.empty?.row === row) d.empty = null;
  else if (d.empty && d.empty.row > row) d.empty.row--;
  d.dirty = true;
  return `Leere Zeile ${row} entfernt.`;
}

/** Moves a whole row (assets, text and an empty-column selection) to another position. */
export function moveRow(d: LayoutDraft, from: number, to: number): string | null {
  if (from === to || to < 1 || to > d.rows) return null;
  const shift = from < to ? -1 : 1;
  for (const placement of [...Object.values(allPlacements(d)), d.empty].filter(Boolean) as { row: number }[]) {
    if (placement.row === from) placement.row = to;
    else if (placement.row >= Math.min(from, to) && placement.row <= Math.max(from, to)) placement.row += shift;
  }
  d.dirty = true;
  return `Zeile ${from} an Position ${to} verschoben.`;
}

/** Columns in a row not covered by any image or text. */
export function freeColumns(d: LayoutDraft, row: number): number[] {
  const placements = Object.values(allPlacements(d)).filter((p) => p.row === row);
  return Array.from({ length: 12 }, (_, index) => index + 1).filter((column) => !placements.some((p) => p.column <= column && column < p.column + p.span));
}

export function selectEmptyCell(d: LayoutDraft, row: number, column: number): boolean {
  const placements = Object.values(allPlacements(d)).filter((p) => p.row === row);
  let available = 0;
  while (column + available <= 12 && !placements.some((p) => p.column <= column + available && column + available < p.column + p.span)) available++;
  if (!available) return false;
  d.empty = { row, column, span: Math.min(4, available) };
  d.selected = null;
  return true;
}

export function selectionTarget(d: LayoutDraft): SelectionTarget | null {
  if (d.selected === 'hero') return { kind: 'hero', id: d.hero?.id || '' };
  const placement = d.selected ? allPlacements(d)[d.selected] : undefined;
  if (d.selected && placement) return { kind: 'slot', id: d.selected, placement: { ...placement } };
  if (d.empty) return { kind: 'slot', id: null, placement: { ...d.empty } };
  return null;
}

/** Switching to manual mode copies the automatic composition without adding empty rows. */
export function ensureManual(d: LayoutDraft): void {
  if (d.custom) return;
  d.custom = true;
  d.composed = true;
  d.placements = automaticPlacements(d.images);
  d.rows = Math.max(0, ...Object.values(d.placements).map((p) => p.row));
}

export function toggleFill(d: LayoutDraft): void {
  ensureManual(d);
  const placement = d.selected ? d.placements[d.selected] : undefined;
  if (!placement) return;
  placement.fill_row = !placement.fill_row;
  d.dirty = true;
}

/** Puts an asset into the selected hero or slot, exchanging with an already placed one. */
export function applyAsset(d: LayoutDraft, target: SelectionTarget, id: string): boolean {
  const image = d.visible.find((item) => item.id === id);
  if (!image) return false;
  if (target.kind === 'hero') { changeHero(d, id); d.selected = 'hero'; return true; }
  if (target.id === id) return true;
  const oldPlacement = d.placements[id];
  const oldImage = d.visible.find((item) => item.id === target.id);
  const others = Object.fromEntries(Object.entries(allPlacements(d)).filter(([key]) => key !== target.id && key !== id));
  const { column, span, row } = target.placement;
  const placement = { column, span, row };
  if (!canPlace(d, id, placement, others)) return false;
  ensureManual(d);
  if (target.id) { delete d.placements[target.id]; delete d.texts[target.id]; }
  if (image === d.hero) {
    d.hero = oldImage || null;
    d.heroId = oldImage?.id || image.id;
    d.heroHidden = !oldImage;
  } else if (oldPlacement && oldImage) {
    const previous = oldPlacement;
    d.placements[oldImage.id] = { column: previous.column, span: previous.span, row: previous.row };
  }
  d.placements[id] = placement;
  d.images = d.visible.filter((item) => item !== d.hero);
  d.rows = Math.max(d.rows, placement.row);
  d.selected = id;
  d.empty = null;
  d.dirty = true;
  return true;
}

/** Removes the selection from the layout only; assets stay assigned to the project. */
export function removeSelection(d: LayoutDraft): boolean {
  const target = selectionTarget(d);
  if (!target || (target.kind === 'hero' && !d.hero)) return false;
  ensureManual(d);
  if (target.kind === 'hero') {
    d.heroId = d.hero!.id;
    d.hero = null;
    d.heroHidden = true;
    d.images = [...d.visible];
  } else if (target.id) {
    delete d.placements[target.id];
    delete d.texts[target.id];
    d.selected = null;
    d.empty = { column: target.placement.column, span: target.placement.span, row: target.placement.row };
  }
  d.dirty = true;
  return true;
}

/** Adds or edits a plain white text block. Returns an error message, or null on success. */
export function applyText(d: LayoutDraft, target: SelectionTarget, text: string, makeId = () => `text-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`): string | null {
  if (target.kind !== 'slot') return 'Text kann nur in leeren Spalten stehen.';
  if (!text.trim()) return 'Bitte gib einen Text ein.';
  if (text.length > 10000) return 'Der Text ist zu lang.';
  const existing = target.id ? d.texts[target.id] : undefined;
  if (!existing && Object.keys(d.texts).length >= 200) return 'Pro Projekt sind bis zu 200 Textblöcke möglich.';
  const id = existing && target.id ? target.id : makeId();
  const placement: TextPlacement = { column: target.placement.column, span: target.placement.span, row: target.placement.row, text };
  const others = Object.fromEntries(Object.entries(allPlacements(d)).filter(([key]) => key !== target.id));
  if (!canPlace(d, id, placement, others)) return 'Hier ist kein Platz für den Text.';
  ensureManual(d);
  if (target.id) { delete d.placements[target.id]; delete d.texts[target.id]; }
  d.texts[id] = placement;
  d.rows = Math.max(d.rows, placement.row);
  d.selected = id;
  d.empty = null;
  d.dirty = true;
  return null;
}

/** Moves (arrows) or resizes (Shift+Left/Right) the element with the keyboard. */
export function nudge(d: LayoutDraft, id: string, key: string, resize: boolean): string | false {
  const current = allPlacements(d)[id];
  if (!current) return false;
  const next = { ...current };
  const horizontal = key === 'ArrowLeft' ? -1 : key === 'ArrowRight' ? 1 : 0;
  if (resize) next.span += horizontal;
  else { next.column += horizontal; next.row += key === 'ArrowUp' ? -1 : key === 'ArrowDown' ? 1 : 0; }
  d.selected = id;
  return commitPlacement(d, id, next);
}

export function selectionSummary(d: LayoutDraft): string {
  const placement = d.selected ? allPlacements(d)[d.selected] : undefined;
  return placement ? `Spalte ${round(placement.column)} · Breite ${round(placement.span)} · Zeile ${placement.row}` : 'Asset auswählen';
}

export function compositionPayload(d: LayoutDraft) {
  return {
    columns: 12,
    manual: d.custom,
    hero_id: d.heroId || '',
    ...(d.heroHidden ? { hero_hidden: true } : {}),
    placements: d.placements,
    texts: d.texts,
    rows: d.rows,
  };
}

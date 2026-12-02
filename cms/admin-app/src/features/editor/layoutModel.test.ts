import { describe, expect, it } from 'vitest';
import { automaticPlacements } from '@website/project-view.js';
import { asset, fixture } from '../../test/fixtures';
import {
  applyAsset, applyText, canPlace, changeHero, compositionPayload, createDraft, ensureManual, freeColumns, insertRow, moveRow, nudge,
  removeRow, removeSelection, selectEmptyCell, selectionTarget,
} from './layoutModel';

const data = () => fixture();
const project = () => data().projects[0];

describe('layout drafts', () => {
  it('use the public hero, keep only published assets and start clean', () => {
    const draft = createDraft(project(), data());
    expect(draft.hero?.id).toBe('a');
    expect(draft.visible.map((image) => image.id)).toEqual(['a', 'b', 'c', 'd', 'v']);
    expect(draft.hiddenCount).toBe(1);
    expect(draft.custom).toBe(false);
    expect(draft.dirty).toBe(false);
    expect(Object.keys(draft.placements)).toEqual(['b', 'c', 'd', 'v']);
  });

  it('preserve a saved manual composition and drop placements of unassigned assets', () => {
    const saved = { p1: { columns: 12, manual: true, hero_id: 'b', placements: { a: { column: 1, span: 6, row: 2 }, zz: { column: 7, span: 6, row: 2 } }, texts: {}, rows: 3 } };
    const draft = createDraft(project(), fixture({ settings: { project_compositions: JSON.stringify(saved) } }));
    expect(draft.hero?.id).toBe('b');
    expect(draft.placements).toEqual({ a: { column: 1, span: 6, row: 2 } });
    expect(draft.rows).toBe(3);
  });

  it('hide the hero when the saved composition says so', () => {
    const saved = { p1: { columns: 12, manual: true, hero_id: 'a', hero_hidden: true, placements: {}, texts: {}, rows: 0 } };
    const draft = createDraft(project(), fixture({ settings: { project_compositions: JSON.stringify(saved) } }));
    expect(draft.hero).toBeNull();
    expect(draft.heroHidden).toBe(true);
  });
});

describe('grid geometry', () => {
  it('rejects occupied cells and placements outside the twelve columns or 1000 rows', () => {
    const draft = createDraft(project(), data());
    ensureManual(draft);
    const [first] = Object.entries(draft.placements);
    expect(canPlace(draft, 'x', { column: first[1].column, span: 1, row: first[1].row })).toBe(false);
    expect(canPlace(draft, 'x', { column: 12, span: 2, row: 50 })).toBe(false);
    expect(canPlace(draft, 'x', { column: 0, span: 2, row: 50 })).toBe(false);
    expect(canPlace(draft, 'x', { column: 1, span: 2, row: 1001 })).toBe(false);
    expect(canPlace(draft, 'x', { column: 1, span: 12, row: 50 })).toBe(true);
  });

  it('switching to manual copies the automatic composition without adding empty rows', () => {
    const draft = createDraft(project(), data());
    const automatic = automaticPlacements(draft.images);
    ensureManual(draft);
    expect(draft.placements).toEqual(automatic);
    expect(draft.rows).toBe(Math.max(...Object.values(automatic as Record<string, { row: number }>).map((p) => p.row)));
  });

  it('keyboard moves and resizes, refusing collisions', () => {
    const draft = createDraft(project(), data());
    ensureManual(draft);
    draft.placements = { b: { column: 1, span: 4, row: 1 }, c: { column: 5, span: 4, row: 1 } };
    draft.rows = 1;
    expect(nudge(draft, 'b', 'ArrowRight', false)).toBe(false);
    expect(nudge(draft, 'b', 'ArrowDown', false)).toBe('Asset verschoben: Spalte 1, Breite 4, Zeile 2.');
    expect(nudge(draft, 'c', 'ArrowRight', true)).toBeTruthy();
    expect(draft.placements.c.span).toBe(5);
    expect(draft.dirty).toBe(true);
  });
});

describe('rows', () => {
  const manual = () => {
    const draft = createDraft(project(), data());
    ensureManual(draft);
    draft.placements = { b: { column: 1, span: 6, row: 1 }, c: { column: 1, span: 6, row: 2 } };
    draft.texts = { 'text-1': { column: 7, span: 6, row: 2, text: 'Hi' } };
    draft.rows = 2;
    return draft;
  };

  it('insertion shifts later elements once and keeps a bottom empty row', () => {
    const draft = manual();
    insertRow(draft, 2);
    expect(draft.placements.c.row).toBe(3);
    expect(draft.texts['text-1'].row).toBe(3);
    expect(draft.rows).toBe(3);
    insertRow(draft, 4);
    expect(draft.rows).toBe(4);
    expect(compositionPayload(draft).rows).toBe(4);
  });

  it('only empty rows can be removed', () => {
    const draft = manual();
    expect(removeRow(draft, 1)).toBeNull();
    insertRow(draft, 2);
    expect(removeRow(draft, 2)).toBe('Leere Zeile 2 entfernt.');
    expect(draft.placements.c.row).toBe(2);
  });

  it('moving a row moves its assets and text together', () => {
    const draft = manual();
    expect(moveRow(draft, 2, 1)).toBe('Zeile 2 an Position 1 verschoben.');
    expect(draft.placements.c.row).toBe(1);
    expect(draft.texts['text-1'].row).toBe(1);
    expect(draft.placements.b.row).toBe(2);
  });

  it('empty-column selection respects occupied cells and the grid edge', () => {
    const draft = manual();
    expect(freeColumns(draft, 1)).toEqual([7, 8, 9, 10, 11, 12]);
    expect(selectEmptyCell(draft, 1, 3)).toBe(false);
    expect(selectEmptyCell(draft, 1, 11)).toBe(true);
    expect(draft.empty).toEqual({ row: 1, column: 11, span: 2 });
  });
});

describe('selection tools', () => {
  it('swapping an asset exchanges geometry with an already placed one', () => {
    const draft = createDraft(project(), data());
    ensureManual(draft);
    draft.placements = { b: { column: 1, span: 4, row: 1 }, c: { column: 5, span: 8, row: 1 } };
    draft.selected = 'b';
    expect(applyAsset(draft, selectionTarget(draft)!, 'c')).toBe(true);
    expect(draft.placements).toEqual({ c: { column: 1, span: 4, row: 1 }, b: { column: 5, span: 8, row: 1 } });
  });

  it('the hero swaps into the old slot, can be removed and restored', () => {
    const draft = createDraft(project(), data());
    ensureManual(draft);
    const slot = { ...draft.placements.c };
    changeHero(draft, 'c');
    expect(draft.hero?.id).toBe('c');
    expect(draft.placements.a).toEqual({ column: slot.column, span: slot.span, row: slot.row });
    draft.selected = 'hero';
    expect(removeSelection(draft)).toBe(true);
    expect(draft.hero).toBeNull();
    expect(compositionPayload(draft)).toMatchObject({ hero_hidden: true, hero_id: 'c' });
    expect(applyAsset(draft, { kind: 'hero', id: '' }, 'c')).toBe(true);
    expect(draft.heroHidden).toBe(false);
  });

  it('text is plain, added only in empty columns, edited in place and removed through the selection', () => {
    const draft = createDraft(project(), data());
    ensureManual(draft);
    draft.placements = {};
    draft.rows = 1;
    selectEmptyCell(draft, 1, 1);
    expect(applyText(draft, selectionTarget(draft)!, '  ')).toBe('Bitte gib einen Text ein.');
    expect(applyText(draft, selectionTarget(draft)!, '<b>Hi</b>', () => 'text-1')).toBeNull();
    expect(draft.texts['text-1']).toEqual({ column: 1, span: 4, row: 1, text: '<b>Hi</b>' });
    draft.selected = 'text-1';
    expect(applyText(draft, selectionTarget(draft)!, 'Edited')).toBeNull();
    expect(draft.texts['text-1'].text).toBe('Edited');
    removeSelection(draft);
    expect(draft.texts).toEqual({});
    expect(draft.empty).toEqual({ column: 1, span: 4, row: 1 });
  });

  it('a project without published assets has no hero and nothing to place', () => {
    const draft = createDraft(project(), fixture({ images: [asset('x', { published: 0 })] }));
    expect(draft.hero).toBeNull();
    expect(draft.visible).toEqual([]);
  });
});

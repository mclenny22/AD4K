import { useEffect, useMemo, useState } from 'react';
import { BadgeList, Button, Card, Checkbox, ChipGroup, EmptyState, Field, Fieldset, Media, PageHeader, Select, TextInput, useToast } from '../../components';
import { plural, projectNames, tagNames } from '../../lib/format';
import { useStore } from '../../store';
import { buildPortfolioDocument, exportFilteredImages, exportProjectImages } from './portfolio';
import './export.css';

export function ExportView() {
  const { data } = useStore();
  const notify = useToast();
  const [focus, setFocus] = useState('');
  const [project, setProject] = useState('');
  const [tags, setTags] = useState<Set<string>>(new Set());
  const [selected, setSelected] = useState<Set<string>>(new Set());

  // A deleted project resets the filter; deleted tags leave the category filter.
  useEffect(() => { if (project && !data.projects.some((item) => item.id === project)) setProject(''); }, [data.projects, project]);
  useEffect(() => {
    const ids = new Set(data.tags.map((tag) => tag.id));
    setTags((current) => ([...current].every((id) => ids.has(id)) ? current : new Set([...current].filter((id) => ids.has(id)))));
  }, [data.tags]);

  const projectImages = useMemo(() => exportProjectImages(data, project), [data, project]);
  // Switching projects prunes choices outside it; category changes keep them.
  useEffect(() => {
    const eligible = new Set(projectImages.map((image) => image.id));
    setSelected((current) => ([...current].every((id) => eligible.has(id)) ? current : new Set([...current].filter((id) => eligible.has(id)))));
  }, [projectImages]);

  const images = useMemo(() => exportFilteredImages(data, { project, tags }), [data, project, tags]);
  const counts = new Map(data.tags.map((tag) => [tag.id, projectImages.filter((image) => image.tag_ids.includes(tag.id)).length]));
  const chosen = projectImages.filter((image) => selected.has(image.id));

  const toggle = (id: string, on: boolean) => setSelected((current) => { const next = new Set(current); if (on) next.add(id); else next.delete(id); return next; });

  const createPdf = () => {
    if (!chosen.length) return;
    const preview = window.open('', '_blank');
    if (!preview) { notify('Erlaube Pop-ups, um das Portfolio-PDF zu erstellen'); return; }
    preview.document.open();
    preview.document.write(buildPortfolioDocument(data, chosen, { project, tags }, focus));
    preview.document.close();
    preview.opener = null;
  };

  return (
    <>
      <PageHeader
        eyebrow="Portfolio für Kunden"
        title="Portfolio-Export"
        description={<>Der Druckexport enthält nur Bilder; MP4-Videos werden hier nicht aufgeführt.<br />Filtere das Archiv nach Projekt und Kategorien, wähle die gewünschten Arbeiten aus und erstelle ein nach Projekten gegliedertes PDF im A4-Querformat.</>}
        actions={<Button variant="primary" icon="export" disabled={!chosen.length} onClick={createPdf}>Portfolio-PDF erstellen</Button>}
      />
      <Card className="export-config">
        <div className="export-config__fields">
          <Field label="Schwerpunkt der Auswahl" description="Auf dem Titelblatt steht „Eine Auswahl unserer Arbeiten im Bereich [Schwerpunkt].“">
            {({ id, describedBy }) => <TextInput id={id} aria-describedby={describedBy} maxLength={120} placeholder="z. B. Grafikdesign" value={focus} onChange={(event) => setFocus(event.target.value)} />}
          </Field>
          <Field label="Nach Projekt filtern" description="Wähle darunter die Bilder für den Export aus. Beim Projektwechsel bleiben nur Bilder des gewählten Projekts ausgewählt.">
            {({ id, describedBy }) => (
              <Select id={id} aria-describedby={describedBy} value={project} onChange={(event) => setProject(event.target.value)}>
                <option value="">Alle Projekte</option>
                {data.projects.map((item) => <option key={item.id} value={item.id}>{item.title}</option>)}
              </Select>
            )}
          </Field>
        </div>
        <Fieldset legend="Nach Kategorie filtern" description="Bei mehreren Kategorien werden Bilder angezeigt, die mindestens einer ausgewählten Kategorie entsprechen.">
          <ChipGroup
            options={data.tags.map((tag) => ({ id: tag.id, label: tag.name, count: counts.get(tag.id) }))}
            selected={tags}
            onToggle={(id, on) => setTags((current) => { const next = new Set(current); if (on) next.add(id); else next.delete(id); return next; })}
            empty="Keine Kategorien verfügbar."
          />
        </Fieldset>
      </Card>

      <div className="ax-toolbar">
        <p className="export-summary" role="status">{plural(chosen.length, 'Bild', 'Bilder')} ausgewählt</p>
        <div className="ax-toolbar__group">
          <Button disabled={!images.length || images.every((image) => selected.has(image.id))} onClick={() => setSelected((current) => new Set([...current, ...images.map((image) => image.id)]))}>Alle angezeigten Bilder auswählen</Button>
          <Button disabled={!chosen.length} onClick={() => setSelected(new Set())}>Auswahl aufheben</Button>
        </div>
      </div>

      <div className="ax-table-shell">
        <table className="ax-table export-table">
          <thead><tr><th className="col-select"><span className="sr-only">Auswählen</span></th><th className="col-thumb">Vorschau</th><th>Name</th><th>Kategorien</th><th>Projekt</th></tr></thead>
          <tbody>
            {images.length ? images.map((image) => (
              <tr key={image.id} data-selected={selected.has(image.id) || undefined}>
                <td><Checkbox aria-label={`Auswählen: ${image.original_name}`} checked={selected.has(image.id)} onChange={(event) => toggle(image.id, event.target.checked)} /></td>
                <td><Media media={image} className="ax-thumb" /></td>
                <td><span className="ax-cell-title">{image.original_name}</span><span className="ax-cell-subtitle">{image.alt_text || 'Kein Alternativtext'}</span></td>
                <td><BadgeList items={tagNames(data, image)} empty="Keine Kategorien" /></td>
                <td>{projectNames(data, image).join(', ') || <span className="text-secondary">Kein Projekt</span>}</td>
              </tr>
            )) : <tr><td colSpan={5}><EmptyState title="Keine Ergebnisse" text="Ändere den Projekt- oder Kategoriefilter." /></td></tr>}
          </tbody>
        </table>
        <div className="ax-table__footer">{plural(images.length, 'Eintrag', 'Einträge')}</div>
      </div>
    </>
  );
}

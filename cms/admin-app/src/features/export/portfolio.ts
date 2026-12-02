import { isVideo, tagNames } from '../../lib/format';
import type { AdminData, Asset, Project } from '../../types';

export interface ExportState { project: string; tags: ReadonlySet<string> }

/** Still images in the chosen project (or all projects). MP4s never print. */
export function exportProjectImages(data: AdminData, project: string): Asset[] {
  return data.images.filter((image) => !isVideo(image) && (!project || image.project_ids.includes(project)));
}

/** Category filter: an image matches when it has at least one chosen category. */
export function exportFilteredImages(data: AdminData, state: ExportState): Asset[] {
  const images = exportProjectImages(data, state.project);
  return state.tags.size ? images.filter((image) => image.tag_ids.some((id) => state.tags.has(id))) : images;
}

const escapeHtml = (value: unknown) => String(value).replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;').replaceAll("'", '&#039;');

export function safeFileName(value: string): string {
  return String(value || 'portfolio').normalize('NFKD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '') || 'portfolio';
}

const chunk = <T,>(items: T[], size: number) => Array.from({ length: Math.ceil(items.length / size) }, (_, index) => items.slice(index * size, (index + 1) * size));

/** Groups images by project in CMS order; a shared image follows the selected project. */
export function groupedExportImages(data: AdminData, images: Asset[], selectedProject: string): { project: Project | null; images: Asset[] }[] {
  const groups = new Map<string, Asset[]>();
  images.forEach((image) => {
    const projectId = (selectedProject && image.project_ids.includes(selectedProject) ? selectedProject : image.project_ids[0]) || '__unassigned';
    if (!groups.has(projectId)) groups.set(projectId, []);
    groups.get(projectId)!.push(image);
  });
  const order = new Map(data.projects.map((project, index) => [project.id, index]));
  return [...groups.entries()]
    .sort(([a], [b]) => (order.get(a) ?? Number.MAX_SAFE_INTEGER) - (order.get(b) ?? Number.MAX_SAFE_INTEGER))
    .map(([projectId, projectImages]) => ({ project: projectId === '__unassigned' ? null : data.projects.find((project) => project.id === projectId) ?? null, images: projectImages }));
}

/** The print-optimized A4 landscape document: a cover and up to five images per project page. */
export function buildPortfolioDocument(data: AdminData, images: Asset[], state: ExportState, focus: string, origin = location.origin): string {
  const chosenCategories = [...state.tags].map((id) => data.tags.find((tag) => tag.id === id)?.name).filter(Boolean);
  const selectionFocus = focus.trim() || chosenCategories.join(' und ') || 'Kreation';
  const studio = data.settings;
  const clients = String(studio.clients || '').split('\n').map((client) => client.trim()).filter(Boolean);
  const categories = [...new Set(images.flatMap((image) => tagNames(data, image)))];
  const date = new Intl.DateTimeFormat('de-DE', { year: 'numeric', month: 'long' }).format(new Date());
  let pageNumber = 0;
  const pages = groupedExportImages(data, images, state.project).flatMap(({ project, images: projectImages }) => {
    const projectTitle = project?.title || 'Freie Arbeiten';
    const projectDescription = project?.description || 'Ausgewählte Arbeiten ohne Projektzuordnung.';
    const projectClient = project?.client || 'AD4K Studio-Auswahl';
    const projectCategories = [...new Set(projectImages.flatMap((image) => tagNames(data, image)))];
    return chunk(projectImages, 5).map((batch, batchIndex) => {
      pageNumber += 1;
      const tiles = batch.map((image) => `<figure class="project-tile"><img src="${escapeHtml(new URL(image.url, origin).href)}" alt="${escapeHtml(image.alt_text || image.original_name)}" /></figure>`).join('');
      return `<article class="portfolio-page project-page">
        <aside class="project-copy">
          <div><p class="project-index">${String(pageNumber).padStart(2, '0')} / ${escapeHtml(projectClient)}</p><h2>${escapeHtml(projectTitle)}${batchIndex ? ' <small>(Fortsetzung)</small>' : ''}</h2><p class="project-description">${escapeHtml(projectDescription)}</p></div>
          <p class="project-meta">${escapeHtml(projectCategories.join(' / ') || 'Ausgewählte Arbeiten')}<br />${projectImages.length} ${projectImages.length === 1 ? 'Bild' : 'Bilder'}</p>
        </aside>
        <div class="project-grid grid-count-${batch.length}">${tiles}</div>
      </article>`;
    });
  }).join('');

  return `<!doctype html>
<html lang="de"><head><meta charset="utf-8" /><meta name="viewport" content="width=device-width,initial-scale=1" />
<title>AD4K - ${escapeHtml(safeFileName(selectionFocus))} portfolio</title>
<style>
  :root { color-scheme: light; font-family: Arial, Helvetica, sans-serif; color: #111; background: #d7d7d2; }
  * { box-sizing: border-box; }
  figure { margin: 0; }
  html, body { margin: 0; }
  body { padding: 18px; }
  .print-toolbar { position: sticky; z-index: 10; top: 12px; display: flex; justify-content: space-between; align-items: center; width: min(100%, 1120px); min-height: 48px; margin: 0 auto 18px; padding: 8px 10px 8px 16px; background: #111; color: #fff; font-size: 12px; }
  .print-toolbar button { min-height: 32px; padding: 0 14px; border: 1px solid #fff; background: #fff; color: #111; cursor: pointer; }
  .portfolio-page { width: min(100%, 1120px); aspect-ratio: 297 / 210; margin: 0 auto 18px; overflow: hidden; background: #f7f7f3; box-shadow: 0 2px 22px rgba(0,0,0,.12); }
  .cover-page { display: grid; grid-template-rows: 1fr auto; padding: 7.5%; }
  .cover-main { align-self: center; }
  .cover-we-are, .project-index, .project-meta { margin: 0; font-size: 10px; letter-spacing: .08em; text-transform: uppercase; }
  .cover-we-are { margin-bottom: 4px; }
  .cover-main h1 { margin: 0; font-size: clamp(92px, 15vw, 210px); font-weight: 400; letter-spacing: -.075em; line-height: .78; }
  .cover-selection { max-width: 720px; margin: 36px 0 0; font-size: clamp(20px, 2.2vw, 34px); line-height: 1.25; }
  .cover-selection strong { font-weight: 400; text-decoration: underline; text-decoration-thickness: 1px; text-underline-offset: .12em; }
  .cover-footer { display: grid; grid-template-columns: 1fr 1fr; gap: 36px; padding-top: 18px; border-top: 1px solid #bbb; }
  .cover-footer h2 { margin: 0 0 9px; font-size: 10px; font-weight: 400; letter-spacing: .08em; text-transform: uppercase; }
  .cover-footer p { max-width: 460px; margin: 0; font-size: 12px; line-height: 1.5; }
  .project-page { display: grid; grid-template-columns: 26% minmax(0, 1fr); gap: 4%; padding: 4%; }
  .project-copy { display: flex; min-width: 0; flex-direction: column; justify-content: space-between; padding-right: 8%; border-right: 1px solid #bbb; }
  .project-copy h2 { margin: 14px 0 0; font-size: clamp(28px, 3.2vw, 48px); font-weight: 400; letter-spacing: -.045em; line-height: .96; overflow-wrap: anywhere; }
  .project-copy h2 small { display: block; margin-top: 8px; color: #686863; font-size: 10px; font-weight: 400; letter-spacing: .08em; text-transform: uppercase; }
  .project-description { margin: 24px 0 0; color: #4f4f4b; font-size: 13px; line-height: 1.55; }
  .project-meta { color: #686863; line-height: 1.6; }
  .project-grid { display: grid; min-width: 0; min-height: 0; gap: 9px; }
  .project-tile { display: grid; min-width: 0; min-height: 0; overflow: hidden; place-items: center; background: #e7e7e2; }
  .project-tile img { display: block; width: 100%; height: 100%; object-fit: contain; }
  .grid-count-1 { grid-template: 1fr / 1fr; }
  .grid-count-2 { grid-template: 1fr / repeat(2, minmax(0, 1fr)); }
  .grid-count-3 { grid-template: repeat(2, minmax(0, 1fr)) / minmax(0, 1.45fr) minmax(0, 1fr); }
  .grid-count-3 .project-tile:first-child { grid-row: 1 / 3; }
  .grid-count-4, .grid-count-5 { grid-template: repeat(2, minmax(0, 1fr)) / minmax(0, 1.45fr) repeat(2, minmax(0, 1fr)); }
  .grid-count-4 .project-tile:first-child, .grid-count-5 .project-tile:first-child { grid-row: 1 / 3; }
  .grid-count-4 .project-tile:nth-child(4) { grid-column: 2 / 4; }
  @page { size: A4 landscape; margin: 0; }
  @media print {
    html, body { background: #fff; }
    body { padding: 0; }
    .print-toolbar { display: none; }
    .portfolio-page { width: 297mm; height: 210mm; margin: 0; break-after: page; box-shadow: none; }
    .portfolio-page:last-child { break-after: auto; }
    .cover-main h1 { font-size: 48mm; }
    .cover-selection { font-size: 8mm; }
    .project-copy h2 { font-size: 11mm; }
  }
</style></head><body>
  <div class="print-toolbar"><span>Wähle im Druckdialog „Als PDF speichern“.</span><button type="button" onclick="window.print()">Drucken / PDF speichern</button></div>
  <section class="portfolio-page cover-page">
    <div class="cover-main"><p class="cover-we-are">Wir sind</p><h1>AD4K</h1><p class="cover-selection">Eine Auswahl unserer Arbeiten im Bereich <strong>${escapeHtml(selectionFocus)}</strong>.</p></div>
    <div class="cover-footer"><div><h2>${escapeHtml(studio.eyebrow || 'Über das Studio')}</h2><p>${escapeHtml(studio.about || 'AD4K ist ein unabhängiges Kreativstudio.')}</p></div><div><h2>Ausgewählte Kunden</h2><p>${escapeHtml(clients.join(' / ') || 'AD4K Studio-Portfolio')}<br />${escapeHtml(categories.join(' / ') || 'Ausgewählte Arbeiten')} / ${escapeHtml(date)}</p></div></div>
  </section>
  ${pages}
<script>
  Promise.all(Array.from(document.images).map((image) => image.complete ? Promise.resolve() : new Promise((resolve) => { image.addEventListener("load", resolve, { once: true }); image.addEventListener("error", resolve, { once: true }); })))
    .then(() => document.fonts?.ready)
    .then(() => setTimeout(() => window.print(), 180));
</script></body></html>`;
}

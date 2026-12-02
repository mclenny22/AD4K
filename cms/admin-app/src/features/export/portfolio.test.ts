import { describe, expect, it } from 'vitest';
import { fixture } from '../../test/fixtures';
import { buildPortfolioDocument, exportFilteredImages, exportProjectImages, groupedExportImages, safeFileName } from './portfolio';

describe('portfolio export', () => {
  it('scopes to the chosen project and never includes MP4 videos', () => {
    const data = fixture();
    expect(exportProjectImages(data, '').map((image) => image.id)).not.toContain('v');
    expect(exportProjectImages(data, 'p2').map((image) => image.id)).toEqual(['d']);
  });

  it('matches any chosen category (OR)', () => {
    const ids = exportFilteredImages(fixture(), { project: '', tags: new Set(['t1', 't2']) }).map((image) => image.id);
    expect(ids).toEqual(['a', 'b', 'c']);
  });

  it('groups a shared image under the selected project, otherwise its first project', () => {
    const data = fixture();
    const shared = data.images.filter((image) => image.id === 'd');
    expect(groupedExportImages(data, shared, 'p2')[0].project?.id).toBe('p2');
    expect(groupedExportImages(data, shared, '')[0].project?.id).toBe('p1');
  });

  it('builds a cover and escaped project pages with at most five images each', () => {
    const data = fixture();
    data.projects[0].title = 'A <script>';
    const images = Array.from({ length: 6 }, (_, index) => ({ ...data.images[0], id: `i${index}` }));
    const html = buildPortfolioDocument(data, images, { project: '', tags: new Set() }, 'Grafik', 'https://example.test');
    expect(html).toContain('Eine Auswahl unserer Arbeiten im Bereich <strong>Grafik</strong>');
    expect(html).toContain('A &lt;script&gt;');
    expect(html.match(/class="portfolio-page project-page"/g)).toHaveLength(2);
    expect(html).toContain('(Fortsetzung)');
    expect(html).toContain('https://example.test/uploads/a.jpg');
  });

  it('makes safe file names', () => {
    expect(safeFileName('Grafik & Räume!')).toBe('grafik-raume');
  });
});

import type { AdminData, Asset } from '../types';

export function formatDate(value?: string): string {
  if (!value) return '—';
  const date = new Date(`${value.replace(' ', 'T')}Z`);
  return Number.isNaN(date.valueOf()) ? value : new Intl.DateTimeFormat('de-DE', { dateStyle: 'medium' }).format(date);
}

/** "1 Asset" / "3 Assets". */
export function plural(count: number, one: string, many: string): string {
  return `${count} ${count === 1 ? one : many}`;
}

export const isVideo = (media?: { mime_type?: string | null } | null) => media?.mime_type === 'video/mp4';

export const isPublic = (image: Asset) => Boolean(image.published) && !image.archived && Boolean(image.url);

export function tagNames(data: AdminData, image: Asset): string[] {
  return image.tag_ids.map((id) => data.tags.find((tag) => tag.id === id)?.name).filter((name): name is string => Boolean(name));
}

export function projectNames(data: AdminData, image: Asset): string[] {
  return image.project_ids.map((id) => data.projects.find((project) => project.id === id)?.title).filter((title): title is string => Boolean(title));
}

export function sameSelection(ids: string[], current: string[]): boolean {
  return ids.length === current.length && ids.every((id) => current.includes(id));
}

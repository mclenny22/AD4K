export interface Asset {
  id: string;
  url: string;
  original_name: string;
  alt_text: string | null;
  mime_type?: string | null;
  aspect_ratio: number;
  tag_ids: string[];
  project_ids: string[];
  created_at?: string;
  published: number | boolean;
  archived: number | boolean;
}

export interface Tag {
  id: string;
  name: string;
}

export interface Project {
  id: string;
  slug?: string;
  title: string;
  client?: string | null;
  description?: string | null;
  sort_order: number;
  published: number | boolean;
  thumbnail_id?: string;
}

export type Settings = Record<string, string>;

export interface AdminData {
  projects: Project[];
  images: Asset[];
  tags: Tag[];
  settings: Settings;
}

export type View = 'library' | 'projects' | 'portfolio-export' | 'studio' | 'project-editor';

import type { ReactNode } from 'react';
import { isVideo } from '../lib/format';

/** Astryx Badge (neutral gray, green, accent), optionally with a status dot. */
export function Badge({ variant = 'neutral', dot, children }: { variant?: 'neutral' | 'green' | 'accent'; dot?: boolean; children: ReactNode }) {
  return <span className={`ax-badge${variant === 'neutral' ? '' : ` ax-badge--${variant}`}${dot ? ' ax-badge--dot' : ''}`}><span>{children}</span></span>;
}

export function BadgeList({ items, empty }: { items: string[]; empty: ReactNode }) {
  if (!items.length) return <span className="text-secondary">{empty}</span>;
  return <span className="ax-badges">{items.map((item) => <Badge key={item}>{item}</Badge>)}</span>;
}

export function StatusBadge({ published }: { published: boolean }) {
  return <Badge variant={published ? 'green' : 'neutral'} dot>{published ? 'Veröffentlicht' : 'Nicht veröffentlicht'}</Badge>;
}

export function PageHeader({ eyebrow, title, description, actions, children }: {
  eyebrow?: ReactNode; title: ReactNode; description?: ReactNode; actions?: ReactNode; children?: ReactNode;
}) {
  return (
    <header className="ax-page-header">
      <div>
        {eyebrow && <p className="ax-page-header__eyebrow">{eyebrow}</p>}
        <h1 className="ax-page-header__title">{title}</h1>
        {description && <p className="ax-page-header__description">{description}</p>}
        {children}
      </div>
      {actions && <div className="ax-page-header__actions">{actions}</div>}
    </header>
  );
}

export function EmptyState({ title, text, action, compact }: { title?: ReactNode; text: ReactNode; action?: ReactNode; compact?: boolean }) {
  return (
    <div className={`ax-empty${compact ? ' ax-empty--compact' : ''}`}>
      {title && <h2 className="ax-empty__title">{title}</h2>}
      <p className="ax-empty__text">{text}</p>
      {action}
    </div>
  );
}

export function Card({ className = '', children, as: Tag = 'div', ...rest }: { className?: string; children: ReactNode; as?: 'div' | 'form' | 'section' } & Record<string, unknown>) {
  return <Tag className={`ax-card ${className}`.trim()} {...rest}>{children}</Tag>;
}

interface MediaProps { media: { url: string; mime_type?: string | null; original_name?: string; alt_text?: string | null }; className?: string; label?: string; controls?: boolean }

/** An image or a paused, muted MP4 preview. */
export function Media({ media, className, label, controls = false }: MediaProps) {
  const name = label ?? (media.alt_text || media.original_name || '');
  if (isVideo(media)) return <video className={className} src={media.url} muted playsInline preload="metadata" controls={controls} aria-label={name || 'Video-Vorschau'} draggable={false} />;
  return <img className={className} src={media.url} alt={label ?? ''} loading="lazy" draggable={false} />;
}

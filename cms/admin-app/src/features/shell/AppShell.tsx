import { useEffect, useRef, useState } from 'react';
import { AdminLogo, Icon, type IconName } from '../../components';
import { ExportView } from '../export/ExportView';
import { LibraryView } from '../library/LibraryView';
import { ProjectEditor } from '../editor/ProjectEditor';
import { ProjectsView } from '../projects/ProjectsView';
import { StudioView } from '../studio/StudioView';
import type { Project } from '../../types';
import './shell.css';

type Tab = 'library' | 'projects' | 'portfolio-export' | 'studio';
const TABS: { id: Tab; label: string; icon: IconName; hash: string }[] = [
  { id: 'library', label: 'Alle Assets', icon: 'assets', hash: '#assets' },
  { id: 'projects', label: 'Projekte', icon: 'projects', hash: '#projects' },
  { id: 'portfolio-export', label: 'Portfolio-Export', icon: 'export', hash: '#export' },
  { id: 'studio', label: 'Studio-Informationen', icon: 'studio', hash: '#studio' },
];
const tabFromHash = () => TABS.find((tab) => tab.hash === location.hash)?.id ?? 'library';

/** Side navigation beside a raised content surface; a sticky top bar below 901px. */
export function AppShell({ onLogout }: { onLogout: () => void }) {
  const [tab, setTab] = useState<Tab>(tabFromHash);
  // undefined: editor closed; null: new project; Project: editing.
  const [editing, setEditing] = useState<Project | null | undefined>(undefined);
  const [editorKey, setEditorKey] = useState(0);
  const returnTo = useRef<{ scroll: number; focus: Element | null; id?: string }>({ scroll: 0, focus: null });
  const navRef = useRef<HTMLElement>(null);

  useEffect(() => {
    const onHash = () => { setEditing(undefined); setTab(tabFromHash()); };
    window.addEventListener('hashchange', onHash);
    return () => window.removeEventListener('hashchange', onHash);
  }, []);

  const select = (next: Tab) => {
    setEditing(undefined);
    setTab(next);
    const hash = TABS.find((item) => item.id === next)!.hash;
    if (location.hash !== hash) history.replaceState(null, '', hash);
  };

  const openProject = (project: Project | null) => {
    returnTo.current = { scroll: window.scrollY || 0, focus: document.activeElement, id: project?.id };
    setTab('projects');
    setEditing(project);
    setEditorKey((key) => key + 1);
    window.scrollTo?.({ top: 0, behavior: 'instant' });
  };

  const closeProject = () => {
    setEditing(undefined);
    const { scroll, focus, id } = returnTo.current;
    requestAnimationFrame(() => {
      window.scrollTo?.({ top: scroll, behavior: 'instant' });
      const fallback = (id && document.querySelector<HTMLElement>(`[data-edit-project="${CSS.escape(id)}"]`)) || document.querySelector<HTMLElement>('[data-add-project]');
      ((focus as HTMLElement | null)?.isConnected ? (focus as HTMLElement) : fallback)?.focus({ preventScroll: true });
    });
  };

  const editorOpen = editing !== undefined;
  return (
    <div className="admin-shell">
      <header className="admin-nav" ref={navRef}>
        <a className="admin-nav__brand" href="/" target="_blank" rel="noreferrer">
          <AdminLogo className="admin-nav__logo" />
          <span className="sr-only">AD4K Archiv – Website öffnen</span>
        </a>
        <nav className="admin-nav__tabs" aria-label="Verwaltungsbereiche">
          {TABS.map((item) => (
            <a key={item.id} href={item.hash} className="admin-nav__item" aria-current={tab === item.id ? 'page' : undefined}
              onClick={(event) => { event.preventDefault(); select(item.id); }}>
              <Icon name={item.icon} /><span>{item.label}</span>
            </a>
          ))}
        </nav>
        <div className="admin-nav__account">
          <a className="admin-nav__item admin-nav__site" href="/" target="_blank" rel="noreferrer"><Icon name="external" /><span>Website öffnen</span></a>
          <button className="admin-nav__item" type="button" onClick={() => { setEditing(undefined); onLogout(); }}><Icon name="logout" /><span>Abmelden</span></button>
        </div>
      </header>

      <main className="admin-main">
        <section hidden={tab !== 'library' || editorOpen}><LibraryView active={tab === 'library' && !editorOpen} /></section>
        <section hidden={tab !== 'projects' || editorOpen}><ProjectsView onOpen={openProject} /></section>
        <section hidden={tab !== 'portfolio-export' || editorOpen}><ExportView /></section>
        <section hidden={tab !== 'studio' || editorOpen}><StudioView /></section>
        {editorOpen && <ProjectEditor key={editorKey} project={editing} navRef={navRef} onClose={closeProject} />}
      </main>
    </div>
  );
}

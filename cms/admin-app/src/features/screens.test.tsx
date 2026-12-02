import { describe, expect, it, vi } from 'vitest';
import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { useState, type ReactNode } from 'react';
import { MultiCombobox, ToastProvider } from '../components';
import { StoreProvider } from '../store';
import { fixture, mockFetch } from '../test/fixtures';
import type { AdminData } from '../types';
import { LibraryView } from './library/LibraryView';
import { ProjectsView } from './projects/ProjectsView';

vi.mock('../lib/media', async (original) => ({
  ...(await original<typeof import('../lib/media')>()),
  fileDimensions: async () => 1.5,
  mediaDimensions: async () => 1.5,
}));

function wrap(children: ReactNode, data: AdminData = fixture()) {
  return render(<ToastProvider><StoreProvider initial={data}>{children}</StoreProvider></ToastProvider>);
}
const bootstrap = (data: AdminData) => (url: string) => (url === '/api/admin/bootstrap' ? data : {});

describe('MultiCombobox', () => {
  function Harness() {
    const [selected, setSelected] = useState<string[]>(['p1']);
    return <MultiCombobox label="Projekt" options={[{ id: 'p1', label: 'Project One' }, { id: 'p2', label: 'Project Two' }]} selected={selected} onChange={setSelected} noneLabel="Kein Projekt" searchPlaceholder="Projekt suchen…" emptyText="Kein Projekt gefunden." />;
  }

  it('filters, selects with the keyboard, clears and returns focus on Escape', () => {
    render(<Harness />);
    const trigger = screen.getByRole('button', { name: /Projekt/ });
    fireEvent.click(trigger);
    const search = screen.getByRole('combobox');
    expect(search).toHaveFocus();
    fireEvent.change(search, { target: { value: 'two' } });
    expect(screen.getAllByRole('option').map((option) => option.textContent)).toEqual(['Project Two']);
    fireEvent.keyDown(search, { key: 'Enter' });
    expect(trigger).toHaveTextContent('Project One, Project Two');
    fireEvent.change(search, { target: { value: '' } });
    fireEvent.click(screen.getByRole('option', { name: 'Kein Projekt' }));
    expect(trigger).toHaveTextContent('Kein Projekt');
    fireEvent.keyDown(search, { key: 'Escape' });
    expect(screen.queryByRole('listbox')).toBeNull();
    expect(trigger).toHaveFocus();
  });
});

describe('Projekte', () => {
  it('the status menu saves only the visibility', async () => {
    const calls = mockFetch(() => ({}));
    wrap(<ProjectsView onOpen={() => {}} />);
    fireEvent.click(screen.getByRole('button', { name: 'Status von Project Two: Nicht veröffentlicht' }));
    const menu = screen.getByRole('menu', { name: 'Projektstatus' });
    expect(within(menu).getByRole('menuitemradio', { name: 'Nicht veröffentlicht' })).toHaveFocus();
    fireEvent.click(within(menu).getByRole('menuitemradio', { name: 'Veröffentlicht' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Status von Project Two: Veröffentlicht' })).toBeInTheDocument());
    expect(calls).toHaveLength(1);
    expect(calls[0].body).toEqual({ id: 'p2', slug: 'two', title: 'Project Two', client: '', description: '', sort_order: 10, published: true });
  });

  it('keyboard reordering saves all positions together and restores the order on failure', async () => {
    const data = fixture();
    const calls = mockFetch((url) => { if (url === '/api/projects/reorder') throw new Error('Veraltet'); return data; });
    wrap(<ProjectsView onOpen={() => {}} />, data);
    const handle = screen.getByRole('button', { name: 'Project One verschieben, Position 1 von 2' });
    handle.focus();
    fireEvent.keyDown(handle, { key: 'ArrowDown' });
    await waitFor(() => expect(calls.some((call) => call.url === '/api/admin/bootstrap')).toBe(true));
    expect(calls[0].body).toEqual({ project_ids: ['p2', 'p1'] });
    await waitFor(() => expect(screen.getAllByRole('button', { name: /verschieben/ })[0]).toHaveAccessibleName('Project One verschieben, Position 1 von 2'));
    expect(await screen.findByText('Veraltet')).toBeInTheDocument();
  });
});

describe('Alle Assets', () => {
  it('relation cells on a selected row edit the whole selection and save each toggle at once', async () => {
    const calls = mockFetch(() => ({}));
    wrap(<LibraryView active />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'a.jpg auswählen' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'b.jpg auswählen' }));
    const row = screen.getByRole('checkbox', { name: 'a.jpg auswählen' }).closest('tr')!;
    fireEvent.click(row.querySelector<HTMLElement>('[data-relation-field="tag_ids"]')!);
    const dialog = screen.getByRole('dialog', { name: 'Tags für 2 Assets' });
    const web = within(dialog).getByRole('checkbox', { name: 'Web' }) as HTMLInputElement;
    expect(web.indeterminate).toBe(true);
    fireEvent.click(web);
    await waitFor(() => expect(calls).toHaveLength(1));
    expect(calls[0]).toMatchObject({ url: '/api/images/batch', body: { ids: ['a', 'b'], changes: { add_tag_ids: ['t2'], remove_tag_ids: [] } } });
    await waitFor(() => expect(within(dialog).getByRole('checkbox', { name: 'Web' })).toBeChecked());
  });

  it('saving an asset always publishes it, including an archived one', async () => {
    const data = fixture();
    data.images[0] = { ...data.images[0], archived: 1, published: 0 };
    const calls = mockFetch(bootstrap(data));
    wrap(<LibraryView active />, data);
    fireEvent.click(screen.getByText('a.jpg'));
    fireEvent.click(await screen.findByRole('button', { name: 'Asset speichern' }));
    await waitFor(() => expect(calls.some((call) => call.url === '/api/images/a')).toBe(true));
    expect(calls.find((call) => call.url === '/api/images/a')!.body).toMatchObject({ published: true, archived: false, project_ids: ['p1'], tag_names: 'Branding' });
  });

  it('multi-upload sends one request per file and retries only the files not yet uploaded', async () => {
    const data = fixture();
    let posts = 0;
    const calls = mockFetch((url) => {
      if (url === '/api/images' && ++posts === 2) throw new Error('Netzwerkfehler');
      return url === '/api/admin/bootstrap' ? data : {};
    });
    URL.createObjectURL = () => 'blob:preview';
    URL.revokeObjectURL = () => {};
    const { container } = wrap(<LibraryView active />, data);
    fireEvent.click(screen.getAllByRole('button', { name: 'Asset hinzufügen' })[0]);
    const files = ['one.jpg', 'two.jpg', 'three.jpg'].map((name) => new File(['x'], name, { type: 'image/jpeg' }));
    const input = document.querySelector<HTMLInputElement>('dialog input[type="file"]')!;
    await act(async () => { fireEvent.change(input, { target: { files } }); });
    fireEvent.click(screen.getByRole('button', { name: 'Asset speichern' }));
    expect(await screen.findByText(/Netzwerkfehler/)).toBeInTheDocument();
    const uploaded = () => calls.filter((call) => call.url === '/api/images').map((call) => (call.body as FormData).get('original_name'));
    expect(uploaded()).toEqual(['one.jpg', 'two.jpg']);
    fireEvent.click(screen.getByRole('button', { name: 'Asset speichern' }));
    await waitFor(() => expect(uploaded()).toEqual(['one.jpg', 'two.jpg', 'two.jpg', 'three.jpg']));
    expect(container).toBeTruthy();
  });

  it('batch deletion confirms the full selection, keeps it on failure and clears it after success', async () => {
    let fail = true;
    const calls = mockFetch((url) => { if (url === '/api/images/batch-delete' && fail) throw new Error('Gesperrt'); return {}; });
    wrap(<LibraryView active />);
    fireEvent.click(screen.getByRole('checkbox', { name: 'a.jpg auswählen' }));
    fireEvent.click(screen.getByRole('checkbox', { name: 'b.jpg auswählen' }));
    fireEvent.change(screen.getByRole('searchbox', { name: 'Assets filtern' }), { target: { value: 'a.jpg' } });
    fireEvent.click(screen.getByRole('button', { name: 'Auswahl löschen' }));
    expect(screen.getByText(/Der aktuelle Filter blendet 1 davon aus/)).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Endgültig löschen' }));
    expect(await screen.findByText('Gesperrt')).toBeInTheDocument();
    expect(screen.getByText('2 ausgewählt')).toBeInTheDocument();
    fail = false;
    fireEvent.click(screen.getByRole('button', { name: 'Endgültig löschen' }));
    await waitFor(() => expect(screen.getByText('0 ausgewählt')).toBeInTheDocument());
    expect(calls.filter((call) => call.url === '/api/images/batch-delete').at(-1)!.body).toEqual({ ids: ['a', 'b'] });
    expect(screen.queryByText('a.jpg')).toBeNull();
  });
});

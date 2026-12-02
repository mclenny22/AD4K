import { useEffect, useState, type FormEvent } from 'react';
import { api, json } from '../../api';
import { Button, Card, Field, FormError, PageHeader, TextArea, TextInput, useToast } from '../../components';
import { useStore } from '../../store';

const FIELDS = ['eyebrow', 'about', 'clients'] as const;
type Values = Record<(typeof FIELDS)[number], string>;

/** Studio copy shown on the public site. The retired footer fields are not edited here. */
export function StudioView() {
  const { data, refresh } = useStore();
  const notify = useToast();
  const fromData = (): Values => ({ eyebrow: data.settings.eyebrow || '', about: data.settings.about || '', clients: data.settings.clients || '' });
  const [values, setValues] = useState<Values>(fromData);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');

  // Keep unsaved edits when other screens refresh the data.
  useEffect(() => { if (!dirty) setValues(fromData()); }, [data.settings]);

  const set = (key: keyof Values) => (event: { target: { value: string } }) => { setDirty(true); setValues((current) => ({ ...current, [key]: event.target.value })); };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setError('');
    try {
      await api('/api/settings', json('POST', values));
      setDirty(false);
      await refresh();
      notify('Studio-Informationen gespeichert');
    } catch (reason) { setError((reason as Error).message); }
    finally { setBusy(false); }
  };

  return (
    <>
      <PageHeader eyebrow="Öffentliche Website" title="Studio-Informationen" />
      <Card as="form" className="studio-form" onSubmit={submit} style={{ display: 'grid', gap: 'var(--spacing-4)', width: 'min(100%, 680px)' }}>
        <Field label="Abschnittsüberschrift">{({ id }) => <TextInput id={id} value={values.eyebrow} onChange={set('eyebrow')} />}</Field>
        <Field label="Über das Studio">{({ id }) => <TextArea id={id} value={values.about} onChange={set('about')} />}</Field>
        <Field label="Ausgewählte Kunden" description="Ein Kunde pro Zeile.">{({ id, describedBy }) => <TextArea id={id} aria-describedby={describedBy} value={values.clients} onChange={set('clients')} />}</Field>
        <FormError>{error}</FormError>
        <div className="ax-dialog__actions"><Button type="submit" variant="primary" loading={busy}>Informationen speichern</Button></div>
      </Card>
    </>
  );
}

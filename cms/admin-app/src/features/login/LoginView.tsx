import { useState, type FormEvent } from 'react';
import { endpoints } from '../../api';
import { Button, Card, Field, FormError, TextInput } from '../../components';
import './login.css';

export function LoginView({ onLogin }: { onLogin: () => Promise<void> }) {
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    setBusy(true);
    try {
      await endpoints.login(password);
      await onLogin();
    } catch (reason) {
      setError((reason as Error).message);
      setBusy(false);
    }
  };

  return (
    <main className="login-view">
      <Card as="form" className="login-card" onSubmit={submit}>
        <h1 className="login-card__title">AD4K Archiv</h1>
        <p className="login-card__text">Gib das Studio-Passwort ein, um die Website zu verwalten.</p>
        <Field label="Passwort">
          {({ id }) => <TextInput id={id} type="password" size="lg" required autoComplete="current-password" autoFocus value={password} onChange={(event) => setPassword(event.target.value)} />}
        </Field>
        <Button type="submit" variant="primary" size="lg" block loading={busy}>Archiv öffnen</Button>
        <FormError>{error}</FormError>
      </Card>
    </main>
  );
}

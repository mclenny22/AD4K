import { useEffect, useState } from 'react';
import { endpoints } from './api';
import { ToastProvider } from './components';
import { AppShell } from './features/shell/AppShell';
import { LoginView } from './features/login/LoginView';
import { StoreProvider } from './store';
import type { AdminData } from './types';

/** Checks the session, shows the login card or the editor. */
export function App() {
  const [data, setData] = useState<AdminData | null>(null);
  const [checked, setChecked] = useState(false);

  useEffect(() => {
    endpoints.session()
      .then((session) => (session.authenticated ? endpoints.bootstrap().then(setData) : undefined))
      .catch(() => {})
      .finally(() => setChecked(true));
  }, []);

  const logout = async () => {
    await endpoints.logout().catch(() => {});
    setData(null);
  };

  if (!checked) return null;
  return (
    <ToastProvider>
      {data
        ? <StoreProvider initial={data}><AppShell onLogout={logout} /></StoreProvider>
        : <LoginView onLogin={async () => setData(await endpoints.bootstrap())} />}
    </ToastProvider>
  );
}

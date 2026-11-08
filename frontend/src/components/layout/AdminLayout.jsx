import { useState } from 'react';
import { Outlet } from 'react-router-dom';
import { Sidebar } from './Sidebar';
import { Header } from './Header';
import { AdminUiProvider } from '../AdminUi';

export function AdminLayout() {
  const [open, setOpen] = useState(false);
  return (
    <AdminUiProvider><div className="kl admin-layout">
      <Sidebar open={open} onClose={() => setOpen(false)} />
      <main className="main-content">
        <Header onMenu={() => setOpen(v => !v)} />
        <div className="content-area">
          <Outlet />
        </div>
      </main>
    </div></AdminUiProvider>
  );
}

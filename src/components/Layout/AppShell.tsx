import { useEffect, useMemo, useState } from 'react';
import { Outlet, useLocation } from 'react-router-dom';
import { ChatProvider } from '../../contexts/ChatProvider';
import type { ShellContext } from '../../lib/shell';
import Sidebar from '../Sidebar/Sidebar';

const AppShell = () => {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const location = useLocation();

  useEffect(() => {
    setSidebarOpen(false);
  }, [location.pathname]);

  const context = useMemo<ShellContext>(() => ({ openSidebar: () => setSidebarOpen(true) }), []);

  return (
    <ChatProvider>
      <div className={`app-shell ${sidebarOpen ? 'sidebar-open' : ''}`}>
        <Sidebar onClose={() => setSidebarOpen(false)} />
        {sidebarOpen && <div className="sidebar-scrim" onClick={() => setSidebarOpen(false)} aria-hidden="true" />}
        <main className="app-main">
          <Outlet context={context} />
        </main>
      </div>
    </ChatProvider>
  );
};

export default AppShell;

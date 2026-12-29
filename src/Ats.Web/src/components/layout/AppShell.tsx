import { Outlet } from 'react-router-dom';
import { PanelRail } from './PanelRail';
import { PanelTabBar } from './PanelTabBar';
import { Topbar } from './Topbar';

/* A sheet in the dark frame, with the navigation on the left, or at the bottom on phones. */
export function AppShell() {
  return (
    <div className="flex min-h-dvh bg-frame">
      <PanelRail />
      <div className="flex min-w-0 flex-1 flex-col p-1.5 max-md:pb-18 md:py-3 md:pl-0 md:pr-3">
        <div className="flex-1 rounded-[10px] bg-bg text-text">
          <Topbar />
          <main className="sheet-padding py-4.5 md:py-6">
            <Outlet />
          </main>
        </div>
      </div>
      <PanelTabBar />
    </div>
  );
}

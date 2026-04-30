import { useEffect } from 'react';
import Sidebar from '../../components/Sidebar';
import { useDashboardStore } from '../../features/dashboard/store';
import OverviewPage from '../../features/dashboard/OverviewPage';
import GroupsPage from '../../features/dashboard/GroupsPage';
import RulesPage from '../../features/dashboard/RulesPage';
import SettingsPage from '../../features/dashboard/SettingsPage';
import CleanerPage from '../../features/dashboard/CleanerPage';

function PageContent() {
  const activePage = useDashboardStore((s) => s.activePage);
  switch (activePage) {
    case 'overview':
      return <OverviewPage />;
    case 'groups':
      return <GroupsPage />;
    case 'cleaner':
      return <CleanerPage />;
    case 'rules':
      return <RulesPage />;
    case 'settings':
      return <SettingsPage />;
  }
}

export default function App() {
  const { activePage, setActivePage, fetchAll } = useDashboardStore();

  useEffect(() => {
    void fetchAll();
  }, [fetchAll]);

  return (
    <div className="flex min-h-screen bg-gray-50">
      <Sidebar activePage={activePage} onNavigate={setActivePage} />
      <main className="flex-1 overflow-y-auto">
        <PageContent />
      </main>
    </div>
  );
}

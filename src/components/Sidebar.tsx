import type { DashboardPage } from '../../features/dashboard/types';

interface SidebarProps {
  activePage: DashboardPage;
  onNavigate: (page: DashboardPage) => void;
}

const NAV_ITEMS: { page: DashboardPage; label: string }[] = [
  { page: 'overview', label: 'Overview' },
  { page: 'groups', label: 'Groups' },
  { page: 'cleaner', label: 'Cleaner' },
  { page: 'rules', label: 'Rules' },
  { page: 'settings', label: 'Settings' },
];

export default function Sidebar({ activePage, onNavigate }: SidebarProps) {
  return (
    <aside className="w-56 shrink-0 border-r border-gray-200 bg-white">
      <div className="px-5 py-6">
        <h1 className="text-lg font-bold text-gray-900">Tab Organizer</h1>
      </div>
      <nav className="px-3">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.page}
            onClick={() => onNavigate(item.page)}
            className={`mb-1 flex w-full items-center rounded-md px-3 py-2 text-sm font-medium transition-colors ${
              activePage === item.page
                ? 'bg-blue-50 text-blue-700'
                : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
            }`}
          >
            {item.label}
          </button>
        ))}
      </nav>
    </aside>
  );
}

export default function App() {
  const openDashboard = () => {
    const url = chrome.runtime.getURL('/dashboard.html');
    void chrome.tabs.create({ url });
    window.close();
  };

  const groupCurrentWindow = () => {
    void chrome.runtime.sendMessage({ action: 'groupCurrentWindow' });
  };

  const groupAllWindows = () => {
    void chrome.runtime.sendMessage({ action: 'groupAllWindows' });
  };

  return (
    <div className="w-72 p-4">
      <h1 className="text-base font-semibold text-gray-900">Smart Tab Organizer</h1>
      <div className="mt-3 flex flex-col gap-2">
        <button
          onClick={groupCurrentWindow}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Group This Window
        </button>
        <button
          onClick={groupAllWindows}
          className="w-full rounded-md border border-gray-300 px-3 py-2 text-sm font-medium text-gray-700 hover:bg-gray-50"
        >
          Group All Windows
        </button>
        <button
          onClick={openDashboard}
          className="w-full rounded-md bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700"
        >
          Open Dashboard
        </button>
      </div>
    </div>
  );
}

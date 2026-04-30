import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Smart Tab Organizer',
    description: 'Auto-groups browser tabs by domain, keeps group names across restarts, and suggests stale tabs to close.',
    permissions: ['tabs', 'tabGroups', 'storage', 'alarms', 'sessions'],
    icons: {
      '16': 'icon-16.png',
      '32': 'icon-32.png',
      '48': 'icon-48.png',
      '128': 'icon-128.png',
    },
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});

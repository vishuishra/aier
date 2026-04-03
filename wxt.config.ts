import tailwindcss from '@tailwindcss/vite';
import { defineConfig } from 'wxt';

export default defineConfig({
  srcDir: 'src',
  modules: ['@wxt-dev/module-react'],
  manifest: {
    name: 'Smart Tab Organizer',
    description: 'Automatically groups tabs by domain with stable labels that survive restarts',
    permissions: ['tabs', 'tabGroups', 'storage', 'alarms', 'sessions'],
  },
  vite: () => ({
    plugins: [tailwindcss()],
  }),
});

/** @type {import('tailwindcss').Config} */
export default {
  darkMode: 'class',
  content: [
    "./index.html",
    "./src/**/*.{js,ts,jsx,tsx}",
  ],
  theme: {
    extend: {
      colors: {
        editor: {
          bg: 'var(--editor-bg, #1e1e1e)',
          sidebar: 'var(--editor-sidebar, #252526)',
          activeTab: 'var(--editor-active-tab, #1e1e1e)',
          inactiveTab: 'var(--editor-inactive-tab, #2d2d2d)',
          border: 'var(--editor-border, #3c3c3c)',
          panel: 'var(--editor-panel, #181818)',
          text: 'var(--editor-text, #e5e7eb)',
          muted: 'var(--editor-muted, #9ca3af)'
        }
      }
    },
  },
  plugins: [],
}

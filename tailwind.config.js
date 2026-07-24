/** @type {import('tailwindcss').Config} */
module.exports = {
  darkMode: 'class',
  content: [
    './index.html',
    './src/**/*.{js,ts,jsx,tsx}',
  ],
  theme: {
    extend: {
      colors: {
        vscode: {
          activity: 'var(--vscode-activity, #333333)',
          sidebar: 'var(--vscode-sidebar, #252526)',
          editor: 'var(--vscode-editor, #1e1e1e)',
          panel: 'var(--vscode-panel, #181818)',
          statusbar: 'var(--vscode-statusbar, #007acc)',
          accent: 'var(--vscode-accent, #0e639c)',
          border: 'var(--vscode-border, #2d2d2d)',
          badge: 'var(--vscode-badge, #007acc)',
          text: 'var(--vscode-text, #cccccc)',
          muted: 'var(--vscode-muted, #858585)',
          selection: 'var(--vscode-selection, #094771)',
          hover: 'var(--vscode-hover, #2a2d2e)',
          input: 'var(--vscode-input, #3c3c3c)'
        }
      },
      fontFamily: {
        mono: ['Menlo', 'Monaco', 'Consolas', 'Liberation Mono', 'Courier New', 'monospace'],
        sans: ['Inter', '-apple-system', 'BlinkMacSystemFont', 'Segoe UI', 'Roboto', 'sans-serif']
      }
    },
  },
  plugins: [],
};

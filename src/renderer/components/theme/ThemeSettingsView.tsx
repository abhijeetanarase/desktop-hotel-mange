import React, { useState } from 'react';
import { Palette, CheckCircle2, Moon, Sun } from 'lucide-react';

export type AppTheme = 
  | 'vscode-high-contrast' 
  | 'light-modern';

interface ThemePreset {
  id: AppTheme;
  name: string;
  category: 'Dark' | 'Light';
  bgEditor: string;
  bgSidebar: string;
  bgActivity: string;
  accent: string;
  textColor: string;
  description: string;
}

export const THEME_VARIABLES: Record<AppTheme, Record<string, string>> = {
  'vscode-high-contrast': {
    '--vscode-activity': '#111111',
    '--vscode-sidebar': '#111111',
    '--vscode-editor': '#000000',
    '--vscode-panel': '#0a0a0a',
    '--vscode-statusbar': '#f38518',
    '--vscode-accent': '#f38518',
    '--vscode-border': '#444444',
    '--vscode-text': '#ffffff',
    '--vscode-muted': '#aaaaaa',
    '--vscode-input': '#222222',
    '--vscode-hover': '#333333',
    '--vscode-selection': '#f38518',
  },
  'light-modern': {
    '--vscode-activity': '#ffffff',
    '--vscode-sidebar': '#f6f8fa',
    '--vscode-editor': '#ffffff',
    '--vscode-panel': '#f6f8fa',
    '--vscode-statusbar': '#007acc',
    '--vscode-accent': '#0969da',
    '--vscode-border': '#d0d7de',
    '--vscode-text': '#1f2328',
    '--vscode-muted': '#656d76',
    '--vscode-input': '#ffffff',
    '--vscode-hover': '#eaeef2',
    '--vscode-selection': '#0969da',
  },
};

export const THEME_PRESETS: ThemePreset[] = [
  {
    id: 'vscode-high-contrast',
    name: 'VS Code High Contrast Dark (Black)',
    category: 'Dark',
    bgEditor: '#000000',
    bgSidebar: '#111111',
    bgActivity: '#1f1f1f',
    accent: '#f38518',
    textColor: '#ffffff',
    description: 'Max contrast black dark theme for high clarity and low eye strain under restaurant lighting.',
  },
  {
    id: 'light-modern',
    name: 'Clean Light Mode (White)',
    category: 'Light',
    bgEditor: '#ffffff',
    bgSidebar: '#f3f3f3',
    bgActivity: '#2c2c2c',
    accent: '#007acc',
    textColor: '#1f1f1f',
    description: 'Bright white theme designed for daytime counter sales and bright environments.',
  },
];

interface ThemeSettingsViewProps {
  currentTheme: AppTheme;
  onSelectTheme: (theme: AppTheme) => void;
}

export const ThemeSettingsView: React.FC<ThemeSettingsViewProps> = ({
  currentTheme,
  onSelectTheme,
}) => {
  const [notification, setNotification] = useState<string | null>(null);

  const handleApplyTheme = (themeId: AppTheme) => {
    onSelectTheme(themeId);
    const preset = THEME_PRESETS.find((t) => t.id === themeId);
    setNotification(`Theme updated to ${preset?.name}!`);
    setTimeout(() => setNotification(null), 3000);
  };

  return (
    <div className="flex-1 p-4 bg-vscode-editor text-vscode-text overflow-y-auto w-full space-y-4 select-none">
      {/* Header */}
      <div className="border-b border-vscode-border pb-2.5 flex items-center justify-between">
        <div>
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Palette size={18} className="text-vscode-statusbar" />
            UI Theme Settings (High Contrast Dark & White Light)
          </h2>
          <p className="text-xs text-vscode-muted mt-0.5">
            Switch between High Contrast Black Dark theme and Clean White Light theme.
          </p>
        </div>
      </div>

      {notification && (
        <div className="bg-emerald-950 border border-emerald-600 text-emerald-300 px-4 py-2 rounded text-xs flex items-center gap-2 font-medium">
          <CheckCircle2 size={16} />
          <span>{notification}</span>
        </div>
      )}

      {/* Theme Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 max-w-3xl">
        {THEME_PRESETS.map((theme) => {
          const isSelected = currentTheme === theme.id;
          const CategoryIcon = theme.category === 'Dark' ? Moon : Sun;
          return (
            <div
              key={theme.id}
              onClick={() => handleApplyTheme(theme.id)}
              className={`border-2 rounded-xl p-5 flex flex-col justify-between cursor-pointer transition-all hover:scale-[1.02] shadow-lg ${
                isSelected
                  ? 'border-vscode-statusbar bg-[#252526]'
                  : 'border-vscode-border bg-[#1e1e1e] hover:border-[#4f4f4f]'
              }`}
            >
              <div>
                <div className="flex items-center justify-between mb-2">
                  <div className="flex items-center gap-2">
                    <CategoryIcon size={18} className={theme.category === 'Dark' ? 'text-amber-400' : 'text-sky-400'} />
                    <span className="text-sm font-bold text-white">{theme.name}</span>
                  </div>
                  {isSelected && (
                    <span className="bg-vscode-statusbar text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                      <CheckCircle2 size={10} /> Active
                    </span>
                  )}
                </div>

                <p className="text-xs text-vscode-muted leading-relaxed mb-4">
                  {theme.description}
                </p>

                {/* Color Swatch Bar */}
                <div className="h-12 rounded-lg overflow-hidden flex border border-[#3c3c3c] shadow-inner">
                  <div
                    style={{ backgroundColor: theme.bgActivity }}
                    className="w-1/4 h-full flex items-center justify-center text-[10px] font-mono font-bold text-white"
                  >
                    Act
                  </div>
                  <div
                    style={{ backgroundColor: theme.bgSidebar }}
                    className="w-1/3 h-full flex items-center justify-center text-[10px] font-mono font-bold text-gray-300"
                  >
                    Side
                  </div>
                  <div
                    style={{ backgroundColor: theme.bgEditor, color: theme.textColor }}
                    className="flex-1 h-full p-2 flex flex-col justify-between text-[10px] font-mono"
                  >
                    <div className="flex justify-between items-center">
                      <span>POS Editor</span>
                      <span
                        style={{ backgroundColor: theme.accent }}
                        className="w-2.5 h-2.5 rounded-full"
                      />
                    </div>
                    <div className="w-full h-1.5 bg-gray-500/40 rounded" />
                  </div>
                </div>
              </div>

              <div className="mt-4 pt-3 border-t border-[#333333] flex items-center justify-between text-xs">
                <span className="text-vscode-muted font-mono">{theme.category} Mode</span>
                <button
                  className={`px-4 py-1.5 rounded text-xs font-bold transition-colors ${
                    isSelected
                      ? 'bg-vscode-statusbar text-white'
                      : 'bg-[#2d2d2d] text-white hover:bg-vscode-accent'
                  }`}
                >
                  {isSelected ? 'Active Theme' : 'Apply Theme'}
                </button>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

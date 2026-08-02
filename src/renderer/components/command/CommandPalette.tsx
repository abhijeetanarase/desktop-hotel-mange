import React, { useState, useEffect } from 'react';
import { 
  Search, 
  Terminal, 
  Printer, 
  KeyRound, 
  RefreshCw, 
  UtensilsCrossed,
  Sparkles,
  Command,
  Palette,
  CreditCard,
  Building2
} from 'lucide-react';
import { MenuItem } from '../../types/electron';

interface CommandPaletteProps {
  isOpen: boolean;
  onClose: () => void;
  menuItems: MenuItem[];
  onSelectAction: (action: string, payload?: any) => void;
}

export const CommandPalette: React.FC<CommandPaletteProps> = ({
  isOpen,
  onClose,
  menuItems,
  onSelectAction,
}) => {
  const [query, setQuery] = useState('');

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        isOpen ? onClose() : onSelectAction('open_palette');
      } else if (e.key === 'Escape' && isOpen) {
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen]);

  if (!isOpen) return null;

  const commands = [
    { id: 'new_tab', title: 'POS: Open New Billing Tab', category: 'General', icon: Sparkles, shortcut: 'Cmd+T' },
    { id: 'trigger_sync', title: 'Cloud Sync: Upload Offline Records Now', category: 'Sync', icon: RefreshCw, shortcut: 'Cmd+S' },
    { id: 'view_hardware', title: 'Hardware: Configure Wi-Fi / USB / Bluetooth Printer', category: 'Hardware', icon: Printer },
    { id: 'view_license', title: 'Subscriptions: View Active Plan & Upgrade Options', category: 'System', icon: CreditCard },
    { id: 'view_profile', title: 'Profile: Edit Hotel Name, Contact Details & UPI ID', category: 'Settings', icon: Building2, shortcut: 'Cmd+8' },
    { id: 'view_theme', title: 'Theme: Customize UI Color Palette & Appearance', category: 'Appearance', icon: Palette, shortcut: 'Cmd+7' },
  ];

  const filteredCommands = commands.filter((c) =>
    c.title.toLowerCase().includes(query.toLowerCase())
  );

  const filteredItems = menuItems.filter(
    (item) =>
      item.name.toLowerCase().includes(query.toLowerCase()) ||
      item.code.toLowerCase().includes(query.toLowerCase())
  );

  return (
    <div className="fixed inset-0 command-palette-backdrop z-50 flex items-start justify-center pt-24 px-4 select-none">
      <div className="w-full max-w-xl bg-vscode-sidebar border border-vscode-border rounded-lg shadow-2xl overflow-hidden flex flex-col animate-in fade-in zoom-in duration-150">
        {/* Search Input Bar */}
        <div className="p-3 border-b border-vscode-border flex items-center gap-2 bg-vscode-editor">
          <Command size={18} className="text-vscode-statusbar" />
          <input
            type="text"
            autoFocus
            placeholder="Type a command, hotkey, or search menu items..."
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="w-full bg-transparent text-vscode-text placeholder-vscode-muted text-sm border-none focus:outline-none"
          />
          <span className="text-[10px] text-vscode-muted bg-vscode-input border border-vscode-border px-1.5 py-0.5 rounded font-mono">
            ESC to close
          </span>
        </div>

        {/* Results List */}
        <div className="max-h-80 overflow-y-auto p-2 space-y-3">
          {/* SYSTEM COMMANDS */}
          <div>
            <div className="text-[10px] uppercase font-bold text-vscode-muted tracking-wider px-2 py-1">
              SYSTEM COMMANDS
            </div>
            <div className="space-y-1">
              {filteredCommands.map((cmd) => {
                const Icon = cmd.icon;
                return (
                  <button
                    key={cmd.id}
                    onClick={() => {
                      onSelectAction(cmd.id);
                      onClose();
                    }}
                    className="w-full text-left px-3 py-2 rounded hover:bg-vscode-accent hover:text-white flex items-center justify-between transition-colors group text-xs"
                  >
                    <div className="flex items-center gap-2 text-vscode-text group-hover:text-white">
                      <Icon size={15} className="text-vscode-statusbar" />
                      <span>{cmd.title}</span>
                    </div>
                    {cmd.shortcut && (
                      <span className="text-[10px] bg-vscode-input border border-vscode-border text-vscode-muted group-hover:text-white px-1.5 py-0.5 rounded font-mono">
                        {cmd.shortcut}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* QUICK MENU SEARCH */}
          {filteredItems.length > 0 && (
            <div>
              <div className="text-[10px] uppercase font-bold text-vscode-muted tracking-wider px-2 py-1">
                MENU ITEMS
              </div>
              <div className="space-y-1">
                {filteredItems.map((item) => (
                  <div
                    key={item.id}
                    className="w-full px-3 py-2 rounded bg-vscode-editor border border-vscode-border flex items-center justify-between text-xs"
                  >
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-[10px] bg-vscode-input text-vscode-muted px-1.5 py-0.5 rounded border border-vscode-border">
                        {item.code}
                      </span>
                      <span className="font-semibold text-vscode-text">{item.name}</span>
                      <span className="text-[10px] text-vscode-muted">({item.category})</span>
                    </div>
                    <span className="font-mono font-bold text-emerald-600">₹{item.price}</span>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};

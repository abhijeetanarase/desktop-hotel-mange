import React, { useState } from 'react';
import { Utensils, X, Plus, CheckCircle2, Tag } from 'lucide-react';
import { MenuItem } from '../../types/electron';

interface AddMenuItemModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAddMenuItem: (item: Omit<MenuItem, 'id'>) => void;
  existingCategories: string[];
}

export const AddMenuItemModal: React.FC<AddMenuItemModalProps> = ({
  isOpen,
  onClose,
  onAddMenuItem,
  existingCategories,
}) => {
  const [name, setName] = useState('');
  const [category, setCategory] = useState('Main Course');
  const [customCategory, setCustomCategory] = useState('');
  const [isCustomCategory, setIsCustomCategory] = useState(false);
  const [price, setPrice] = useState<string>('150');
  const [code, setCode] = useState('');
  const [isVegetarian, setIsVegetarian] = useState(true);
  const [error, setError] = useState<string | null>(null);

  if (!isOpen) return null;

  // Auto-generate code if empty based on initials
  const handleNameChange = (val: string) => {
    setName(val);
    if (!code || code.trim() === '') {
      const generated = val
        .split(' ')
        .filter((w) => w.length > 0)
        .map((w) => w[0].toUpperCase())
        .join('');
      if (generated) setCode(generated.slice(0, 5));
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('Please enter item name');
      return;
    }

    const numPrice = parseFloat(price);
    if (isNaN(numPrice) || numPrice < 0) {
      setError('Please enter a valid positive price');
      return;
    }

    const finalCategory = isCustomCategory && customCategory.trim()
      ? customCategory.trim()
      : category;

    const finalCode = code.trim() || name.slice(0, 3).toUpperCase();

    onAddMenuItem({
      name: name.trim(),
      category: finalCategory,
      price: numPrice,
      isVegetarian,
      code: finalCode,
    });

    // Reset & Close
    setName('');
    setCode('');
    setPrice('150');
    setError(null);
    onClose();
  };

  const allCategories = Array.from(
    new Set(['Main Course', 'Breads', 'Rice & Biryani', 'Beverages', 'Desserts', 'Starters', ...existingCategories])
  );

  return (
    <div className="fixed inset-0 z-50 bg-black/70 backdrop-blur-sm flex items-center justify-center p-4 select-none">
      <div className="bg-vscode-sidebar border border-vscode-border rounded-xl shadow-2xl w-full max-w-md flex flex-col overflow-hidden animate-in fade-in zoom-in-95 duration-150">
        {/* Header */}
        <div className="bg-vscode-accent text-white px-4 py-3 flex items-center justify-between shadow-sm">
          <div className="flex items-center gap-2">
            <Utensils size={18} />
            <div>
              <h3 className="font-bold text-sm">Add New Menu Item</h3>
              <p className="text-[10px] text-vscode-muted">Add food or beverage item to POS Billing menu</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded hover:bg-vscode-hover text-vscode-muted hover:text-vscode-text transition-colors"
          >
            <X size={18} />
          </button>
        </div>

        {/* Form Body */}
        <form onSubmit={handleSubmit} className="p-4 space-y-3.5 text-xs">
          {error && (
            <div className="bg-red-950/80 border border-red-500/50 text-red-300 p-2 rounded text-[11px]">
              {error}
            </div>
          )}

          {/* Item Name */}
          <div>
            <label className="block text-vscode-text font-semibold mb-1">
              Item Name <span className="text-red-400">*</span>
            </label>
            <input
              type="text"
              placeholder="e.g. Paneer Tikka Masala, Cold Coffee..."
              value={name}
              onChange={(e) => handleNameChange(e.target.value)}
              className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 focus:outline-none focus:border-vscode-statusbar text-xs"
              required
              autoFocus
            />
          </div>

          {/* Category Selector */}
          <div>
            <label className="block text-vscode-text font-semibold mb-1 flex items-center gap-1">
              <Tag size={13} className="text-vscode-statusbar" />
              <span>Category</span>
            </label>
            {!isCustomCategory ? (
              <select
                value={category}
                onChange={(e) => {
                  if (e.target.value === 'CUSTOM') {
                    setIsCustomCategory(true);
                  } else {
                    setCategory(e.target.value);
                  }
                }}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 focus:outline-none focus:border-vscode-statusbar text-xs"
              >
                {allCategories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
                <option value="CUSTOM">+ Add New Custom Category...</option>
              </select>
            ) : (
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Enter new category name..."
                  value={customCategory}
                  onChange={(e) => setCustomCategory(e.target.value)}
                  className="flex-1 bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 focus:outline-none focus:border-vscode-statusbar text-xs"
                />
                <button
                  type="button"
                  onClick={() => setIsCustomCategory(false)}
                  className="px-2.5 bg-vscode-input text-vscode-muted hover:text-vscode-text rounded border border-vscode-border text-xs"
                >
                  Cancel
                </button>
              </div>
            )}
          </div>

          {/* Price & Code in 2 columns */}
          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-vscode-text font-semibold mb-1">
                Price (₹) <span className="text-red-400">*</span>
              </label>
              <input
                type="number"
                min="0"
                step="5"
                placeholder="150"
                value={price}
                onChange={(e) => setPrice(e.target.value)}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 font-mono focus:outline-none focus:border-vscode-statusbar text-xs"
                required
              />
            </div>

            <div>
              <label className="block text-vscode-text font-semibold mb-1">Item Code / Short Key</label>
              <input
                type="text"
                placeholder="e.g. PTM, CC"
                value={code}
                onChange={(e) => setCode(e.target.value.toUpperCase())}
                className="w-full bg-vscode-input text-vscode-text border border-vscode-border rounded px-3 py-2 font-mono uppercase focus:outline-none focus:border-vscode-statusbar text-xs"
              />
            </div>
          </div>

          {/* Veg / Non-Veg Radio Toggle */}
          <div>
            <label className="block text-vscode-text font-semibold mb-1.5">Diet Type</label>
            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={() => setIsVegetarian(true)}
                className={`py-2 px-3 rounded border flex items-center justify-center gap-2 text-xs font-semibold transition-all ${
                  isVegetarian
                    ? 'bg-emerald-950/60 border-emerald-500 text-emerald-300 shadow-sm'
                    : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full border border-emerald-500 bg-emerald-500/30" />
                <span>Vegetarian</span>
              </button>

              <button
                type="button"
                onClick={() => setIsVegetarian(false)}
                className={`py-2 px-3 rounded border flex items-center justify-center gap-2 text-xs font-semibold transition-all ${
                  !isVegetarian
                    ? 'bg-red-950/60 border-red-500 text-red-300 shadow-sm'
                    : 'bg-vscode-input border-vscode-border text-vscode-muted hover:text-vscode-text'
                }`}
              >
                <span className="w-2.5 h-2.5 rounded-full border border-red-500 bg-red-500/30" />
                <span>Non-Vegetarian</span>
              </button>
            </div>
          </div>

          {/* Modal Actions */}
          <div className="pt-3 border-t border-vscode-border flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-3 py-2 bg-vscode-input hover:bg-vscode-hover text-vscode-text rounded border border-vscode-border text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="px-4 py-2 bg-emerald-600 hover:bg-emerald-500 text-white rounded font-bold text-xs flex items-center gap-1.5 shadow-md transition-colors"
            >
              <Plus size={15} /> Save Menu Item
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

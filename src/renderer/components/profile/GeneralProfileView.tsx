import React, { useState, useEffect } from 'react';
import { 
  Building2, 
  MapPin, 
  Phone, 
  Globe, 
  DollarSign, 
  QrCode, 
  Save, 
  CheckCircle2, 
  AlertTriangle, 
  RefreshCw, 
  Copy, 
  Check, 
  Cloud, 
  CloudOff 
} from 'lucide-react';

export interface RestaurantProfileSettings {
  _id?: string;
  name: string;
  address: string;
  phone: string;
  timezone: string;
  currency: string;
  upi_id: string;
  upi_name: string;
  daysLeft?: number;
  isFreePlan?: boolean;
}

const DEFAULT_PROFILE: RestaurantProfileSettings = {
  _id: '',
  name: '',
  address: '',
  phone: '',
  timezone: 'Asia/Kolkata',
  currency: 'INR',
  upi_id: '',
  upi_name: '',
};

export const GeneralProfileView: React.FC = () => {
  const [profile, setProfile] = useState<RestaurantProfileSettings>(() => {
    try {
      const saved = localStorage.getItem('hotel_profile_settings');
      return saved ? JSON.parse(saved) : DEFAULT_PROFILE;
    } catch {
      return DEFAULT_PROFILE;
    }
  });

  const [loading, setLoading] = useState<boolean>(false);
  const [saving, setSaving] = useState<boolean>(false);
  const [message, setMessage] = useState<{ text: string; type: 'success' | 'error' } | null>(null);
  const [copied, setCopied] = useState<boolean>(false);
  const [isOnlineConnected, setIsOnlineConnected] = useState<boolean>(true);

  const fetchProfileFromOnlineApp = async () => {
    setLoading(true);
    setMessage(null);
    try {
      const token = localStorage.getItem('desktop_auth_token') || '';
      const res = await fetch('http://localhost:3000/api/settings', {
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}`, 'x-desktop-token': token } : {}),
        },
      });

      if (res.ok) {
        const data = await res.json();
        const updated: RestaurantProfileSettings = {
          _id: data._id || '',
          name: data.name || '',
          address: data.address || '',
          phone: data.phone || '',
          timezone: data.timezone || 'Asia/Kolkata',
          currency: data.currency || 'INR',
          upi_id: data.upi_id || '',
          upi_name: data.upi_name || '',
          daysLeft: data.daysLeft,
          isFreePlan: data.isFreePlan,
        };
        setProfile(updated);
        localStorage.setItem('hotel_profile_settings', JSON.stringify(updated));
        setIsOnlineConnected(true);
      } else {
        setIsOnlineConnected(false);
      }
    } catch {
      setIsOnlineConnected(false);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchProfileFromOnlineApp();
  }, []);

  const handleSaveProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!profile.name.trim() || !profile.address.trim() || !profile.phone.trim()) {
      setMessage({ text: 'Please fill in Hotel Name, Address, and Phone Number.', type: 'error' });
      return;
    }

    setSaving(true);
    setMessage(null);

    // 1. Save locally so offline POS immediately uses updated name/currency/UPI
    localStorage.setItem('hotel_profile_settings', JSON.stringify(profile));

    // 2. Sync to online app PUT /api/settings
    try {
      const token = localStorage.getItem('desktop_auth_token') || '';
      const res = await fetch('http://localhost:3000/api/settings', {
        method: 'PUT',
        headers: {
          'Content-Type': 'application/json',
          ...(token ? { Authorization: `Bearer ${token}`, 'x-desktop-token': token } : {}),
        },
        body: JSON.stringify(profile),
      });

      if (res.ok) {
        const data = await res.json();
        setProfile(prev => ({ ...prev, ...data }));
        localStorage.setItem('hotel_profile_settings', JSON.stringify({ ...profile, ...data }));
        setIsOnlineConnected(true);
        setMessage({ text: 'Restaurant general profile updated successfully and synced with cloud!', type: 'success' });
      } else {
        const errJson = await res.json().catch(() => ({}));
        setIsOnlineConnected(false);
        setMessage({
          text: errJson.error || 'Saved locally. Could not connect to online app backend.',
          type: 'success',
        });
      }
    } catch {
      setIsOnlineConnected(false);
      setMessage({
        text: 'Saved profile locally. Cloud synchronization will retry when online.',
        type: 'success',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleCopyId = () => {
    if (!profile._id) return;
    navigator.clipboard.writeText(profile._id);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-6 select-none">
      {/* View Header - Standard Desktop Theme Box */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-600 text-white font-bold shadow">
            <Building2 size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">General Restaurant Profile</h2>
            <p className="text-xs text-vscode-muted">
              Manage your hotel name, contact details, timezone, currency, and UPI payment details.
            </p>
          </div>
        </div>

        {/* Sync Status Badge */}
        <div className="flex items-center gap-2">
          <span className="text-xs text-vscode-muted">API Connection:</span>
          <span
            className={`px-3 py-1 rounded-md text-xs font-bold border flex items-center gap-1.5 ${
              isOnlineConnected
                ? 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
                : 'bg-amber-500/20 border-amber-500 text-amber-400'
            }`}
          >
            {isOnlineConnected ? <Cloud size={14} /> : <CloudOff size={14} />}
            <span>{isOnlineConnected ? 'Online App Synced' : 'Local Offline Mode'}</span>
          </span>
          <button
            onClick={fetchProfileFromOnlineApp}
            disabled={loading}
            className="p-1.5 rounded bg-vscode-input hover:bg-vscode-accent text-vscode-text hover:text-white border border-vscode-border transition-colors"
            title="Refresh from Online App (/api/settings)"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin' : ''} />
          </button>
        </div>
      </div>

      {/* Notification Banner */}
      {message && (
        <div
          className={`p-3.5 rounded-xl border text-xs font-bold flex items-center gap-2.5 ${
            message.type === 'success'
              ? 'bg-emerald-500/20 border-emerald-500 text-emerald-300'
              : 'bg-red-500/20 border-red-500 text-red-400'
          }`}
        >
          {message.type === 'success' ? <CheckCircle2 size={16} /> : <AlertTriangle size={16} />}
          <span>{message.text}</span>
        </div>
      )}

      {/* Profile Editing Form Grid */}
      <form onSubmit={handleSaveProfile} className="space-y-6">
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Card 1: Restaurant Identity & Contact */}
          <div className="bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-sm flex flex-col justify-between space-y-4">
            <div className="border-b border-vscode-border pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Building2 size={16} className="text-emerald-500" />
                <span>Restaurant Identity & Contact</span>
              </h3>
              <p className="text-[11px] text-vscode-muted mt-0.5">
                These details appear on POS bills, receipts, and invoices.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  Hotel / Restaurant Name <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <Building2 size={14} className="absolute left-3 top-2.5 text-vscode-muted" />
                  <input
                    type="text"
                    value={profile.name}
                    onChange={(e) => setProfile({ ...profile, name: e.target.value })}
                    placeholder="e.g. Grand Hotel & Restaurant"
                    className="w-full bg-vscode-input border border-vscode-border rounded pl-9 pr-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  Phone Number <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <Phone size={14} className="absolute left-3 top-2.5 text-vscode-muted" />
                  <input
                    type="text"
                    value={profile.phone}
                    onChange={(e) => setProfile({ ...profile, phone: e.target.value })}
                    placeholder="e.g. +91 98765 43210"
                    className="w-full bg-vscode-input border border-vscode-border rounded pl-9 pr-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-500"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  Full Address <span className="text-red-400">*</span>
                </label>
                <div className="relative">
                  <MapPin size={14} className="absolute left-3 top-2.5 text-vscode-muted" />
                  <textarea
                    rows={3}
                    value={profile.address}
                    onChange={(e) => setProfile({ ...profile, address: e.target.value })}
                    placeholder="e.g. 42 MG Road, Fine Dining District..."
                    className="w-full bg-vscode-input border border-vscode-border rounded pl-9 pr-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-500 resize-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  Timezone
                </label>
                <div className="relative">
                  <Globe size={14} className="absolute left-3 top-2.5 text-vscode-muted" />
                  <select
                    value={profile.timezone}
                    onChange={(e) => setProfile({ ...profile, timezone: e.target.value })}
                    className="w-full bg-vscode-input border border-vscode-border rounded pl-9 pr-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="Asia/Kolkata">Asia/Kolkata (IST +05:30)</option>
                    <option value="UTC">UTC (Universal Time)</option>
                    <option value="America/New_York">America/New_York (EST/EDT)</option>
                    <option value="Europe/London">Europe/London (GMT/BST)</option>
                    <option value="Asia/Dubai">Asia/Dubai (GST +04:00)</option>
                    <option value="Australia/Sydney">Australia/Sydney (AEST)</option>
                  </select>
                </div>
              </div>
            </div>
          </div>

          {/* Card 2: Billing Currency & UPI Payment Gateway */}
          <div className="bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-sm flex flex-col justify-between space-y-4">
            <div className="border-b border-vscode-border pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <DollarSign size={16} className="text-amber-400" />
                <span>Billing Currency & UPI Payment Gateway</span>
              </h3>
              <p className="text-[11px] text-vscode-muted mt-0.5">
                Configure currency symbols and UPI ID for customer QR code payments.
              </p>
            </div>

            <div className="space-y-4 text-xs">
              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  Currency Symbol / Code
                </label>
                <div className="relative">
                  <DollarSign size={14} className="absolute left-3 top-2.5 text-vscode-muted" />
                  <select
                    value={profile.currency}
                    onChange={(e) => setProfile({ ...profile, currency: e.target.value })}
                    className="w-full bg-vscode-input border border-vscode-border rounded pl-9 pr-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-500"
                  >
                    <option value="INR">INR - Indian Rupee (₹)</option>
                    <option value="USD">USD - US Dollar ($)</option>
                    <option value="EUR">EUR - Euro (€)</option>
                    <option value="GBP">GBP - British Pound (£)</option>
                    <option value="AED">AED - UAE Dirham (AED)</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  UPI Virtual Payment Address (VPA / UPI ID)
                </label>
                <div className="relative">
                  <QrCode size={14} className="absolute left-3 top-2.5 text-vscode-muted" />
                  <input
                    type="text"
                    value={profile.upi_id}
                    onChange={(e) => setProfile({ ...profile, upi_id: e.target.value })}
                    placeholder="e.g. royalpalace@okaxis"
                    className="w-full bg-vscode-input border border-vscode-border rounded pl-9 pr-3 py-2 text-white font-mono text-xs focus:outline-none focus:border-emerald-500"
                  />
                </div>
                <p className="text-[10px] text-vscode-muted mt-1">
                  Used for generating dynamic QR codes on customer settlement bills.
                </p>
              </div>

              <div>
                <label className="block text-vscode-muted font-bold mb-1.5">
                  UPI Merchant Payee Name
                </label>
                <input
                  type="text"
                  value={profile.upi_name}
                  onChange={(e) => setProfile({ ...profile, upi_name: e.target.value })}
                  placeholder="e.g. Grand Hotel & Restaurant"
                  className="w-full bg-vscode-input border border-vscode-border rounded px-3 py-2 text-white font-medium focus:outline-none focus:border-emerald-500"
                />
              </div>

              {/* Informational Box */}
              <div className="p-3.5 bg-black/30 rounded-lg border border-vscode-border/60 text-vscode-muted space-y-1">
                <div className="flex items-center gap-1.5 text-white font-bold text-[11px]">
                  <QrCode size={14} className="text-emerald-400" />
                  <span>Dynamic QR Code Integration</span>
                </div>
                <p className="text-[11px] leading-relaxed">
                  When a table bill is finalized, the POS automatically formats your UPI ID and total amount into a scannable payment QR code.
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Card 3: Cloud Registration & Restaurant ID */}
        <div className="bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-sm flex flex-col md:flex-row md:items-center justify-between gap-4">
          <div>
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <span>Cloud Registration & Restaurant ID</span>
            </h3>
            <p className="text-xs text-vscode-muted mt-0.5">
              Unique identifier used by the online app API for syncing tables, menu items, and attendance.
            </p>
          </div>

          <div className="flex items-center gap-2 bg-vscode-input border border-vscode-border rounded-lg px-3 py-2 font-mono text-xs text-white">
            <span className="text-vscode-muted">ID:</span>
            <span>{profile._id || 'Not assigned'}</span>
            <button
              type="button"
              onClick={handleCopyId}
              className="p-1 rounded hover:bg-vscode-accent text-vscode-muted hover:text-white transition-colors"
              title="Copy Restaurant ID"
            >
              {copied ? <Check size={14} className="text-emerald-400" /> : <Copy size={14} />}
            </button>
          </div>
        </div>

        {/* Action Button */}
        <div className="flex justify-end pt-2">
          <button
            type="submit"
            disabled={saving}
            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold py-2.5 px-6 rounded-lg text-xs shadow-md transition-all flex items-center gap-2"
          >
            {saving ? (
              <>
                <RefreshCw size={14} className="animate-spin" />
                <span>Saving to Online App...</span>
              </>
            ) : (
              <>
                <Save size={14} />
                <span>Save Profile Settings</span>
              </>
            )}
          </button>
        </div>
      </form>
    </div>
  );
};

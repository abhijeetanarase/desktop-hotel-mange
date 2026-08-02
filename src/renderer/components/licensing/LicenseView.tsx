import React, { useState, useEffect } from 'react';
import { 
  CreditCard, 
  CheckCircle2, 
  Clock, 
  AlertTriangle, 
  Download, 
  FileText,
  RefreshCw,
  ExternalLink,
  ShieldCheck,
  Calendar
} from 'lucide-react';
import { LicenseStatus } from '../../types/electron';

interface LicenseViewProps {
  licenseStatus: LicenseStatus;
  onActivateKey?: (key: string) => Promise<{ success: boolean; message: string; license?: LicenseStatus }>;
  onExpireSubscription?: () => void;
  onRenewSubscription?: () => void;
}

interface CloudSubscriptionItem {
  _id: string;
  razorpay_order_id?: string;
  razorpay_payment_id?: string;
  status: string;
  startDate: string;
  endDate: string;
  createdAt: string;
  plan_id?: {
    name?: string;
    price?: number;
    durationInDays?: number;
    features?: string[];
  };
}

export const LicenseView: React.FC<LicenseViewProps> = ({
  licenseStatus,
  onExpireSubscription,
  onRenewSubscription,
}) => {
  const [cloudSubs, setCloudSubs] = useState<CloudSubscriptionItem[]>([]);
  const [activePlan, setActivePlan] = useState<any>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [cloudDaysLeft, setCloudDaysLeft] = useState<number | null>(null);
  const [cloudIsExpired, setCloudIsExpired] = useState<boolean | null>(null);

  const fetchCloudSubscription = async () => {
    setLoading(true);
    setError(null);
    try {
      const userStr = localStorage.getItem('desktop_auth_user');
      const tokenStr = localStorage.getItem('desktop_auth_token');
      const userObj = userStr ? JSON.parse(userStr) : null;
      const email = userObj?.email || '';
      const token = tokenStr || userObj?.token || `desktop-auth-jwt-${email}`;

      const res = await fetch('http://localhost:3000/api/subscription', {
        headers: {
          'Authorization': `Bearer ${token}`,
          'x-desktop-user-email': email,
          'x-desktop-token': token,
        },
        cache: 'no-store',
      });

      if (!res.ok) {
        throw new Error(`Cloud server returned ${res.status}`);
      }

      const data = await res.json();
      setCloudSubs(Array.isArray(data.subscriptions) ? data.subscriptions : []);
      setActivePlan(data.plan || data.activeSubscription?.plan_id || null);
      if (typeof data.daysLeft === 'number') {
        setCloudDaysLeft(data.daysLeft);
      }
      if (typeof data.isExpired === 'boolean') {
        setCloudIsExpired(data.isExpired);
      }
    } catch (err: any) {
      console.error('[LicenseView] Error fetching cloud subscription:', err);
      setError('Could not connect to online subscription API. Showing local license status.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchCloudSubscription();
  }, []);

  const isExpired = cloudIsExpired !== null ? cloudIsExpired : licenseStatus.daysRemaining <= 0;
  const daysLeft = cloudDaysLeft !== null ? cloudDaysLeft : licenseStatus.daysRemaining;

  const planName = activePlan?.name || (
    licenseStatus.licenseType === 'ENTERPRISE_PRO' ? 'Enterprise Pro Plan' :
    licenseStatus.licenseType === 'LIFETIME' ? 'Lifetime Plan' :
    licenseStatus.licenseType.replace('_', ' ')
  );

  const planPrice = activePlan?.price !== undefined ? `₹${activePlan.price.toLocaleString()}` : '₹4,999';
  const planDuration = activePlan?.durationInDays ? `${activePlan.durationInDays} Days` : '365 Days';

  const handleDownloadInvoice = (item: CloudSubscriptionItem) => {
    const txId = item.razorpay_payment_id || item.razorpay_order_id || item._id;
    alert(`Downloading Invoice for Transaction: ${txId}\nPlan: ${item.plan_id?.name || 'Subscription Plan'} (₹${item.plan_id?.price || 0})`);
  };

  const handleOpenOnlineBilling = () => {
    window.open('http://localhost:3000/billing', '_blank');
  };

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-6 select-none">
      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-600 text-white font-bold shadow">
            <CreditCard size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Subscription & Payment History</h2>
            <p className="text-xs text-vscode-muted">
              Live cloud subscription integration and verified payment records for your restaurant.
            </p>
          </div>
        </div>

        {/* Action Controls in Header */}
        <div className="flex items-center gap-2.5">
          <button
            onClick={fetchCloudSubscription}
            disabled={loading}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-md bg-vscode-button/20 hover:bg-vscode-button/30 border border-vscode-border text-xs font-semibold text-vscode-text transition-colors"
          >
            <RefreshCw size={14} className={loading ? 'animate-spin text-emerald-400' : ''} />
            <span>Refresh</span>
          </button>

          {onExpireSubscription && !isExpired && (
            <button
              onClick={onExpireSubscription}
              className="px-2.5 py-1.5 rounded-md bg-red-500/20 hover:bg-red-500/30 text-red-400 border border-red-500/40 font-bold text-xs transition-colors"
              title="Test subscription expiration and login redirect"
            >
              Test: Expire Plan
            </button>
          )}

          <span className="text-xs text-vscode-muted ml-2">Status:</span>
          <span
            className={`px-3 py-1 rounded-md text-xs font-bold border flex items-center gap-1.5 ${
              isExpired
                ? 'bg-red-500/20 border-red-500 text-red-400'
                : 'bg-emerald-500/20 border-emerald-500 text-emerald-400'
            }`}
          >
            {isExpired ? <AlertTriangle size={14} /> : <CheckCircle2 size={14} />}
            <span>{isExpired ? 'EXPIRED' : 'ACTIVE'}</span>
          </span>
        </div>
      </div>

      {error && (
        <div className="p-4 rounded-lg bg-amber-500/10 border border-amber-500/40 text-amber-300 text-xs flex items-center justify-between">
          <div className="flex items-center gap-2">
            <AlertTriangle size={16} className="text-amber-400 flex-shrink-0" />
            <span>{error}</span>
          </div>
          <button
            onClick={fetchCloudSubscription}
            className="px-2.5 py-1 rounded bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 font-semibold"
          >
            Retry
          </button>
        </div>
      )}

      {/* Current Active Plan Card */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="md:col-span-2 bg-vscode-sidebar p-6 rounded-xl border border-vscode-border shadow-lg flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 right-0 p-6 opacity-5 pointer-events-none">
            <ShieldCheck size={140} className="text-white" />
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <span className="text-xs font-semibold uppercase tracking-wider text-vscode-muted">
                Current Plan Details
              </span>
              <span className="inline-flex items-center gap-1 text-xs font-mono bg-vscode-editor px-2.5 py-0.5 rounded border border-vscode-border text-emerald-400">
                <Clock size={12} />
                <span>{planDuration} Billing Cycle</span>
              </span>
            </div>

            <h3 className="text-2xl font-extrabold text-white tracking-tight mt-1">
              {planName}
            </h3>
            <div className="text-3xl font-black text-emerald-400 mt-1">
              {planPrice} <span className="text-xs font-normal text-vscode-muted">/ cycle</span>
            </div>
          </div>

          <div className="mt-8 pt-4 border-t border-vscode-border flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-6">
              <div>
                <span className="text-[11px] text-vscode-muted block">Days Remaining</span>
                <span className={`text-base font-bold ${isExpired ? 'text-red-400' : 'text-emerald-400'}`}>
                  {isExpired ? '0 Days (Expired)' : `${daysLeft} Days`}
                </span>
              </div>

              <div>
                <span className="text-[11px] text-vscode-muted block">Cloud Synchronized</span>
                <span className="text-base font-bold text-white">
                  {cloudSubs.length > 0 ? 'Connected' : 'Local Fallback'}
                </span>
              </div>
            </div>

            <button
              onClick={handleOpenOnlineBilling}
              className="flex items-center gap-2 px-4 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white font-bold text-xs shadow transition-all"
            >
              <span>Manage & Renew Plan Online</span>
              <ExternalLink size={14} />
            </button>
          </div>
        </div>

        {/* Quick Subscription Info / Help Card */}
        <div className="bg-vscode-sidebar p-6 rounded-xl border border-vscode-border shadow-lg flex flex-col justify-between">
          <div className="space-y-3">
            <div className="w-10 h-10 rounded-lg bg-vscode-accent/20 border border-vscode-accent/30 flex items-center justify-center text-vscode-accent">
              <ShieldCheck size={22} />
            </div>
            <h4 className="text-base font-bold text-white tracking-tight">
              Cloud License Security
            </h4>
            <p className="text-xs text-vscode-muted leading-relaxed">
              Your subscription is securely synced with your online cloud account. Once an active subscription expires, POS billing and table management are automatically locked across all desktop clients.
            </p>
          </div>

          <div className="pt-4 border-t border-vscode-border text-[11px] text-vscode-muted space-y-1">
            <div className="flex justify-between">
              <span>Auto-Renew Status:</span>
              <span className="text-white font-semibold">Online Portal</span>
            </div>
            <div className="flex justify-between">
              <span>Device Lockout:</span>
              <span className="text-emerald-400 font-semibold">Enforced (HTTP 402)</span>
            </div>
          </div>
        </div>
      </div>

      {/* Payment History Table - Real Live Cloud Data */}
      <div className="bg-vscode-sidebar rounded-xl border border-vscode-border shadow-lg overflow-hidden">
        <div className="p-5 border-b border-vscode-border flex items-center justify-between">
          <div>
            <h3 className="text-base font-bold text-white">Payment & Renewal History</h3>
            <p className="text-xs text-vscode-muted">
              Complete transaction log retrieved from your online restaurant account.
            </p>
          </div>
          <span className="text-xs text-vscode-muted font-mono">
            {cloudSubs.length} {cloudSubs.length === 1 ? 'Record' : 'Records'}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-vscode-border bg-vscode-editor/40 text-xs text-vscode-muted font-semibold">
                <th className="py-3 px-5">Date</th>
                <th className="py-3 px-5">Transaction ID / Order ID</th>
                <th className="py-3 px-5">Plan</th>
                <th className="py-3 px-5">Amount</th>
                <th className="py-3 px-5">Status</th>
                <th className="py-3 px-5 text-right">Invoice</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-vscode-border text-xs">
              {loading ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-vscode-muted">
                    <div className="flex items-center justify-center gap-2">
                      <RefreshCw size={16} className="animate-spin text-emerald-400" />
                      <span>Loading subscription history from cloud...</span>
                    </div>
                  </td>
                </tr>
              ) : cloudSubs.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-12 text-center text-vscode-muted">
                    <div className="flex flex-col items-center gap-2">
                      <FileText size={28} className="text-vscode-muted/40" />
                      <span className="font-semibold text-vscode-text">No Subscription Records Found</span>
                      <span className="text-[11px] text-vscode-muted">
                        No payment transactions have been recorded in the online database for this restaurant yet.
                      </span>
                    </div>
                  </td>
                </tr>
              ) : (
                cloudSubs.map((sub) => {
                  const txId = sub.razorpay_payment_id || sub.razorpay_order_id || sub._id;
                  const dateStr = new Date(sub.createdAt || sub.startDate).toLocaleDateString(undefined, {
                    year: 'numeric',
                    month: 'short',
                    day: 'numeric',
                  });
                  const planTitle = sub.plan_id?.name || 'Subscription Plan';
                  const amountStr = sub.plan_id?.price !== undefined ? `₹${sub.plan_id.price.toLocaleString()}` : '₹0';
                  const isSubExpired = sub.status === 'expired' || new Date(sub.endDate).getTime() < Date.now();

                  return (
                    <tr key={sub._id} className="hover:bg-vscode-editor/40 transition-colors">
                      <td className="py-3 px-5 font-mono text-white whitespace-nowrap">
                        <div className="flex items-center gap-2">
                          <Calendar size={13} className="text-vscode-muted" />
                          <span>{dateStr}</span>
                        </div>
                      </td>
                      <td className="py-3 px-5 font-mono text-vscode-muted truncate max-w-[180px]">
                        {txId}
                      </td>
                      <td className="py-3 px-5 font-semibold text-white">
                        {planTitle}
                      </td>
                      <td className="py-3 px-5 font-mono font-bold text-emerald-400">
                        {amountStr}
                      </td>
                      <td className="py-3 px-5">
                        <span
                          className={`inline-flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${
                            isSubExpired
                              ? 'bg-red-500/10 border-red-500/30 text-red-400'
                              : 'bg-emerald-500/10 border-emerald-500/30 text-emerald-400'
                          }`}
                        >
                          {isSubExpired ? 'Expired' : sub.status}
                        </span>
                      </td>
                      <td className="py-3 px-5 text-right">
                        <button
                          onClick={() => handleDownloadInvoice(sub)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded bg-vscode-button/20 hover:bg-vscode-button/30 border border-vscode-border text-xs text-vscode-text transition-colors"
                        >
                          <Download size={13} />
                          <span>Invoice</span>
                        </button>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};

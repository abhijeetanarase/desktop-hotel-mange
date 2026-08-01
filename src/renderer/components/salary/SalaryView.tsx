import React, { useState, useEffect } from 'react';
import { Banknote, Calculator, Settings, Plus, Printer, Calendar, User, TrendingUp, DollarSign, Wallet, ArrowDown, ArrowUp } from 'lucide-react';
export interface AttendanceRecord {
  id?: string;
  userId: string;
  date: string;
  status: 'present' | 'absent' | 'half-day' | 'leave';
  checkIn?: string;
  checkOut?: string;
  overtimeHours?: number;
  notes?: string;
}

export interface SalaryConfigRecord {
  id?: string;
  userId: string;
  userName?: string;
  baseSalary: number;
  dailyRate: number;
  hourlyRate?: number;
  overtimeRatePerHour: number;
  allowances: number;
  deductions?: number;
  fixedDeductions?: number;
  salaryType: 'monthly' | 'daily' | 'hourly';
}

export interface SalaryAdvanceRecord {
  id?: string;
  userId: string;
  date: string;
  amount: number;
  month: string;
  notes?: string;
}

interface StaffUser {
  id: string;
  name: string;
  role: string;
}

const DEFAULT_STAFF: StaffUser[] = [
  { id: 'u1', name: 'Rahul Sharma', role: 'manager' },
  { id: 'u2', name: 'Priya Verma', role: 'cashier' },
  { id: 'u3', name: 'Amit Kumar', role: 'kitchen' },
  { id: 'u4', name: 'Suresh Patel', role: 'waiter' },
];

export const SalaryView: React.FC = () => {
  const [selectedUser, setSelectedUser] = useState<string>('u1');
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );

  const [salaryConfig, setSalaryConfig] = useState<SalaryConfigRecord>({
    userId: 'u1',
    userName: 'Rahul Sharma',
    baseSalary: 35000,
    salaryType: 'monthly',
    dailyRate: 1166,
    overtimeRatePerHour: 200,
    allowances: 2500,
    fixedDeductions: 1200,
  });

  const [advances, setAdvances] = useState<SalaryAdvanceRecord[]>([]);

  // Modals
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);

  // Forms
  const [configForm, setConfigForm] = useState({
    baseSalary: 35000,
    dailyRate: 1166,
    overtimeRatePerHour: 200,
    allowances: 2500,
    fixedDeductions: 1200,
  });

  const [advanceForm, setAdvanceForm] = useState({
    amount: 5000,
    reason: 'Festive Advance',
  });

  // Calculated Stats State
  const [calcResult, setCalcResult] = useState<{
    presentCount: number;
    halfDayCount: number;
    absentCount: number;
    paidLeaveCount: number;
    totalOvertimeHours: number;
    effectivePayableDays: number;
    earnedBaseSalary: number;
    overtimeEarnings: number;
    totalGrossSalary: number;
    totalAdvancesTaken: number;
    totalDeductions: number;
    netSalaryPayable: number;
  }>({
    presentCount: 0,
    halfDayCount: 0,
    absentCount: 0,
    paidLeaveCount: 0,
    totalOvertimeHours: 0,
    effectivePayableDays: 0,
    earnedBaseSalary: 0,
    overtimeEarnings: 0,
    totalGrossSalary: 0,
    totalAdvancesTaken: 0,
    totalDeductions: 0,
    netSalaryPayable: 0,
  });

  useEffect(() => {
    computeOfflineSalary();
  }, [selectedUser, selectedMonth]);

  const computeOfflineSalary = async () => {
    // 1. Get Config
    let cfgs: any[] = [];
    if (window.electronAPI?.getSalaryConfigs) {
      try {
        cfgs = await window.electronAPI.getSalaryConfigs();
      } catch (err) {
        console.warn('IPC getSalaryConfigs error:', err);
      }
    }
    let userCfg = cfgs.find((c) => c.userId === selectedUser);
    if (!userCfg) {
      const selectedStaffObj = DEFAULT_STAFF.find((s) => s.id === selectedUser);
      userCfg = {
        userId: selectedUser,
        userName: selectedStaffObj?.name || 'Employee',
        baseSalary: 30000,
        salaryType: 'monthly',
        dailyRate: 1000,
        overtimeRatePerHour: 200,
        allowances: 2000,
        fixedDeductions: 1000,
      };
    }
    setSalaryConfig(userCfg);
    setConfigForm({
      baseSalary: userCfg.baseSalary,
      dailyRate: userCfg.dailyRate,
      overtimeRatePerHour: userCfg.overtimeRatePerHour,
      allowances: userCfg.allowances,
      fixedDeductions: userCfg.fixedDeductions,
    });

    // 2. Get Advances
    let advList: any[] = [];
    if (window.electronAPI?.getSalaryAdvances) {
      try {
        advList = await window.electronAPI.getSalaryAdvances(selectedUser, selectedMonth);
      } catch (err) {
        console.warn('IPC getSalaryAdvances error:', err);
      }
    }
    setAdvances(advList);

    // 3. Compute Attendance Stats
    let allAtt: any[] = [];
    if (window.electronAPI?.getAttendance) {
      try {
        allAtt = await window.electronAPI.getAttendance();
      } catch (err) {
        console.warn('IPC getAttendance error:', err);
      }
    }
    const userMonthAtt = allAtt.filter(
      (a) => a.userId === selectedUser && a.date.startsWith(selectedMonth)
    );

    let presentCount = 0;
    let halfDayCount = 0;
    let absentCount = 0;
    let paidLeaveCount = 0;
    let totalOvertimeHours = 0;

    userMonthAtt.forEach((a) => {
      if (a.status === 'present') presentCount += 1;
      else if (a.status === 'half_day') halfDayCount += 1;
      else if (a.status === 'absent') absentCount += 1;
      else if (a.status === 'paid_leave') paidLeaveCount += 1;

      if (a.overtimeHours) totalOvertimeHours += Number(a.overtimeHours);
    });

    const [yrStr, moStr] = selectedMonth.split('-');
    const totalDaysInMonth = new Date(parseInt(yrStr), parseInt(moStr), 0).getDate();
    const effectivePayableDays = presentCount + halfDayCount * 0.5 + paidLeaveCount;

    const dailyRate = userCfg.dailyRate || Math.round((userCfg.baseSalary / totalDaysInMonth) * 100) / 100;
    const earnedBaseSalary = Math.round((userCfg.baseSalary / totalDaysInMonth) * effectivePayableDays);
    const overtimeEarnings = Math.round(totalOvertimeHours * userCfg.overtimeRatePerHour);
    const totalGrossSalary = Math.round(earnedBaseSalary + overtimeEarnings + userCfg.allowances);

    const totalAdvancesTaken = advList.reduce((sum, a) => sum + (a.amount || 0), 0);
    const totalDeductions = Math.round(userCfg.fixedDeductions + totalAdvancesTaken);
    const netSalaryPayable = Math.max(0, totalGrossSalary - totalDeductions);

    setCalcResult({
      presentCount,
      halfDayCount,
      absentCount,
      paidLeaveCount,
      totalOvertimeHours,
      effectivePayableDays,
      earnedBaseSalary,
      overtimeEarnings,
      totalGrossSalary,
      totalAdvancesTaken,
      totalDeductions,
      netSalaryPayable,
    });
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedStaffObj = DEFAULT_STAFF.find((s) => s.id === selectedUser);
    const updated: SalaryConfigRecord = {
      userId: selectedUser,
      userName: selectedStaffObj?.name || 'Employee',
      baseSalary: configForm.baseSalary,
      salaryType: 'monthly',
      dailyRate: configForm.dailyRate,
      overtimeRatePerHour: configForm.overtimeRatePerHour,
      allowances: configForm.allowances,
      fixedDeductions: configForm.fixedDeductions,
    };

    if (window.electronAPI?.saveSalaryConfig) {
      await window.electronAPI.saveSalaryConfig(updated);
      window.electronAPI.triggerManualSync();
    }
    setIsConfigModalOpen(false);
    await computeOfflineSalary();
  };

  const handleRecordAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    const advance = {
      userId: selectedUser,
      month: selectedMonth,
      amount: advanceForm.amount,
      reason: advanceForm.reason,
      date: new Date().toISOString(),
    };

    if (window.electronAPI?.addSalaryAdvance) {
      await window.electronAPI.addSalaryAdvance(advance);
      window.electronAPI.triggerManualSync();
    }

    setIsAdvanceModalOpen(false);
    await computeOfflineSalary();
  };

  const currentStaffObj = DEFAULT_STAFF.find((s) => s.id === selectedUser);

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-6 select-none">
      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-600 text-white font-bold">
            <Banknote size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Offline Payroll & Salary Calculator</h2>
            <p className="text-xs text-vscode-muted">
              Calculate overall employee monthly salary offline based on local attendance, overtime hours, and advances.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-1.5 bg-vscode-editor border border-vscode-border px-2.5 py-1 rounded text-xs">
            <User size={14} className="text-vscode-muted" />
            <select
              value={selectedUser}
              onChange={(e) => setSelectedUser(e.target.value)}
              className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
            >
              {DEFAULT_STAFF.map((s) => (
                <option key={s.id} value={s.id} className="bg-vscode-sidebar">
                  {s.name} ({s.role})
                </option>
              ))}
            </select>
          </div>

          <div className="flex items-center gap-1.5 bg-vscode-editor border border-vscode-border px-2.5 py-1 rounded text-xs">
            <Calendar size={14} className="text-vscode-muted" />
            <input
              type="month"
              value={selectedMonth}
              onChange={(e) => setSelectedMonth(e.target.value)}
              className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
            />
          </div>

          <button
            onClick={() => setIsConfigModalOpen(true)}
            className="p-2 rounded bg-vscode-hover hover:bg-vscode-accent text-vscode-text hover:text-white border border-vscode-border transition-all"
            title="Configure Salary Settings"
          >
            <Settings size={16} />
          </button>
        </div>
      </div>

      {/* Summary Cards Grid */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
        <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-1.5">
          <div className="flex justify-between items-center text-vscode-muted uppercase font-bold text-[10px]">
            <span>Earned Base Salary</span>
            <Wallet size={16} className="text-sky-400" />
          </div>
          <div className="text-xl font-bold font-mono text-white">
            ₹{calcResult.earnedBaseSalary.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-vscode-muted">
            {calcResult.effectivePayableDays} Payable Days
          </div>
        </div>

        <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-1.5">
          <div className="flex justify-between items-center text-vscode-muted uppercase font-bold text-[10px]">
            <span>OT & Allowances</span>
            <ArrowUp size={16} className="text-emerald-400" />
          </div>
          <div className="text-xl font-bold font-mono text-emerald-400">
            +₹{(calcResult.overtimeEarnings + salaryConfig.allowances).toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-vscode-muted">
            OT: {calcResult.totalOvertimeHours}h | Bonus: ₹{salaryConfig.allowances}
          </div>
        </div>

        <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-1.5">
          <div className="flex justify-between items-center text-vscode-muted uppercase font-bold text-[10px]">
            <span>Total Deductions</span>
            <ArrowDown size={16} className="text-rose-400" />
          </div>
          <div className="text-xl font-bold font-mono text-rose-400">
            -₹{calcResult.totalDeductions.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-vscode-muted">
            Adv: ₹{calcResult.totalAdvancesTaken} | Fixed: ₹{salaryConfig.fixedDeductions}
          </div>
        </div>

        <div className="bg-gradient-to-br from-emerald-700 to-teal-800 p-4 rounded-lg text-white shadow-lg space-y-1.5 border border-emerald-500">
          <div className="flex justify-between items-center text-emerald-200 uppercase font-bold text-[10px]">
            <span>Net Payable Salary</span>
            <DollarSign size={18} className="text-emerald-300" />
          </div>
          <div className="text-2xl font-black font-mono">
            ₹{calcResult.netSalaryPayable.toLocaleString('en-IN')}
          </div>
          <div className="text-[10px] text-emerald-200 font-medium">
            Payout for {currentStaffObj?.name}
          </div>
        </div>
      </div>

      {/* Action Toolbar */}
      <div className="flex items-center justify-between bg-vscode-sidebar p-4 rounded-lg border border-vscode-border text-xs">
        <div className="font-semibold text-vscode-text">
          Calculation Breakdown for <span className="text-emerald-400 font-bold">{currentStaffObj?.name}</span> ({selectedMonth})
        </div>
        <div className="flex gap-3">
          <button
            onClick={() => setIsAdvanceModalOpen(true)}
            className="px-3 py-1.5 rounded bg-vscode-hover hover:bg-vscode-border text-vscode-text text-xs font-semibold flex items-center gap-1.5 transition-all"
          >
            <Plus size={14} className="text-rose-400" />
            Record Advance
          </button>
          <button
            onClick={() => setIsPayslipModalOpen(true)}
            className="px-4 py-1.5 rounded bg-vscode-accent text-white font-bold text-xs flex items-center gap-1.5 hover:opacity-90 shadow"
          >
            <Printer size={14} />
            Print Offline Payslip
          </button>
        </div>
      </div>

      {/* Salary Config Modal */}
      {isConfigModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-vscode-sidebar border border-vscode-border rounded-lg max-w-md w-full p-5 space-y-4 text-xs text-vscode-text">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Settings size={18} className="text-vscode-accent" />
              Configure Employee Salary Settings
            </h3>

            <form onSubmit={handleSaveConfig} className="space-y-3">
              <div className="space-y-1">
                <label className="text-vscode-muted font-medium">Base Monthly Salary (₹)</label>
                <input
                  type="number"
                  value={configForm.baseSalary}
                  onChange={(e) => setConfigForm({ ...configForm, baseSalary: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white font-mono"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-vscode-muted font-medium">Daily Rate (₹)</label>
                  <input
                    type="number"
                    value={configForm.dailyRate}
                    onChange={(e) => setConfigForm({ ...configForm, dailyRate: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-vscode-muted font-medium">Overtime Rate / Hr (₹)</label>
                  <input
                    type="number"
                    value={configForm.overtimeRatePerHour}
                    onChange={(e) => setConfigForm({ ...configForm, overtimeRatePerHour: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-vscode-muted font-medium">Allowances (₹)</label>
                  <input
                    type="number"
                    value={configForm.allowances}
                    onChange={(e) => setConfigForm({ ...configForm, allowances: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white font-mono"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-vscode-muted font-medium">Fixed Deductions (₹)</label>
                  <input
                    type="number"
                    value={configForm.fixedDeductions}
                    onChange={(e) => setConfigForm({ ...configForm, fixedDeductions: parseFloat(e.target.value) || 0 })}
                    className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white font-mono"
                  />
                </div>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsConfigModalOpen(false)}
                  className="px-3 py-1.5 rounded bg-vscode-hover text-vscode-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-emerald-600 text-white font-bold"
                >
                  Save Rules
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Record Advance Modal */}
      {isAdvanceModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-vscode-sidebar border border-vscode-border rounded-lg max-w-md w-full p-5 space-y-4 text-xs text-vscode-text">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Plus size={18} className="text-rose-400" />
              Record Offline Salary Advance
            </h3>

            <form onSubmit={handleRecordAdvance} className="space-y-3">
              <div className="space-y-1">
                <label className="text-vscode-muted font-medium">Advance Amount (₹)</label>
                <input
                  type="number"
                  value={advanceForm.amount}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, amount: parseFloat(e.target.value) || 0 })}
                  className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white font-mono"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-vscode-muted font-medium">Reason / Description</label>
                <input
                  type="text"
                  value={advanceForm.reason}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, reason: e.target.value })}
                  className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAdvanceModalOpen(false)}
                  className="px-3 py-1.5 rounded bg-vscode-hover text-vscode-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-rose-600 text-white font-bold"
                >
                  Record Payment
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Printable Payslip Modal */}
      {isPayslipModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-white text-slate-900 rounded-lg shadow-2xl max-w-xl w-full p-6 space-y-5 text-xs">
            <div className="flex justify-between items-center border-b pb-3">
              <div>
                <h3 className="text-lg font-bold text-slate-900">OFFLINE SALARY PAYSLIP</h3>
                <p className="text-[11px] text-slate-500">{selectedMonth}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => window.print()}
                  className="px-3 py-1.5 bg-slate-900 text-white font-bold rounded flex items-center gap-1"
                >
                  <Printer size={14} /> Print
                </button>
                <button
                  onClick={() => setIsPayslipModalOpen(false)}
                  className="px-3 py-1.5 bg-slate-200 text-slate-800 font-bold rounded"
                >
                  Close
                </button>
              </div>
            </div>

            <div className="bg-slate-100 p-3 rounded flex justify-between">
              <div>
                <div className="text-slate-500 font-medium">Employee Name:</div>
                <div className="font-bold text-slate-900">{currentStaffObj?.name}</div>
                <div className="text-slate-500 capitalize">{currentStaffObj?.role}</div>
              </div>
              <div className="text-right">
                <div className="text-slate-500 font-medium">Payable Days:</div>
                <div className="font-bold text-slate-900">{calcResult.effectivePayableDays} Days</div>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <div className="font-bold text-emerald-700 uppercase text-[10px] border-b pb-1">Earnings</div>
                <div className="flex justify-between">
                  <span>Earned Base</span>
                  <span className="font-mono font-bold">₹{calcResult.earnedBaseSalary}</span>
                </div>
                <div className="flex justify-between">
                  <span>Overtime Pay</span>
                  <span className="font-mono font-bold">₹{calcResult.overtimeEarnings}</span>
                </div>
                <div className="flex justify-between">
                  <span>Allowances</span>
                  <span className="font-mono font-bold">₹{salaryConfig.allowances}</span>
                </div>
              </div>

              <div className="space-y-2">
                <div className="font-bold text-rose-700 uppercase text-[10px] border-b pb-1">Deductions</div>
                <div className="flex justify-between">
                  <span>Salary Advances</span>
                  <span className="font-mono font-bold">₹{calcResult.totalAdvancesTaken}</span>
                </div>
                <div className="flex justify-between">
                  <span>Fixed Deductions</span>
                  <span className="font-mono font-bold">₹{salaryConfig.fixedDeductions}</span>
                </div>
              </div>
            </div>

            <div className="bg-slate-900 text-white p-3 rounded flex justify-between items-center font-bold">
              <span>NET PAYABLE SALARY</span>
              <span className="text-lg font-mono text-emerald-400">₹{calcResult.netSalaryPayable.toLocaleString('en-IN')}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

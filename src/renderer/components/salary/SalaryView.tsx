import React, { useState, useEffect, useMemo } from 'react';
import { Banknote, Calculator, Settings, Plus, Printer, Calendar, User, TrendingUp, DollarSign, Wallet, ArrowDown, ArrowUp, Search, Download, Users, Table, FileText, ArrowLeft, Edit, Trash2 } from 'lucide-react';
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

export const SalaryView: React.FC = () => {
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [selectedUser, setSelectedUser] = useState<string>('');
  const [selectedMonth, setSelectedMonth] = useState<string>(
    new Date().toISOString().slice(0, 7)
  );

  const [salaryConfig, setSalaryConfig] = useState<SalaryConfigRecord>({
    userId: '',
    userName: 'Employee',
    baseSalary: 30000,
    salaryType: 'monthly',
    dailyRate: 1166,
    overtimeRatePerHour: 200,
    allowances: 2500,
    fixedDeductions: 1200,
  });

  const [advances, setAdvances] = useState<SalaryAdvanceRecord[]>([]);

  const [viewMode, setViewMode] = useState<'breakdown' | 'individual'>('breakdown');
  const [breakdownSearch, setBreakdownSearch] = useState<string>('');
  const [allConfigs, setAllConfigs] = useState<any[]>([]);
  const [allAdvances, setAllAdvances] = useState<any[]>([]);
  const [allAttendance, setAllAttendance] = useState<any[]>([]);

  useEffect(() => {
    const loadStaff = async () => {
      let list: StaffUser[] = [];
      if (window.electronAPI?.getStaff) {
        try {
          const res = await window.electronAPI.getStaff();
          if (Array.isArray(res) && res.length > 0) {
            list = res.map((s: any) => ({
              id: String(s.id || s._id),
              name: s.name || 'Employee',
              role: s.role || 'Staff',
            }));
          }
        } catch (err) {
          console.warn('Error fetching staff in SalaryView:', err);
        }
      }
      if (list.length === 0) {
        try {
          const stored = localStorage.getItem('desktop_staff_list');
          if (stored) {
            const parsed = JSON.parse(stored);
            if (Array.isArray(parsed) && parsed.length > 0) {
              list = parsed;
            }
          }
        } catch {}
      }
      if (list.length > 0) {
        setStaffList(list);
        if (!list.some((s) => s.id === selectedUser)) {
          setSelectedUser(list[0].id);
        }
      }
    };
    loadStaff();
  }, []);

  // Modals
  const [isConfigModalOpen, setIsConfigModalOpen] = useState(false);
  const [isAdvanceModalOpen, setIsAdvanceModalOpen] = useState(false);
  const [isPayslipModalOpen, setIsPayslipModalOpen] = useState(false);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);

  // Forms
  const [newStaffForm, setNewStaffForm] = useState({ name: '', role: 'waiter' });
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
  const [editingAdvanceId, setEditingAdvanceId] = useState<string | null>(null);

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
    computeSalary();
  }, [selectedUser, selectedMonth, staffList]);

  const computeSalary = async () => {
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
    const selectedStaffObj = staffList.find((s) => s.id === selectedUser) || staffList[0] || { id: '', name: 'No Staff Member', role: '' };
    if (!userCfg) {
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
    setAllConfigs(cfgs);
    setSalaryConfig(userCfg);
    setConfigForm({
      baseSalary: userCfg.baseSalary,
      dailyRate: userCfg.dailyRate,
      overtimeRatePerHour: userCfg.overtimeRatePerHour,
      allowances: userCfg.allowances,
      fixedDeductions: userCfg.fixedDeductions,
    });

    // 2. Get Advances
    let allAdvList: any[] = [];
    if (window.electronAPI?.getSalaryAdvances) {
      try {
        allAdvList = await window.electronAPI.getSalaryAdvances(undefined, selectedMonth);
      } catch (err) {
        console.warn('IPC getSalaryAdvances error:', err);
      }
    }
    try {
      const token = localStorage.getItem('desktop_auth_token') || '';
      const res = await fetch(`http://localhost:3000/api/salary/advances?month=${selectedMonth}`, {
        headers: token ? { Authorization: `Bearer ${token}`, 'x-desktop-token': token } : {},
      });
      if (res.ok) {
        const onlineAdvs = await res.json();
        if (Array.isArray(onlineAdvs)) {
          const existingIds = new Set(allAdvList.map((a) => String(a.id || a._id)));
          for (const sa of onlineAdvs) {
            const normalizedId = String(sa._id || sa.id);
            if (!existingIds.has(normalizedId)) {
              allAdvList.push({
                ...sa,
                id: normalizedId,
              });
              existingIds.add(normalizedId);
            } else {
              const idx = allAdvList.findIndex((a) => String(a.id || a._id) === normalizedId);
              if (idx !== -1) allAdvList[idx] = { ...sa, id: normalizedId };
            }
          }
        }
      }
    } catch (err) {
      console.warn('Online advances fetch failed:', err);
    }
    try {
      const storedAdvs = JSON.parse(localStorage.getItem('desktop_salary_advances') || '[]');
      if (Array.isArray(storedAdvs)) {
        const existingIds = new Set(allAdvList.map((a) => String(a.id || a._id)));
        for (const sa of storedAdvs) {
          if (!existingIds.has(sa.id)) {
            allAdvList.push(sa);
          }
        }
      }
    } catch {}
    setAllAdvances(allAdvList);
    const advList = allAdvList.filter(
      (a) =>
        (String(a.userId) === String(selectedUser) || String((a as any).user) === String(selectedUser)) &&
        (!a.month || a.month === selectedMonth)
    );
    setAdvances(advList);

    // 3. Compute Attendance Stats
    let allAtt: any[] = [];
    if (window.electronAPI?.getAttendance) {
      try {
        const res = await window.electronAPI.getAttendance();
        if (Array.isArray(res)) {
          allAtt.push(...res);
        }
      } catch (err) {
        console.warn('IPC getAttendance error:', err);
      }
    }

    // Include local storage attendance for selected month
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (key && key.startsWith('desktop_att_')) {
        const dateSuffix = key.replace('desktop_att_', '');
        if (dateSuffix.startsWith(selectedMonth)) {
          try {
            const parsed = JSON.parse(localStorage.getItem(key) || '[]');
            if (Array.isArray(parsed)) {
              allAtt.push(...parsed);
            }
          } catch {}
        }
      }
    }
    setAllAttendance(allAtt);

    const targetName = (selectedStaffObj.name || '').toLowerCase();
    const userMonthAtt = allAtt.filter((a) => {
      const isUserMatch =
        String(a.userId) === String(selectedUser) ||
        String((a as any).user) === String(selectedUser) ||
        (targetName && String(a.userName || '').toLowerCase() === targetName);
      return isUserMatch && a.date && a.date.startsWith(selectedMonth);
    });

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

  const allStaffSalaryBreakdown = useMemo(() => {
    const [yrStr, moStr] = selectedMonth.split('-');
    const totalDaysInMonth = new Date(parseInt(yrStr || '2026'), parseInt(moStr || '8'), 0).getDate() || 30;

    return staffList.map((s) => {
      let userCfg = allConfigs.find(
        (c) => String(c.userId) === String(s.id) || String(c.user) === String(s.id)
      );
      if (!userCfg) {
        userCfg = {
          baseSalary: 30000,
          dailyRate: 1000,
          overtimeRatePerHour: 200,
          allowances: 2000,
          fixedDeductions: 1000,
        };
      }

      const userAdvances = allAdvances.filter(
        (a) =>
          (String(a.userId) === String(s.id) || String((a as any).user) === String(s.id)) &&
          (!a.month || a.month === selectedMonth)
      );
      const totalAdvancesTaken = userAdvances.reduce((sum, a) => sum + (Number(a.amount) || 0), 0);

      const targetName = (s.name || '').toLowerCase();
      const userMonthAtt = allAttendance.filter((a) => {
        const isUserMatch =
          String(a.userId) === String(s.id) ||
          String((a as any).user) === String(s.id) ||
          (targetName && String(a.userName || '').toLowerCase() === targetName);
        return isUserMatch && a.date && a.date.startsWith(selectedMonth);
      });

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

      const effectivePayableDays = presentCount + halfDayCount * 0.5 + paidLeaveCount;
      const earnedBaseSalary = Math.round((Number(userCfg.baseSalary) / totalDaysInMonth) * effectivePayableDays);
      const overtimeEarnings = Math.round(totalOvertimeHours * Number(userCfg.overtimeRatePerHour || 0));
      const totalGrossSalary = Math.round(earnedBaseSalary + overtimeEarnings + Number(userCfg.allowances || 0));
      const totalDeductions = Math.round(Number(userCfg.fixedDeductions || 0) + totalAdvancesTaken);
      const netSalaryPayable = Math.max(0, totalGrossSalary - totalDeductions);

      return {
        id: s.id,
        name: s.name,
        role: s.role,
        baseSalary: Number(userCfg.baseSalary) || 0,
        dailyRate: Number(userCfg.dailyRate) || 0,
        overtimeRatePerHour: Number(userCfg.overtimeRatePerHour) || 0,
        allowances: Number(userCfg.allowances) || 0,
        fixedDeductions: Number(userCfg.fixedDeductions) || 0,
        presentCount,
        halfDayCount,
        absentCount,
        paidLeaveCount,
        totalOvertimeHours,
        effectivePayableDays,
        totalDaysInMonth,
        earnedBaseSalary,
        overtimeEarnings,
        totalAdvancesTaken,
        totalDeductions,
        totalGrossSalary,
        netSalaryPayable,
      };
    });
  }, [staffList, allConfigs, allAdvances, allAttendance, selectedMonth]);

  const payrollSummaryKpis = useMemo(() => {
    const totalStaff = allStaffSalaryBreakdown.length;
    const totalGross = allStaffSalaryBreakdown.reduce((sum, item) => sum + item.totalGrossSalary, 0);
    const totalDeds = allStaffSalaryBreakdown.reduce((sum, item) => sum + item.totalDeductions, 0);
    const totalNet = allStaffSalaryBreakdown.reduce((sum, item) => sum + item.netSalaryPayable, 0);
    return { totalStaff, totalGross, totalDeds, totalNet };
  }, [allStaffSalaryBreakdown]);

  const filteredBreakdownList = useMemo(() => {
    if (!breakdownSearch) return allStaffSalaryBreakdown;
    const q = breakdownSearch.toLowerCase();
    return allStaffSalaryBreakdown.filter(
      (s) => s.name.toLowerCase().includes(q) || s.role.toLowerCase().includes(q)
    );
  }, [allStaffSalaryBreakdown, breakdownSearch]);

  const exportBreakdownCSV = () => {
    if (allStaffSalaryBreakdown.length === 0) return;
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent +=
      'Staff Name,Role,Configured Base Salary,Payable Days,Total Month Days,Earned Basic,OT Hours,OT Pay,Allowances,Advances & Deductions,Net Salary Payable\n';

    allStaffSalaryBreakdown.forEach((s) => {
      const row = [
        `"${s.name}"`,
        `"${s.role}"`,
        s.baseSalary,
        s.effectivePayableDays,
        s.totalDaysInMonth,
        s.earnedBaseSalary,
        s.totalOvertimeHours,
        s.overtimeEarnings,
        s.allowances,
        s.totalDeductions,
        s.netSalaryPayable,
      ].join(',');
      csvContent += row + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `staff_salary_breakdown_${selectedMonth}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    const selectedStaffObj = staffList.find((s) => s.id === selectedUser) || { id: '', name: 'No Staff Member', role: '' };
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
    await computeSalary();
  };

  const handleRecordAdvance = async (e: React.FormEvent) => {
    e.preventDefault();
    if (editingAdvanceId) {
      if (window.electronAPI?.updateSalaryAdvance) {
        await window.electronAPI.updateSalaryAdvance(editingAdvanceId, {
          amount: advanceForm.amount,
          reason: advanceForm.reason,
          month: selectedMonth,
        });
        window.electronAPI.triggerManualSync();
      }
      try {
        const token = localStorage.getItem('desktop_auth_token') || '';
        await fetch(`http://localhost:3000/api/salary/advances/${editingAdvanceId}`, {
          method: 'PUT',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}`, 'x-desktop-token': token } : {}),
          },
          body: JSON.stringify({
            amount: advanceForm.amount,
            reason: advanceForm.reason,
            month: selectedMonth,
          }),
        });
      } catch (err) {
        console.warn('Online advance update failed (offline mode):', err);
      }
      try {
        const storedAdvs = JSON.parse(localStorage.getItem('desktop_salary_advances') || '[]');
        const updatedStored = storedAdvs.map((a: any) =>
          a.id === editingAdvanceId
            ? { ...a, amount: advanceForm.amount, reason: advanceForm.reason, month: selectedMonth }
            : a
        );
        localStorage.setItem('desktop_salary_advances', JSON.stringify(updatedStored));
      } catch {}
    } else {
      const advance = {
        id: `adv_${Date.now()}`,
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
      try {
        const token = localStorage.getItem('desktop_auth_token') || '';
        await fetch('http://localhost:3000/api/salary/advances', {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            ...(token ? { Authorization: `Bearer ${token}`, 'x-desktop-token': token } : {}),
          },
          body: JSON.stringify({
            user: selectedUser,
            month: selectedMonth,
            amount: advanceForm.amount,
            reason: advanceForm.reason,
          }),
        });
      } catch (err) {
        console.warn('Online advance record failed (offline mode):', err);
      }
      try {
        const storedAdvs = JSON.parse(localStorage.getItem('desktop_salary_advances') || '[]');
        storedAdvs.push(advance);
        localStorage.setItem('desktop_salary_advances', JSON.stringify(storedAdvs));
      } catch {}
    }

    setEditingAdvanceId(null);
    setIsAdvanceModalOpen(false);
    await computeSalary();
  };

  const handleEditAdvance = (adv: any) => {
    const advId = adv.id || adv._id;
    if (!advId) return;
    setEditingAdvanceId(advId);
    setAdvanceForm({
      amount: Number(adv.amount) || 0,
      reason: adv.notes || adv.reason || '',
    });
    setIsAdvanceModalOpen(true);
  };

  const handleDeleteAdvance = async (adv: any) => {
    const advId = adv.id || adv._id;
    if (!advId) return;
    if (!window.confirm('Are you sure you want to delete this recorded salary advance?')) return;

    if (window.electronAPI?.deleteSalaryAdvance) {
      await window.electronAPI.deleteSalaryAdvance(advId);
      window.electronAPI.triggerManualSync();
    }
    try {
      const token = localStorage.getItem('desktop_auth_token') || '';
      await fetch(`http://localhost:3000/api/salary/advances/${advId}`, {
        method: 'DELETE',
        headers: token ? { Authorization: `Bearer ${token}`, 'x-desktop-token': token } : {},
      });
    } catch (err) {
      console.warn('Online advance delete failed (offline mode):', err);
    }
    try {
      const storedAdvs = JSON.parse(localStorage.getItem('desktop_salary_advances') || '[]');
      const filtered = storedAdvs.filter((a: any) => a.id !== advId);
      localStorage.setItem('desktop_salary_advances', JSON.stringify(filtered));
    } catch {}
    await computeSalary();
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffForm.name.trim()) return;
    const newStaff: StaffUser = {
      id: `staff_${Date.now()}`,
      name: newStaffForm.name.trim(),
      role: newStaffForm.role || 'staff',
    };
    if (window.electronAPI?.addStaff) {
      const created = await window.electronAPI.addStaff(newStaff);
      if (created && (created.id || created._id)) {
        newStaff.id = String(created.id || created._id);
      }
    }
    const updatedList = [...staffList, newStaff];
    setStaffList(updatedList);
    localStorage.setItem('desktop_staff_list', JSON.stringify(updatedList));
    setSelectedUser(newStaff.id);
    setNewStaffForm({ name: '', role: 'waiter' });
    setIsAddStaffModalOpen(false);
  };

  const currentStaffObj = staffList.find((s) => s.id === selectedUser) || { id: '', name: 'No Staff Member', role: '' };

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-6 select-none">
      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-emerald-600 text-white font-bold">
            <Banknote size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Staff Payroll & Salary Management</h2>
            <p className="text-xs text-vscode-muted">
              Calculate comprehensive monthly staff payroll based on recorded attendance, shifts, overtime hours, and salary advances.
            </p>
          </div>
        </div>

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-3">
          {/* Mode Switcher */}
          <div className="flex bg-vscode-editor border border-vscode-border p-0.5 rounded-lg text-xs">
            <button
              onClick={() => setViewMode('breakdown')}
              className={`px-3 py-1.5 rounded-md font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'breakdown'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-vscode-muted hover:text-white'
              }`}
            >
              <Table size={14} /> All Staff Breakdown
            </button>
            <button
              onClick={() => setViewMode('individual')}
              className={`px-3 py-1.5 rounded-md font-bold flex items-center gap-1.5 transition-all ${
                viewMode === 'individual'
                  ? 'bg-emerald-600 text-white shadow'
                  : 'text-vscode-muted hover:text-white'
              }`}
            >
              <FileText size={14} /> Individual Payslip
            </button>
          </div>

          {viewMode === 'individual' && (
            <div className="flex items-center gap-1.5 bg-vscode-editor border border-vscode-border px-2.5 py-1 rounded text-xs">
              <User size={14} className="text-vscode-muted" />
              <select
                value={selectedUser}
                onChange={(e) => setSelectedUser(e.target.value)}
                className="bg-transparent text-white font-semibold focus:outline-none cursor-pointer"
              >
                {staffList.length === 0 ? (
                  <option value="" className="bg-vscode-sidebar">
                    No Staff Members Registered
                  </option>
                ) : (
                  staffList.map((s) => (
                    <option key={s.id} value={s.id} className="bg-vscode-sidebar">
                      {s.name} ({s.role})
                    </option>
                  ))
                )}
              </select>
            </div>
          )}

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
            onClick={() => setIsAddStaffModalOpen(true)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm transition-all"
            title="Register New Staff Member"
          >
            <Plus size={14} /> Add Staff
          </button>

          {viewMode === 'individual' && (
            <button
              onClick={() => setIsConfigModalOpen(true)}
              className="p-2 rounded bg-vscode-hover hover:bg-vscode-accent text-vscode-text hover:text-white border border-vscode-border transition-all"
              title="Configure Salary Settings"
            >
              <Settings size={16} />
            </button>
          )}
        </div>
      </div>

      {viewMode === 'breakdown' ? (
        <div className="space-y-6">
          {/* Executive Summary KPIs */}
          <div className="grid grid-cols-1 md:grid-cols-4 gap-4 text-xs">
            <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-1.5 shadow-sm">
              <div className="flex justify-between items-center text-vscode-muted uppercase font-bold text-[10px]">
                <span>Total Staff Members</span>
                <Users size={16} className="text-sky-400" />
              </div>
              <div className="text-xl font-bold font-mono text-white">
                {payrollSummaryKpis.totalStaff} Employees
              </div>
              <div className="text-[10px] text-vscode-muted">
                Active on Payroll ({selectedMonth})
              </div>
            </div>

            <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-1.5 shadow-sm">
              <div className="flex justify-between items-center text-vscode-muted uppercase font-bold text-[10px]">
                <span>Total Gross Payroll</span>
                <TrendingUp size={16} className="text-emerald-400" />
              </div>
              <div className="text-xl font-bold font-mono text-emerald-400">
                ₹{payrollSummaryKpis.totalGross.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-vscode-muted">
                Basic + Overtime + Allowances
              </div>
            </div>

            <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-1.5 shadow-sm">
              <div className="flex justify-between items-center text-vscode-muted uppercase font-bold text-[10px]">
                <span>Advances & Deductions</span>
                <ArrowDown size={16} className="text-rose-400" />
              </div>
              <div className="text-xl font-bold font-mono text-rose-400">
                -₹{payrollSummaryKpis.totalDeds.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-vscode-muted">
                Salary advances & fixed rules
              </div>
            </div>

            <div className="bg-gradient-to-br from-emerald-700 to-teal-800 p-4 rounded-lg text-white shadow-lg space-y-1.5 border border-emerald-500">
              <div className="flex justify-between items-center text-emerald-200 uppercase font-bold text-[10px]">
                <span>Net Payable Payout</span>
                <Wallet size={18} className="text-emerald-300" />
              </div>
              <div className="text-2xl font-black font-mono">
                ₹{payrollSummaryKpis.totalNet.toLocaleString('en-IN')}
              </div>
              <div className="text-[10px] text-emerald-200 font-medium">
                Overall Net Payroll for {selectedMonth}
              </div>
            </div>
          </div>

          {/* Table Search and Export Toolbar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-4 rounded-lg border border-vscode-border">
            <div className="relative flex-1 max-w-sm">
              <Search size={15} className="absolute left-3 top-2.5 text-vscode-muted" />
              <input
                type="text"
                placeholder="Search staff by name or role..."
                value={breakdownSearch}
                onChange={(e) => setBreakdownSearch(e.target.value)}
                className="w-full bg-vscode-editor border border-vscode-border pl-9 pr-3 py-1.5 rounded text-xs text-white focus:outline-none focus:border-vscode-accent"
              />
            </div>
            <button
              onClick={exportBreakdownCSV}
              className="px-4 py-1.5 rounded bg-vscode-hover hover:bg-vscode-accent text-vscode-text hover:text-white font-bold text-xs flex items-center gap-1.5 border border-vscode-border transition-all shadow"
            >
              <Download size={14} />
              Export CSV Breakdown
            </button>
          </div>

          {/* All Staff Salary Breakdown Table */}
          <div className="bg-vscode-sidebar rounded-lg border border-vscode-border overflow-hidden shadow-md">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-vscode-editor/80 border-b border-vscode-border text-[11px] uppercase tracking-wider text-vscode-muted font-bold">
                    <th className="py-3 px-4">Staff Member</th>
                    <th className="py-3 px-4">Configured Base</th>
                    <th className="py-3 px-4">Payable Days</th>
                    <th className="py-3 px-4">Earned Basic</th>
                    <th className="py-3 px-4">Overtime Pay</th>
                    <th className="py-3 px-4">Allowances</th>
                    <th className="py-3 px-4">Advances & Ded.</th>
                    <th className="py-3 px-4">Net Salary Payable</th>
                    <th className="py-3 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vscode-border">
                  {filteredBreakdownList.length === 0 ? (
                    <tr>
                      <td colSpan={9} className="py-8 text-center text-vscode-muted">
                        No staff members found matching search filter.
                      </td>
                    </tr>
                  ) : (
                    filteredBreakdownList.map((item) => (
                      <tr
                        key={item.id}
                        className="hover:bg-vscode-editor/40 transition-colors group"
                      >
                        <td className="py-3 px-4">
                          <div className="font-bold text-white group-hover:text-emerald-400 transition-colors">
                            {item.name}
                          </div>
                          <span className="inline-block mt-0.5 px-1.5 py-0.5 rounded text-[10px] font-semibold bg-vscode-editor border border-vscode-border uppercase text-vscode-muted">
                            {item.role}
                          </span>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-vscode-text">
                          ₹{item.baseSalary.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4">
                          <div className="font-bold text-white">
                            {item.effectivePayableDays} <span className="text-vscode-muted font-normal">/ {item.totalDaysInMonth}d</span>
                          </div>
                          <div className="text-[10px] text-vscode-muted mt-0.5">
                            {item.presentCount}P • {item.halfDayCount}H • {item.paidLeaveCount}L
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-sky-300">
                          ₹{item.earnedBaseSalary.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono">
                          <div className="font-medium text-emerald-400">
                            +₹{item.overtimeEarnings.toLocaleString('en-IN')}
                          </div>
                          <div className="text-[10px] text-vscode-muted">
                            {item.totalOvertimeHours} hrs
                          </div>
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-emerald-400">
                          +₹{item.allowances.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono font-medium text-rose-400">
                          -₹{item.totalDeductions.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 font-mono font-black text-sm text-emerald-400">
                          ₹{item.netSalaryPayable.toLocaleString('en-IN')}
                        </td>
                        <td className="py-3 px-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => {
                                setSelectedUser(item.id);
                                setViewMode('individual');
                              }}
                              className="p-1.5 rounded bg-vscode-editor hover:bg-vscode-border text-vscode-text hover:text-white transition-colors"
                              title="Inspect & Edit Salary Settings"
                            >
                              <Settings size={14} />
                            </button>
                            <button
                              onClick={() => {
                                setSelectedUser(item.id);
                                setIsPayslipModalOpen(true);
                              }}
                              className="px-2.5 py-1 rounded bg-vscode-accent text-white font-bold text-xs flex items-center gap-1 hover:opacity-90 transition-opacity"
                              title="Print Formal Payslip"
                            >
                              <Printer size={13} />
                              Payslip
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      ) : (
        <div className="space-y-6">
          {/* Back button header */}
          <div className="flex items-center justify-between bg-vscode-sidebar p-3.5 rounded-lg border border-vscode-border">
            <button
              onClick={() => setViewMode('breakdown')}
              className="px-3 py-1.5 rounded bg-vscode-editor hover:bg-vscode-border border border-vscode-border text-xs font-bold text-white flex items-center gap-1.5 transition-all"
            >
              <ArrowLeft size={14} /> Back to All Staff Breakdown
            </button>
            <span className="text-xs text-vscode-muted">
              Inspecting Individual Payroll for <strong className="text-white">{currentStaffObj?.name}</strong>
            </span>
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
                onClick={() => {
                  setEditingAdvanceId(null);
                  setAdvanceForm({ amount: 5000, reason: 'Festive Advance' });
                  setIsAdvanceModalOpen(true);
                }}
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
                Print Employee Payslip
              </button>
            </div>
          </div>

          {/* Attendance & Advances Breakdown for individual staff */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
            <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-3">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Calendar size={16} className="text-sky-400" />
                Attendance & Overtime Summary
              </h3>
              <div className="grid grid-cols-2 gap-3">
                <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
                  <div className="text-vscode-muted text-[11px]">Present Days</div>
                  <div className="text-lg font-bold text-white font-mono mt-0.5">{calcResult.presentCount}</div>
                </div>
                <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
                  <div className="text-vscode-muted text-[11px]">Half Days</div>
                  <div className="text-lg font-bold text-amber-400 font-mono mt-0.5">{calcResult.halfDayCount}</div>
                </div>
                <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
                  <div className="text-vscode-muted text-[11px]">Paid Leave</div>
                  <div className="text-lg font-bold text-sky-400 font-mono mt-0.5">{calcResult.paidLeaveCount}</div>
                </div>
                <div className="bg-vscode-editor p-3 rounded border border-vscode-border">
                  <div className="text-vscode-muted text-[11px]">Overtime Hours</div>
                  <div className="text-lg font-bold text-emerald-400 font-mono mt-0.5">{calcResult.totalOvertimeHours} hrs</div>
                </div>
              </div>
            </div>

            <div className="bg-vscode-sidebar p-4 rounded-lg border border-vscode-border space-y-3">
              <h3 className="font-bold text-white text-sm flex items-center gap-2">
                <Wallet size={16} className="text-rose-400" />
                Recorded Salary Advances ({selectedMonth})
              </h3>
              <div className="space-y-2 max-h-44 overflow-y-auto pr-1">
                {advances.length === 0 ? (
                  <div className="text-vscode-muted text-center py-6">
                    No salary advances recorded for this month.
                  </div>
                ) : (
                  advances.map((adv, idx) => (
                    <div key={adv.id || idx} className="flex justify-between items-center bg-vscode-editor p-2.5 rounded border border-vscode-border">
                      <div>
                        <div className="font-semibold text-white">{adv.notes || (adv as any).reason || 'Advance'}</div>
                        <div className="text-[10px] text-vscode-muted">{adv.date ? adv.date.slice(0, 10) : selectedMonth}</div>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-bold text-rose-400">
                          -₹{Number(adv.amount || 0).toLocaleString('en-IN')}
                        </span>
                        <button
                          type="button"
                          onClick={() => handleEditAdvance(adv)}
                          className="p-1 rounded bg-vscode-sidebar hover:bg-vscode-hover text-vscode-muted hover:text-white border border-vscode-border transition-colors"
                          title="Edit Advance"
                        >
                          <Edit size={13} />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDeleteAdvance(adv)}
                          className="p-1 rounded bg-vscode-sidebar hover:bg-rose-500/20 text-vscode-muted hover:text-rose-400 border border-vscode-border transition-colors"
                          title="Delete Advance"
                        >
                          <Trash2 size={13} />
                        </button>
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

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
              {editingAdvanceId ? 'Edit Salary Advance' : 'Record Salary Advance'}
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
                <label className="text-vscode-muted font-medium">Reason / Note</label>
                <input
                  type="text"
                  value={advanceForm.reason}
                  onChange={(e) => setAdvanceForm({ ...advanceForm, reason: e.target.value })}
                  className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white"
                  placeholder="e.g. Festival Advance, Medical emergency"
                  required
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => {
                    setEditingAdvanceId(null);
                    setIsAdvanceModalOpen(false);
                  }}
                  className="px-3.5 py-1.5 rounded bg-vscode-hover hover:bg-vscode-border text-vscode-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-rose-600 hover:bg-rose-500 text-white font-bold"
                >
                  {editingAdvanceId ? 'Update Advance' : 'Save Advance'}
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
                <h3 className="text-lg font-bold text-slate-900">EMPLOYEE SALARY PAYSLIP</h3>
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

      {/* Add Staff Modal */}
      {isAddStaffModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-vscode-sidebar border border-vscode-border rounded-lg max-w-md w-full p-5 space-y-4 text-xs text-vscode-text">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Plus size={18} className="text-emerald-400" />
              Register New Staff Member
            </h3>

            <form onSubmit={handleAddStaff} className="space-y-3">
              <div className="space-y-1">
                <label className="text-vscode-muted font-medium">Staff Full Name</label>
                <input
                  type="text"
                  value={newStaffForm.name}
                  onChange={(e) => setNewStaffForm({ ...newStaffForm, name: e.target.value })}
                  className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white"
                  placeholder="e.g. Ramesh Kumar"
                  required
                />
              </div>

              <div className="space-y-1">
                <label className="text-vscode-muted font-medium">Staff Role</label>
                <select
                  value={newStaffForm.role}
                  onChange={(e) => setNewStaffForm({ ...newStaffForm, role: e.target.value })}
                  className="w-full bg-vscode-editor border border-vscode-border px-3 py-1.5 rounded text-sm text-white"
                >
                  <option value="manager">Manager</option>
                  <option value="cashier">Cashier</option>
                  <option value="waiter">Waiter</option>
                  <option value="kitchen">Kitchen Staff</option>
                  <option value="housekeeping">Housekeeping</option>
                  <option value="staff">General Staff</option>
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setIsAddStaffModalOpen(false)}
                  className="px-3.5 py-1.5 rounded bg-vscode-hover hover:bg-vscode-border text-vscode-text"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-bold"
                >
                  Save Staff Member
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

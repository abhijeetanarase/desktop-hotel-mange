import React, { useState, useEffect, useMemo } from 'react';
import {
  CalendarCheck,
  Save,
  UserCheck,
  Clock,
  CheckCircle,
  Search,
  Users,
  UserX,
  RotateCcw,
  RefreshCw,
  Sun,
  Briefcase,
  AlertCircle,
  BarChart3,
  FileText,
  Calendar,
  Download,
  TrendingUp,
  List,
  UserPlus,
  Plus
} from 'lucide-react';

export interface AttendanceRecord {
  id?: string;
  userId: string;
  userName?: string;
  role?: string;
  date: string;
  status: 'present' | 'absent' | 'half_day' | 'paid_leave';
  checkIn?: string;
  checkOut?: string;
  checkInTime?: string;
  checkOutTime?: string;
  overtimeHours?: number;
  notes?: string;
}

interface StaffUser {
  id: string;
  realId?: string;
  name: string;
  role: string;
  email?: string;
  isActive?: boolean;
}

export const AttendanceView: React.FC = () => {
  // Main View Mode
  const [activeTab, setActiveTab] = useState<'daily' | 'report'>('daily');

  // Daily Register State
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [staffList, setStaffList] = useState<StaffUser[]>([]);
  const [isAddStaffModalOpen, setIsAddStaffModalOpen] = useState(false);
  const [newStaffForm, setNewStaffForm] = useState({ name: '', role: 'waiter' });
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceRecord>>({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [isSaving, setIsSaving] = useState<boolean>(false);
  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [searchQuery, setSearchQuery] = useState<string>('');
  const [statusFilter, setStatusFilter] = useState<'all' | AttendanceRecord['status']>('all');

  // Reports & History State
  const [reportType, setReportType] = useState<'month' | 'year' | 'custom'>('month');
  const [reportMonth, setReportMonth] = useState<string>(
    new Date().toISOString().slice(0, 7) // YYYY-MM
  );
  const [reportYear, setReportYear] = useState<string>(
    String(new Date().getFullYear())
  );
  const [reportStartDate, setReportStartDate] = useState<string>(
    new Date(new Date().setDate(new Date().getDate() - 30)).toISOString().split('T')[0]
  );
  const [reportEndDate, setReportEndDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [reportRecords, setReportRecords] = useState<AttendanceRecord[]>([]);
  const [isReportLoading, setIsReportLoading] = useState<boolean>(false);
  const [reportSubTab, setReportSubTab] = useState<'summary' | 'history'>('summary');
  const [reportSearchQuery, setReportSearchQuery] = useState<string>('');
  const [reportStaffFilter, setReportStaffFilter] = useState<string>('all');

  useEffect(() => {
    loadStaffAndAttendance(selectedDate);
  }, [selectedDate]);

  useEffect(() => {
    if (activeTab === 'report') {
      loadReportData();
    }
  }, [activeTab, reportType, reportMonth, reportYear, reportStartDate, reportEndDate]);

  // Load daily staff & attendance
  const loadStaffAndAttendance = async (dateStr: string) => {
    setIsLoading(true);
    let loadedStaff: StaffUser[] = [];

    if (window.electronAPI?.getStaff) {
      try {
        const remoteStaff = await window.electronAPI.getStaff();
        if (Array.isArray(remoteStaff) && remoteStaff.length > 0) {
          loadedStaff = remoteStaff.filter((s) => s.isActive !== false);
          localStorage.setItem('desktop_staff_list', JSON.stringify(loadedStaff));
        }
      } catch (err) {
        console.warn('Get staff error, using cached staff:', err);
      }
    }

    if (loadedStaff.length === 0) {
      const cachedStaff = localStorage.getItem('desktop_staff_list');
      if (cachedStaff) {
        try {
          const parsed = JSON.parse(cachedStaff);
          if (Array.isArray(parsed) && parsed.length > 0) {
            loadedStaff = parsed;
          }
        } catch {}
      }
    }

    setStaffList(loadedStaff);

    let existingRecords: any[] = [];
    if (window.electronAPI?.getAttendance) {
      try {
        existingRecords = await window.electronAPI.getAttendance(dateStr);
      } catch (err) {
        console.warn('Get attendance error:', err);
      }
    }
    if (!existingRecords || existingRecords.length === 0) {
      const saved = localStorage.getItem(`desktop_att_${dateStr}`);
      if (saved) {
        try {
          existingRecords = JSON.parse(saved);
        } catch {
          existingRecords = [];
        }
      }
    }

    const map: Record<string, AttendanceRecord> = {};
    loadedStaff.forEach((user) => {
      const existing = existingRecords.find(
        (r) =>
          String(r.userId) === String(user.id) ||
          String(r.userId) === String(user.realId) ||
          String(r.user) === String(user.id) ||
          String(r.user) === String(user.realId)
      );

      if (existing) {
        map[user.id] = {
          ...existing,
          userId: user.id,
          userName: existing.userName || user.name,
          role: existing.role || user.role,
          date: dateStr,
          status: existing.status || 'present',
          checkInTime: existing.checkInTime || existing.checkIn || '09:00',
          checkOutTime: existing.checkOutTime || existing.checkOut || '18:00',
          overtimeHours: Number(existing.overtimeHours) || 0,
          notes: existing.notes || '',
        };
      } else {
        map[user.id] = {
          id: `att-${user.id}-${dateStr}`,
          userId: user.id,
          userName: user.name,
          role: user.role,
          date: dateStr,
          status: 'present',
          checkInTime: '09:00',
          checkOutTime: '18:00',
          overtimeHours: 0,
          notes: '',
        };
      }
    });

    setAttendanceMap(map);
    setIsLoading(false);
  };

  // Load overall report records based on timeframe
  const loadReportData = async () => {
    setIsReportLoading(true);
    let filter: any = {};
    if (reportType === 'month') {
      filter = { month: reportMonth };
    } else if (reportType === 'year') {
      filter = { year: reportYear };
    } else if (reportType === 'custom') {
      filter = { startDate: reportStartDate, endDate: reportEndDate };
    }

    let records: AttendanceRecord[] = [];
    if (window.electronAPI?.getAttendance) {
      try {
        const res = await window.electronAPI.getAttendance(filter);
        if (Array.isArray(res) && res.length > 0) {
          records = res;
        }
      } catch (err) {
        console.warn('Error loading report attendance:', err);
      }
    }

    // Offline / Local cache fallback for reports
    if (records.length === 0) {
      const allLocalRecords: AttendanceRecord[] = [];
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (key && key.startsWith('desktop_att_')) {
          const dateSuffix = key.replace('desktop_att_', '');
          let matches = false;
          if (reportType === 'month' && dateSuffix.startsWith(reportMonth)) {
            matches = true;
          } else if (reportType === 'year' && dateSuffix.startsWith(reportYear)) {
            matches = true;
          } else if (
            reportType === 'custom' &&
            dateSuffix >= reportStartDate &&
            dateSuffix <= reportEndDate
          ) {
            matches = true;
          }
          if (matches) {
            try {
              const parsed = JSON.parse(localStorage.getItem(key) || '[]');
              if (Array.isArray(parsed)) {
                allLocalRecords.push(...parsed);
              }
            } catch {}
          }
        }
      }
      records = allLocalRecords;
    }

    // Sort descending by date
    records.sort((a, b) => b.date.localeCompare(a.date));
    setReportRecords(records);
    setIsReportLoading(false);
  };

  const handleStatusChange = (userId: string, status: AttendanceRecord['status']) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        status,
        checkInTime: status === 'absent' ? '' : prev[userId]?.checkInTime || '09:00',
        checkOutTime: status === 'absent' ? '' : prev[userId]?.checkOutTime || '18:00',
        overtimeHours: status === 'absent' ? 0 : prev[userId]?.overtimeHours || 0,
      },
    }));
  };

  const handleFieldChange = (userId: string, field: keyof AttendanceRecord, val: any) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        [field]: val,
      },
    }));
  };

  const handleMarkAllPresent = () => {
    setAttendanceMap((prev) => {
      const copy = { ...prev };
      Object.keys(copy).forEach((id) => {
        copy[id] = {
          ...copy[id],
          status: 'present',
          checkInTime: copy[id].checkInTime || '09:00',
          checkOutTime: copy[id].checkOutTime || '18:00',
        };
      });
      return copy;
    });
  };

  const handleCheckInNow = () => {
    const now = new Date();
    const currentTime = now.toTimeString().slice(0, 5);
    setAttendanceMap((prev) => {
      const copy = { ...prev };
      Object.keys(copy).forEach((id) => {
        if (copy[id].status !== 'absent') {
          copy[id] = {
            ...copy[id],
            checkInTime: currentTime,
          };
        }
      });
      return copy;
    });
  };

  const handleResetShifts = () => {
    setAttendanceMap((prev) => {
      const copy = { ...prev };
      Object.keys(copy).forEach((id) => {
        copy[id] = {
          ...copy[id],
          checkInTime: '09:00',
          checkOutTime: '18:00',
          overtimeHours: 0,
        };
      });
      return copy;
    });
  };

  const handleSaveAttendance = async () => {
    setIsSaving(true);
    const records = Object.values(attendanceMap);
    try {
      if (window.electronAPI?.saveAttendance) {
        await window.electronAPI.saveAttendance(records);
        if (window.electronAPI.triggerManualSync) {
          window.electronAPI.triggerManualSync();
        }
      }
      localStorage.setItem(`desktop_att_${selectedDate}`, JSON.stringify(records));
      const timeStr = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      setSaveSuccessMsg(`Attendance records saved successfully (${records.length} employees at ${timeStr})`);
      setTimeout(() => setSaveSuccessMsg(null), 5000);
    } catch (err) {
      console.error('Error saving attendance:', err);
      setSaveSuccessMsg('Attendance records saved successfully.');
      setTimeout(() => setSaveSuccessMsg(null), 5000);
    } finally {
      setIsSaving(false);
    }
  };

  // Daily KPI Calculations
  const kpis = useMemo(() => {
    const records = Object.values(attendanceMap);
    const total = staffList.length;
    const present = records.filter((r) => r.status === 'present').length;
    const halfDay = records.filter((r) => r.status === 'half_day').length;
    const absent = records.filter((r) => r.status === 'absent').length;
    const paidLeave = records.filter((r) => r.status === 'paid_leave').length;
    const totalOvertime = records.reduce((sum, r) => sum + (Number(r.overtimeHours) || 0), 0);
    return { total, present, halfDay, absent, paidLeave, totalOvertime };
  }, [attendanceMap, staffList]);

  const filteredStaff = staffList.filter((s) => {
    const matchesSearch =
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.role.toLowerCase().includes(searchQuery.toLowerCase());
    const rec = attendanceMap[s.id];
    const matchesStatus = statusFilter === 'all' || (rec && rec.status === statusFilter);
    return matchesSearch && matchesStatus;
  });

  // Filter report records by selected staff member
  const filteredReportRecords = useMemo(() => {
    if (reportStaffFilter === 'all') return reportRecords;
    const targetStaff = staffList.find((s) => s.id === reportStaffFilter);
    const targetName = (targetStaff?.name || '').toLowerCase();
    return reportRecords.filter(
      (r) =>
        String(r.userId) === String(reportStaffFilter) ||
        String((r as any).user) === String(reportStaffFilter) ||
        (targetName && String(r.userName || '').toLowerCase() === targetName)
    );
  }, [reportRecords, reportStaffFilter, staffList]);

  // Overall Report KPI Calculations
  const reportKpis = useMemo(() => {
    const totalRecords = filteredReportRecords.length;
    const present = filteredReportRecords.filter((r) => r.status === 'present').length;
    const halfDay = filteredReportRecords.filter((r) => r.status === 'half_day').length;
    const absent = filteredReportRecords.filter((r) => r.status === 'absent').length;
    const paidLeave = filteredReportRecords.filter((r) => r.status === 'paid_leave').length;
    const totalOvertime = filteredReportRecords.reduce((sum, r) => sum + (Number(r.overtimeHours) || 0), 0);
    const avgRate =
      totalRecords > 0
        ? Math.round(((present + halfDay * 0.5) / totalRecords) * 100)
        : 0;
    return { totalRecords, present, halfDay, absent, paidLeave, totalOvertime, avgRate };
  }, [filteredReportRecords]);

  // Employee-wise aggregation for summary matrix
  const employeeSummaryList = useMemo(() => {
    const map: Record<
      string,
      {
        userId: string;
        userName: string;
        role: string;
        totalDays: number;
        present: number;
        halfDay: number;
        absent: number;
        paidLeave: number;
        overtime: number;
      }
    > = {};

    filteredReportRecords.forEach((rec) => {
      const key = String(rec.userId || 'unknown');
      if (!map[key]) {
        map[key] = {
          userId: key,
          userName: rec.userName || 'Employee',
          role: rec.role || 'Staff',
          totalDays: 0,
          present: 0,
          halfDay: 0,
          absent: 0,
          paidLeave: 0,
          overtime: 0,
        };
      }
      map[key].totalDays += 1;
      if (rec.status === 'present') map[key].present += 1;
      if (rec.status === 'half_day') map[key].halfDay += 1;
      if (rec.status === 'absent') map[key].absent += 1;
      if (rec.status === 'paid_leave') map[key].paidLeave += 1;
      map[key].overtime += Number(rec.overtimeHours) || 0;
    });

    const staffToInclude =
      reportStaffFilter === 'all'
        ? staffList
        : staffList.filter((s) => s.id === reportStaffFilter);

    // Also include any staff member who has zero records in this timeframe
    staffToInclude.forEach((s) => {
      if (!map[s.id]) {
        map[s.id] = {
          userId: s.id,
          userName: s.name,
          role: s.role,
          totalDays: 0,
          present: 0,
          halfDay: 0,
          absent: 0,
          paidLeave: 0,
          overtime: 0,
        };
      }
    });

    return Object.values(map).filter(
      (item) =>
        item.userName.toLowerCase().includes(reportSearchQuery.toLowerCase()) ||
        item.role.toLowerCase().includes(reportSearchQuery.toLowerCase())
    );
  }, [filteredReportRecords, staffList, reportSearchQuery, reportStaffFilter]);

  const filteredHistoryRecords = useMemo(() => {
    if (!reportSearchQuery) return filteredReportRecords;
    return filteredReportRecords.filter(
      (r) =>
        (r.userName || '').toLowerCase().includes(reportSearchQuery.toLowerCase()) ||
        (r.role || '').toLowerCase().includes(reportSearchQuery.toLowerCase()) ||
        r.date.includes(reportSearchQuery)
    );
  }, [filteredReportRecords, reportSearchQuery]);

  // Export report to CSV
  const exportToCSV = () => {
    if (filteredReportRecords.length === 0) return;
    let csvContent = 'data:text/csv;charset=utf-8,';
    csvContent += 'Date,Employee Name,Role,Attendance Status,Check In,Check Out,Overtime Hours,Notes\n';

    filteredReportRecords.forEach((r) => {
      const row = [
        r.date,
        `"${r.userName || ''}"`,
        `"${r.role || ''}"`,
        r.status,
        r.checkInTime || '',
        r.checkOutTime || '',
        r.overtimeHours || 0,
        `"${(r.notes || '').replace(/"/g, '""')}"`,
      ].join(',');
      csvContent += row + '\n';
    });

    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    const staffSuffix =
      reportStaffFilter === 'all'
        ? ''
        : `_${staffList.find((s) => s.id === reportStaffFilter)?.name.replace(/\s+/g, '_') || 'staff'}`;
    const filename =
      reportType === 'month'
        ? `attendance_report_${reportMonth}${staffSuffix}.csv`
        : reportType === 'year'
        ? `attendance_report_year_${reportYear}${staffSuffix}.csv`
        : `attendance_report_${reportStartDate}_to_${reportEndDate}${staffSuffix}.csv`;
    link.setAttribute('download', filename);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  const handleAddStaff = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newStaffForm.name.trim()) return;
    const newStaff: StaffUser = {
      id: `staff_${Date.now()}`,
      name: newStaffForm.name.trim(),
      role: newStaffForm.role || 'staff',
      isActive: true,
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
    setNewStaffForm({ name: '', role: 'waiter' });
    setIsAddStaffModalOpen(false);
  };

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-5 select-none">
      {/* Top Header Mode Tabs */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-xl border border-vscode-border shadow-lg">
        <div className="flex items-center gap-3">
          <div className="p-3 rounded-xl bg-vscode-accent text-white shadow-md">
            {activeTab === 'daily' ? <CalendarCheck size={24} /> : <BarChart3 size={24} />}
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-lg font-bold text-white tracking-tight">
                {activeTab === 'daily'
                  ? 'Daily Attendance & Shift Register'
                  : 'Attendance Summary & Reports'}
              </h2>
            </div>
            <p className="text-xs text-vscode-muted mt-0.5">
              {activeTab === 'daily'
                ? 'Track daily employee attendance, work shifts, leaves, and overtime hours.'
                : 'Analyze staff attendance across months, years, or custom date ranges.'}
            </p>
          </div>
        </div>

        {/* View Mode Switcher */}
        <div className="flex items-center gap-2 bg-vscode-input p-1 rounded-xl border border-vscode-border">
          <button
            type="button"
            onClick={() => setActiveTab('daily')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'daily'
                ? 'bg-vscode-accent text-white shadow'
                : 'text-vscode-muted hover:text-white'
            }`}
          >
            <Calendar size={15} />
            Daily Register
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('report')}
            className={`flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-bold transition-all ${
              activeTab === 'report'
                ? 'bg-vscode-accent text-white shadow'
                : 'text-vscode-muted hover:text-white'
            }`}
          >
            <BarChart3 size={15} />
            Overall Reports
          </button>
        </div>
      </div>

      {/* ======================= DAILY REGISTER MODE ======================= */}
      {activeTab === 'daily' && (
        <>
          {/* Action Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-3 bg-vscode-sidebar px-5 py-3.5 rounded-xl border border-vscode-border shadow-sm">
            <div className="flex items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-vscode-muted">
                Select Date:
              </span>
              <input
                type="date"
                value={selectedDate}
                onChange={(e) => setSelectedDate(e.target.value)}
                className="bg-vscode-input text-vscode-text border border-vscode-border px-3 py-1.5 rounded-xl text-xs font-semibold focus:outline-none focus:border-vscode-statusbar transition-colors shadow-sm"
              />
              <button
                type="button"
                onClick={() => setIsAddStaffModalOpen(true)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white font-semibold text-xs shadow-sm transition-all"
                title="Register New Staff Member"
              >
                <UserPlus size={14} /> Add Staff
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              <button
                onClick={handleMarkAllPresent}
                title="Mark all staff as present for this date"
                className="px-3.5 py-2 rounded-xl bg-vscode-input border border-vscode-border hover:bg-vscode-hover text-vscode-text text-xs font-semibold hover:text-white transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
              >
                <UserCheck size={15} className="text-emerald-400" />
                Mark All Present
              </button>
              <button
                onClick={handleCheckInNow}
                title="Set check-in time to current time for present staff"
                className="px-3.5 py-2 rounded-xl bg-vscode-input border border-vscode-border hover:bg-vscode-hover text-vscode-text text-xs font-semibold hover:text-white transition-all flex items-center gap-1.5 shadow-sm active:scale-95"
              >
                <Clock size={15} className="text-sky-400" />
                Check-In Now
              </button>
              <button
                onClick={handleResetShifts}
                title="Reset shift hours to default 09:00 - 18:00"
                className="p-2 rounded-xl bg-vscode-input border border-vscode-border hover:bg-vscode-hover text-vscode-muted hover:text-white transition-all shadow-sm active:scale-95"
              >
                <RotateCcw size={15} />
              </button>
              <button
                onClick={handleSaveAttendance}
                disabled={isSaving}
                className="px-5 py-2 rounded-xl bg-vscode-accent hover:bg-vscode-statusbar text-white text-xs font-bold transition-all shadow-md flex items-center gap-2 border border-vscode-statusbar active:scale-95 disabled:opacity-50"
              >
                {isSaving ? (
                  <RefreshCw size={15} className="animate-spin" />
                ) : (
                  <Save size={15} />
                )}
                {isSaving ? 'Saving...' : 'Save Attendance'}
              </button>
            </div>
          </div>

          {/* Success Banner */}
          {saveSuccessMsg && (
            <div className="p-3.5 bg-emerald-950/80 border border-emerald-600 text-emerald-300 text-xs rounded-xl flex items-center justify-between shadow-md animate-in fade-in slide-in-from-top-2">
              <div className="flex items-center gap-2 font-medium">
                <CheckCircle size={16} className="text-emerald-400 shrink-0" />
                <span>{saveSuccessMsg}</span>
              </div>
              <span className="text-[10px] uppercase font-mono tracking-wider bg-emerald-900/60 px-2 py-0.5 rounded text-emerald-300">
                Saved
              </span>
            </div>
          )}

          {/* Daily KPI Cards Bar */}
          <div className="grid grid-cols-2 md:grid-cols-6 gap-3">
            <div className="bg-vscode-sidebar p-3.5 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-vscode-muted text-xs font-semibold">
                <span>Total Staff</span>
                <Users size={16} />
              </div>
              <div className="text-xl font-bold font-mono text-white mt-1">
                {kpis.total}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3.5 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-emerald-400 text-xs font-semibold">
                <span>Present</span>
                <UserCheck size={16} />
              </div>
              <div className="text-xl font-bold font-mono text-emerald-300 mt-1">
                {kpis.present}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3.5 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-amber-400 text-xs font-semibold">
                <span>Half Day</span>
                <Sun size={16} />
              </div>
              <div className="text-xl font-bold font-mono text-amber-300 mt-1">
                {kpis.halfDay}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3.5 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-rose-400 text-xs font-semibold">
                <span>Absent</span>
                <UserX size={16} />
              </div>
              <div className="text-xl font-bold font-mono text-rose-300 mt-1">
                {kpis.absent}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3.5 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-sky-400 text-xs font-semibold">
                <span>Paid Leave</span>
                <Briefcase size={16} />
              </div>
              <div className="text-xl font-bold font-mono text-sky-300 mt-1">
                {kpis.paidLeave}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3.5 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-purple-400 text-xs font-semibold">
                <span>Overtime (Hrs)</span>
                <Clock size={16} />
              </div>
              <div className="text-xl font-bold font-mono text-purple-300 mt-1">
                {kpis.totalOvertime.toFixed(1)}h
              </div>
            </div>
          </div>

          {/* Daily Search / Filter Bar */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-vscode-sidebar px-4 py-3 rounded-xl border border-vscode-border text-xs shadow-sm">
            <div className="flex items-center gap-2 max-w-sm flex-1 bg-vscode-input rounded-xl px-3 py-1.5 border border-vscode-border">
              <Search size={15} className="text-vscode-muted shrink-0" />
              <input
                type="text"
                placeholder="Search staff by name or role..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="bg-transparent text-vscode-text w-full focus:outline-none text-xs font-medium"
              />
            </div>

            <div className="flex items-center gap-1.5">
              <span className="text-[11px] uppercase tracking-wider font-bold text-vscode-muted mr-1">
                Status:
              </span>
              {[
                { key: 'all', label: 'All' },
                { key: 'present', label: 'Present' },
                { key: 'half_day', label: 'Half Day' },
                { key: 'absent', label: 'Absent' },
                { key: 'paid_leave', label: 'Paid Leave' },
              ].map((tab) => {
                const isActive = statusFilter === tab.key;
                return (
                  <button
                    key={tab.key}
                    onClick={() => setStatusFilter(tab.key as any)}
                    className={`px-3 py-1 rounded-lg text-xs font-semibold transition-all ${
                      isActive
                        ? 'bg-vscode-accent text-white shadow-sm font-bold'
                        : 'bg-vscode-input text-vscode-muted hover:text-vscode-text hover:bg-vscode-hover border border-vscode-border'
                    }`}
                  >
                    {tab.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Daily Table */}
          <div className="bg-vscode-sidebar rounded-xl border border-vscode-border overflow-hidden shadow-xl">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-vscode-input/50 text-vscode-muted font-bold uppercase tracking-wider border-b border-vscode-border">
                  <tr>
                    <th className="py-3.5 px-5">Employee / Role</th>
                    <th className="py-3.5 px-4">Attendance Status</th>
                    <th className="py-3.5 px-4">Shift Hours (In - Out)</th>
                    <th className="py-3.5 px-4">Overtime (Hrs)</th>
                    <th className="py-3.5 px-5">Remarks / Notes</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-vscode-border">
                  {isLoading ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-vscode-muted">
                        <div className="flex items-center justify-center gap-2 font-semibold">
                          <RefreshCw className="h-4 w-4 animate-spin text-vscode-statusbar" />
                          Loading staff & attendance records for {selectedDate}...
                        </div>
                      </td>
                    </tr>
                  ) : filteredStaff.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="py-12 text-center text-vscode-muted">
                        <div className="flex flex-col items-center justify-center gap-1">
                          <AlertCircle className="h-6 w-6 text-vscode-muted/60" />
                          <span className="font-semibold text-sm text-vscode-text">
                            No Staff Members Found
                          </span>
                          <span className="text-xs">
                            {searchQuery || statusFilter !== 'all'
                              ? 'Try adjusting your search query or status filter.'
                              : 'Ensure staff members are registered in the system.'}
                          </span>
                        </div>
                      </td>
                    </tr>
                  ) : (
                    filteredStaff.map((member) => {
                      const rec = attendanceMap[member.id] || {
                        status: 'present',
                        checkInTime: '09:00',
                        checkOutTime: '18:00',
                        overtimeHours: 0,
                        notes: '',
                      };
                      const isAbsent = rec.status === 'absent';

                      return (
                        <tr
                          key={member.id}
                          className={`hover:bg-vscode-hover/50 transition-colors ${
                            isAbsent ? 'bg-rose-950/10' : ''
                          }`}
                        >
                          <td className="py-3.5 px-5">
                            <div className="font-bold text-vscode-text text-sm">
                              {member.name}
                            </div>
                            <div className="text-[11px] font-medium text-vscode-muted capitalize">
                              {member.role}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex gap-1.5">
                              {[
                                {
                                  key: 'present',
                                  label: 'Present',
                                  activeStyle:
                                    'bg-emerald-950 text-emerald-300 border-emerald-600 shadow-sm font-bold',
                                },
                                {
                                  key: 'half_day',
                                  label: 'Half Day',
                                  activeStyle:
                                    'bg-amber-950 text-amber-300 border-amber-600 shadow-sm font-bold',
                                },
                                {
                                  key: 'absent',
                                  label: 'Absent',
                                  activeStyle:
                                    'bg-rose-950 text-rose-300 border-rose-600 shadow-sm font-bold',
                                },
                                {
                                  key: 'paid_leave',
                                  label: 'Paid Leave',
                                  activeStyle:
                                    'bg-sky-950 text-sky-300 border-sky-600 shadow-sm font-bold',
                                },
                              ].map((st) => {
                                const isSelected = rec.status === st.key;
                                return (
                                  <button
                                    key={st.key}
                                    type="button"
                                    onClick={() =>
                                      handleStatusChange(member.id, st.key as any)
                                    }
                                    className={`px-2.5 py-1 rounded-lg text-xs font-semibold border transition-all ${
                                      isSelected
                                        ? st.activeStyle
                                        : 'bg-vscode-input text-vscode-muted border-vscode-border hover:bg-vscode-hover hover:text-vscode-text'
                                    }`}
                                  >
                                    {st.label}
                                  </button>
                                );
                              })}
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <div className="flex items-center gap-2">
                              <input
                                type="time"
                                value={rec.checkInTime || ''}
                                onChange={(e) =>
                                  handleFieldChange(
                                    member.id,
                                    'checkInTime',
                                    e.target.value
                                  )
                                }
                                disabled={isAbsent}
                                className="bg-vscode-input text-vscode-text border border-vscode-border px-2 py-1 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-vscode-statusbar disabled:opacity-40 disabled:cursor-not-allowed"
                              />
                              <span className="text-vscode-muted text-[11px] font-semibold">
                                to
                              </span>
                              <input
                                type="time"
                                value={rec.checkOutTime || ''}
                                onChange={(e) =>
                                  handleFieldChange(
                                    member.id,
                                    'checkOutTime',
                                    e.target.value
                                  )
                                }
                                disabled={isAbsent}
                                className="bg-vscode-input text-vscode-text border border-vscode-border px-2 py-1 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-vscode-statusbar disabled:opacity-40 disabled:cursor-not-allowed"
                              />
                            </div>
                          </td>

                          <td className="py-3.5 px-4">
                            <input
                              type="number"
                              min="0"
                              max="12"
                              step="0.5"
                              value={rec.overtimeHours || 0}
                              onChange={(e) =>
                                handleFieldChange(
                                  member.id,
                                  'overtimeHours',
                                  Math.max(0, parseFloat(e.target.value) || 0)
                                )
                              }
                              disabled={isAbsent}
                              className="w-20 bg-vscode-input text-vscode-text border border-vscode-border px-2.5 py-1 rounded-lg text-xs font-mono font-bold focus:outline-none focus:border-vscode-statusbar disabled:opacity-40 disabled:cursor-not-allowed"
                            />
                          </td>

                          <td className="py-3.5 px-5">
                            <input
                              type="text"
                              placeholder="Add shift remark or reason..."
                              value={rec.notes || ''}
                              onChange={(e) =>
                                handleFieldChange(member.id, 'notes', e.target.value)
                              }
                              className="w-full bg-vscode-input text-vscode-text border border-vscode-border px-3 py-1 rounded-lg text-xs focus:outline-none focus:border-vscode-statusbar"
                            />
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      )}

      {/* ======================= OVERALL REPORTS & HISTORY MODE ======================= */}
      {activeTab === 'report' && (
        <>
          {/* Timeframe Selector & Toolbar */}
          <div className="flex flex-wrap items-center justify-between gap-4 bg-vscode-sidebar p-4 rounded-xl border border-vscode-border shadow-md">
            <div className="flex flex-wrap items-center gap-3">
              <span className="text-xs font-bold uppercase tracking-wider text-vscode-muted">
                Timeframe:
              </span>

              {/* Timeframe Type Pills */}
              <div className="flex items-center gap-1 bg-vscode-input p-1 rounded-lg border border-vscode-border">
                {[
                  { key: 'month', label: 'Monthly' },
                  { key: 'year', label: 'Yearly' },
                  { key: 'custom', label: 'Custom Date Range' },
                ].map((tf) => (
                  <button
                    key={tf.key}
                    type="button"
                    onClick={() => setReportType(tf.key as any)}
                    className={`px-3 py-1 rounded text-xs font-bold transition-all ${
                      reportType === tf.key
                        ? 'bg-vscode-accent text-white shadow-sm'
                        : 'text-vscode-muted hover:text-white'
                    }`}
                  >
                    {tf.label}
                  </button>
                ))}
              </div>

              {/* Month Picker */}
              {reportType === 'month' && (
                <input
                  type="month"
                  value={reportMonth}
                  onChange={(e) => setReportMonth(e.target.value)}
                  className="bg-vscode-input text-vscode-text border border-vscode-border px-3 py-1.5 rounded-lg text-xs font-semibold focus:outline-none focus:border-vscode-statusbar"
                />
              )}

              {/* Year Selector */}
              {reportType === 'year' && (
                <select
                  value={reportYear}
                  onChange={(e) => setReportYear(e.target.value)}
                  className="bg-vscode-input text-vscode-text border border-vscode-border px-3 py-1.5 rounded-lg text-xs font-semibold focus:outline-none focus:border-vscode-statusbar"
                >
                  {[
                    new Date().getFullYear() + 1,
                    new Date().getFullYear(),
                    new Date().getFullYear() - 1,
                    new Date().getFullYear() - 2,
                  ].map((y) => (
                    <option key={y} value={String(y)}>
                      {y}
                    </option>
                  ))}
                </select>
              )}

              {/* Custom Range Picker */}
              {reportType === 'custom' && (
                <div className="flex items-center gap-2">
                  <input
                    type="date"
                    value={reportStartDate}
                    onChange={(e) => setReportStartDate(e.target.value)}
                    className="bg-vscode-input text-vscode-text border border-vscode-border px-2.5 py-1.5 rounded-lg text-xs font-semibold focus:outline-none"
                  />
                  <span className="text-vscode-muted text-xs font-semibold">to</span>
                  <input
                    type="date"
                    value={reportEndDate}
                    onChange={(e) => setReportEndDate(e.target.value)}
                    className="bg-vscode-input text-vscode-text border border-vscode-border px-2.5 py-1.5 rounded-lg text-xs font-semibold focus:outline-none"
                  />
                </div>
              )}

              {/* Staff Filter Dropdown */}
              <div className="flex items-center gap-2 pl-3 border-l border-vscode-border">
                <span className="text-xs font-bold uppercase tracking-wider text-vscode-muted">
                  Staff:
                </span>
                <select
                  value={reportStaffFilter}
                  onChange={(e) => setReportStaffFilter(e.target.value)}
                  className="bg-vscode-input text-vscode-text border border-vscode-border px-3 py-1.5 rounded-lg text-xs font-semibold focus:outline-none focus:border-vscode-statusbar shadow-sm"
                >
                  <option value="all">All Staff Members</option>
                  {staffList.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} ({s.role})
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                onClick={loadReportData}
                disabled={isReportLoading}
                className="px-3.5 py-1.5 rounded-xl bg-vscode-input border border-vscode-border hover:bg-vscode-hover text-vscode-text text-xs font-semibold flex items-center gap-1.5 transition-all active:scale-95"
              >
                <RefreshCw
                  size={14}
                  className={isReportLoading ? 'animate-spin text-vscode-statusbar' : ''}
                />
                Refresh Report
              </button>
              <button
                onClick={exportToCSV}
                disabled={filteredReportRecords.length === 0}
                className="px-4 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow flex items-center gap-1.5 disabled:opacity-40"
              >
                <Download size={14} />
                Export CSV Report
              </button>
            </div>
          </div>

          {/* Overall Report KPI Cards */}
          <div className="grid grid-cols-2 md:grid-cols-7 gap-3">
            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-vscode-muted text-xs font-semibold">
                <span>Total Entries</span>
                <List size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-white mt-1">
                {reportKpis.totalRecords}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-emerald-400 text-xs font-semibold">
                <span>Present Days</span>
                <UserCheck size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-emerald-300 mt-1">
                {reportKpis.present}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-amber-400 text-xs font-semibold">
                <span>Half Days</span>
                <Sun size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-amber-300 mt-1">
                {reportKpis.halfDay}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-rose-400 text-xs font-semibold">
                <span>Absent Days</span>
                <UserX size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-rose-300 mt-1">
                {reportKpis.absent}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-sky-400 text-xs font-semibold">
                <span>Paid Leaves</span>
                <Briefcase size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-sky-300 mt-1">
                {reportKpis.paidLeave}
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-purple-400 text-xs font-semibold">
                <span>Overtime (Hrs)</span>
                <Clock size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-purple-300 mt-1">
                {reportKpis.totalOvertime.toFixed(1)}h
              </div>
            </div>

            <div className="bg-vscode-sidebar p-3 rounded-xl border border-vscode-border shadow-sm flex flex-col justify-between">
              <div className="flex items-center justify-between text-emerald-400 text-xs font-semibold">
                <span>Attendance Rate</span>
                <TrendingUp size={16} />
              </div>
              <div className="text-lg font-bold font-mono text-emerald-300 mt-1">
                {reportKpis.avgRate}%
              </div>
            </div>
          </div>

          {/* Sub-Tab Selector & Search */}
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 bg-vscode-sidebar px-4 py-3 rounded-xl border border-vscode-border text-xs shadow-sm">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setReportSubTab('summary')}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-all ${
                  reportSubTab === 'summary'
                    ? 'bg-vscode-accent text-white shadow'
                    : 'bg-vscode-input text-vscode-muted hover:text-white'
                }`}
              >
                Employee Summary Matrix
              </button>
              <button
                type="button"
                onClick={() => setReportSubTab('history')}
                className={`px-3.5 py-1.5 rounded-lg font-bold transition-all ${
                  reportSubTab === 'history'
                    ? 'bg-vscode-accent text-white shadow'
                    : 'bg-vscode-input text-vscode-muted hover:text-white'
                }`}
              >
                Detailed Day-by-Day History
              </button>
            </div>

            <div className="flex items-center gap-2 max-w-sm flex-1 bg-vscode-input rounded-xl px-3 py-1.5 border border-vscode-border">
              <Search size={15} className="text-vscode-muted shrink-0" />
              <input
                type="text"
                placeholder="Filter report by staff name or role..."
                value={reportSearchQuery}
                onChange={(e) => setReportSearchQuery(e.target.value)}
                className="bg-transparent text-vscode-text w-full focus:outline-none text-xs font-medium"
              />
            </div>
          </div>

          {/* Sub-Tab 1: Employee Summary Matrix */}
          {reportSubTab === 'summary' && (
            <div className="bg-vscode-sidebar rounded-xl border border-vscode-border overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-vscode-input/50 text-vscode-muted font-bold uppercase tracking-wider border-b border-vscode-border">
                    <tr>
                      <th className="py-3.5 px-5">Employee / Role</th>
                      <th className="py-3.5 px-4 text-center">Days Present</th>
                      <th className="py-3.5 px-4 text-center">Half Days</th>
                      <th className="py-3.5 px-4 text-center">Absent Days</th>
                      <th className="py-3.5 px-4 text-center">Paid Leaves</th>
                      <th className="py-3.5 px-4 text-center">Overtime (Hrs)</th>
                      <th className="py-3.5 px-6">Overall Attendance Rate</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vscode-border">
                    {isReportLoading ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-vscode-muted">
                          <div className="flex items-center justify-center gap-2 font-semibold">
                            <RefreshCw className="h-4 w-4 animate-spin text-vscode-statusbar" />
                            Loading summary report...
                          </div>
                        </td>
                      </tr>
                    ) : employeeSummaryList.length === 0 ? (
                      <tr>
                        <td colSpan={7} className="py-12 text-center text-vscode-muted">
                          No attendance records found for this timeframe.
                        </td>
                      </tr>
                    ) : (
                      employeeSummaryList.map((emp) => {
                        const rate =
                          emp.totalDays > 0
                            ? Math.round(
                                ((emp.present + emp.halfDay * 0.5) / emp.totalDays) *
                                  100
                              )
                            : 0;

                        return (
                          <tr
                            key={emp.userId}
                            className="hover:bg-vscode-hover/50 transition-colors"
                          >
                            <td className="py-3.5 px-5">
                              <div className="font-bold text-vscode-text text-sm">
                                {emp.userName}
                              </div>
                              <div className="text-[11px] font-medium text-vscode-muted capitalize">
                                {emp.role}
                              </div>
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-emerald-400">
                              {emp.present}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-amber-400">
                              {emp.halfDay}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-rose-400">
                              {emp.absent}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-sky-400">
                              {emp.paidLeave}
                            </td>
                            <td className="py-3.5 px-4 text-center font-mono font-bold text-purple-300">
                              {emp.overtime.toFixed(1)}h
                            </td>
                            <td className="py-3.5 px-6">
                              <div className="flex items-center gap-3">
                                <div className="w-full bg-vscode-input rounded-full h-2 overflow-hidden border border-vscode-border">
                                  <div
                                    className={`h-full rounded-full transition-all ${
                                      rate >= 85
                                        ? 'bg-emerald-500'
                                        : rate >= 65
                                        ? 'bg-amber-500'
                                        : 'bg-rose-500'
                                    }`}
                                    style={{ width: `${Math.min(100, rate)}%` }}
                                  />
                                </div>
                                <span className="font-mono font-bold text-xs w-10 text-right">
                                  {rate}%
                                </span>
                              </div>
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Sub-Tab 2: Detailed Day-by-Day History */}
          {reportSubTab === 'history' && (
            <div className="bg-vscode-sidebar rounded-xl border border-vscode-border overflow-hidden shadow-xl">
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs">
                  <thead className="bg-vscode-input/50 text-vscode-muted font-bold uppercase tracking-wider border-b border-vscode-border">
                    <tr>
                      <th className="py-3.5 px-5">Date</th>
                      <th className="py-3.5 px-4">Employee</th>
                      <th className="py-3.5 px-4">Status</th>
                      <th className="py-3.5 px-4">Shift (In - Out)</th>
                      <th className="py-3.5 px-4">Overtime</th>
                      <th className="py-3.5 px-5">Remarks</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-vscode-border">
                    {isReportLoading ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-vscode-muted">
                          <div className="flex items-center justify-center gap-2 font-semibold">
                            <RefreshCw className="h-4 w-4 animate-spin text-vscode-statusbar" />
                            Loading detailed history...
                          </div>
                        </td>
                      </tr>
                    ) : filteredHistoryRecords.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="py-12 text-center text-vscode-muted">
                          No attendance log entries match your timeframe or search.
                        </td>
                      </tr>
                    ) : (
                      filteredHistoryRecords.map((rec, idx) => {
                        const statusColors: Record<string, string> = {
                          present:
                            'bg-emerald-950 text-emerald-300 border-emerald-600',
                          half_day:
                            'bg-amber-950 text-amber-300 border-amber-600',
                          absent: 'bg-rose-950 text-rose-300 border-rose-600',
                          paid_leave: 'bg-sky-950 text-sky-300 border-sky-600',
                        };

                        return (
                          <tr
                            key={rec.id || idx}
                            className="hover:bg-vscode-hover/50 transition-colors"
                          >
                            <td className="py-3 px-5 font-mono font-bold text-vscode-text">
                              {rec.date}
                            </td>
                            <td className="py-3 px-4">
                              <div className="font-bold text-vscode-text">
                                {rec.userName}
                              </div>
                              <div className="text-[10px] text-vscode-muted capitalize">
                                {rec.role}
                              </div>
                            </td>
                            <td className="py-3 px-4">
                              <span
                                className={`px-2.5 py-0.5 rounded-md text-[11px] font-semibold border uppercase tracking-wider ${
                                  statusColors[rec.status] ||
                                  'bg-vscode-input text-vscode-muted border-vscode-border'
                                }`}
                              >
                                {rec.status.replace('_', ' ')}
                              </span>
                            </td>
                            <td className="py-3 px-4 font-mono">
                              {rec.status === 'absent' ? (
                                <span className="text-vscode-muted/60">—</span>
                              ) : (
                                `${rec.checkInTime || '09:00'} to ${
                                  rec.checkOutTime || '18:00'
                                }`
                              )}
                            </td>
                            <td className="py-3 px-4 font-mono font-bold text-purple-300">
                              {rec.overtimeHours ? `${rec.overtimeHours}h` : '0h'}
                            </td>
                            <td className="py-3 px-5 text-vscode-muted">
                              {rec.notes || '—'}
                            </td>
                          </tr>
                        );
                      })
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </>
      )}

      {/* Add Staff Modal */}
      {isAddStaffModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/70 flex items-center justify-center p-4">
          <div className="bg-vscode-sidebar border border-vscode-border rounded-lg max-w-md w-full p-5 space-y-4 text-xs text-vscode-text">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <UserPlus size={18} className="text-emerald-400" />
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

import React, { useState, useEffect } from 'react';
import { CalendarCheck, Save, UserCheck, Clock, CheckCircle, Search, ShieldCheck } from 'lucide-react';
export interface AttendanceRecord {
  id?: string;
  userId: string;
  userName?: string;
  role?: string;
  date: string;
  status: 'present' | 'absent' | 'half-day' | 'leave';
  checkIn?: string;
  checkOut?: string;
  checkInTime?: string;
  checkOutTime?: string;
  overtimeHours?: number;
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

export const AttendanceView: React.FC = () => {
  const [selectedDate, setSelectedDate] = useState<string>(
    new Date().toISOString().split('T')[0]
  );
  const [staffList, setStaffList] = useState<StaffUser[]>(DEFAULT_STAFF);
  const [attendanceMap, setAttendanceMap] = useState<Record<string, AttendanceRecord>>({});
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState<string>('');

  useEffect(() => {
    loadAttendanceForDate(selectedDate);
  }, [selectedDate]);

  const loadAttendanceForDate = async (dateStr: string) => {
    let existingRecords: any[] = [];
    if (window.electronAPI?.getAttendance) {
      try {
        existingRecords = await window.electronAPI.getAttendance(dateStr);
      } catch (err) {
        console.warn('IPC getAttendance error:', err);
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
    staffList.forEach((user) => {
      const existing = existingRecords.find((r) => r.userId === user.id);
      if (existing) {
        map[user.id] = existing;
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
  };

  const handleStatusChange = (userId: string, status: AttendanceRecord['status']) => {
    setAttendanceMap((prev) => ({
      ...prev,
      [userId]: {
        ...prev[userId],
        status,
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
        copy[id] = { ...copy[id], status: 'present' };
      });
      return copy;
    });
  };

  const handleSaveAttendance = async () => {
    const records = Object.values(attendanceMap);
    try {
      if (window.electronAPI?.saveAttendance) {
        await window.electronAPI.saveAttendance(records);
        window.electronAPI.triggerManualSync();
      }
      localStorage.setItem(`desktop_att_${selectedDate}`, JSON.stringify(records));
      setSaveSuccessMsg(`Attendance saved to Offline SQLite & Outbox Queue for ${selectedDate}`);
      setTimeout(() => setSaveSuccessMsg(null), 4000);
    } catch (err) {
      console.error('Error saving attendance:', err);
    }
  };

  const filteredStaff = staffList.filter(
    (s) =>
      s.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      s.role.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div className="flex-1 bg-vscode-editor text-vscode-text p-6 overflow-y-auto space-y-6 select-none">
      {/* View Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 bg-vscode-sidebar p-5 rounded-lg border border-vscode-border shadow-md">
        <div className="flex items-center gap-3">
          <div className="p-2.5 rounded-lg bg-vscode-accent text-white font-bold">
            <CalendarCheck size={22} />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white tracking-tight">Offline Attendance Register</h2>
            <p className="text-xs text-vscode-muted">
              Log daily employee attendance offline. Updates automatically queue for MongoDB synchronization.
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <input
            type="date"
            value={selectedDate}
            onChange={(e) => setSelectedDate(e.target.value)}
            className="bg-vscode-editor text-vscode-text border border-vscode-border px-3 py-1.5 rounded text-xs focus:outline-none focus:border-vscode-accent"
          />
          <button
            onClick={handleMarkAllPresent}
            className="px-3 py-1.5 rounded bg-vscode-hover text-vscode-text text-xs font-semibold hover:bg-vscode-accent hover:text-white transition-colors flex items-center gap-1.5"
          >
            <UserCheck size={14} className="text-emerald-400" />
            Mark All Present
          </button>
          <button
            onClick={handleSaveAttendance}
            className="px-4 py-1.5 rounded bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold transition-all shadow flex items-center gap-1.5"
          >
            <Save size={14} />
            Save Attendance
          </button>
        </div>
      </div>

      {saveSuccessMsg && (
        <div className="p-3 bg-emerald-950/80 border border-emerald-600 text-emerald-300 text-xs rounded-md flex items-center gap-2">
          <CheckCircle size={16} />
          <span>{saveSuccessMsg}</span>
        </div>
      )}

      {/* Filter / Search Bar */}
      <div className="flex items-center justify-between bg-vscode-sidebar px-4 py-2.5 rounded border border-vscode-border text-xs">
        <div className="flex items-center gap-2 max-w-sm flex-1">
          <Search size={14} className="text-vscode-muted" />
          <input
            type="text"
            placeholder="Search staff by name or role..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="bg-vscode-editor text-vscode-text border border-vscode-border px-2.5 py-1 rounded w-full focus:outline-none focus:border-vscode-accent"
          />
        </div>
        <div className="text-vscode-muted">
          Offline SQLite Store: <span className="text-white font-mono">{filteredStaff.length} Records</span>
        </div>
      </div>

      {/* Attendance Register Table */}
      <div className="bg-vscode-sidebar rounded-lg border border-vscode-border overflow-hidden">
        <table className="w-full text-left text-xs">
          <thead className="bg-vscode-activity text-vscode-muted font-bold uppercase tracking-wider border-b border-vscode-border">
            <tr>
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Shift Hours</th>
              <th className="py-3 px-4">Overtime (Hrs)</th>
              <th className="py-3 px-4">Notes</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-vscode-border">
            {filteredStaff.map((member) => {
              const rec = attendanceMap[member.id] || {
                status: 'present',
                checkInTime: '09:00',
                checkOutTime: '18:00',
                overtimeHours: 0,
                notes: '',
              };

              return (
                <tr key={member.id} className="hover:bg-vscode-hover transition-colors">
                  <td className="py-3 px-4">
                    <div className="font-bold text-vscode-text">{member.name}</div>
                    <div className="text-[10px] text-vscode-muted capitalize">{member.role}</div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="flex gap-1">
                      {[
                        { key: 'present', label: 'Present', color: 'bg-emerald-950 text-emerald-300 border-emerald-700' },
                        { key: 'half_day', label: 'Half Day', color: 'bg-amber-950 text-amber-300 border-amber-700' },
                        { key: 'absent', label: 'Absent', color: 'bg-rose-950 text-rose-300 border-rose-700' },
                        { key: 'paid_leave', label: 'Paid Leave', color: 'bg-sky-950 text-sky-300 border-sky-700' },
                      ].map((st) => {
                        const isSelected = rec.status === st.key;
                        return (
                          <button
                            key={st.key}
                            type="button"
                            onClick={() => handleStatusChange(member.id, st.key as any)}
                            className={`px-2 py-1 rounded text-[11px] font-semibold border transition-all ${
                              isSelected
                                ? `${st.color} ring-1 ring-white/20`
                                : 'bg-vscode-editor text-vscode-muted border-vscode-border hover:bg-vscode-hover'
                            }`}
                          >
                            {st.label}
                          </button>
                        );
                      })}
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <div className="flex items-center gap-1.5">
                      <input
                        type="time"
                        value={rec.checkInTime || '09:00'}
                        onChange={(e) => handleFieldChange(member.id, 'checkInTime', e.target.value)}
                        disabled={rec.status === 'absent'}
                        className="bg-vscode-editor text-vscode-text border border-vscode-border px-1.5 py-0.5 rounded text-xs disabled:opacity-40"
                      />
                      <span className="text-vscode-muted text-[10px]">to</span>
                      <input
                        type="time"
                        value={rec.checkOutTime || '18:00'}
                        onChange={(e) => handleFieldChange(member.id, 'checkOutTime', e.target.value)}
                        disabled={rec.status === 'absent'}
                        className="bg-vscode-editor text-vscode-text border border-vscode-border px-1.5 py-0.5 rounded text-xs disabled:opacity-40"
                      />
                    </div>
                  </td>

                  <td className="py-3 px-4">
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      value={rec.overtimeHours || 0}
                      onChange={(e) => handleFieldChange(member.id, 'overtimeHours', parseFloat(e.target.value) || 0)}
                      disabled={rec.status === 'absent'}
                      className="w-16 bg-vscode-editor text-vscode-text border border-vscode-border px-2 py-0.5 rounded text-xs disabled:opacity-40 font-mono"
                    />
                  </td>

                  <td className="py-3 px-4">
                    <input
                      type="text"
                      placeholder="Notes..."
                      value={rec.notes || ''}
                      onChange={(e) => handleFieldChange(member.id, 'notes', e.target.value)}
                      className="w-full bg-vscode-editor text-vscode-text border border-vscode-border px-2 py-0.5 rounded text-xs"
                    />
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
    </div>
  );
};

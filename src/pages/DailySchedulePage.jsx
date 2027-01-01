import { useEffect, useState, useCallback, useMemo, useRef } from 'react';
import { motion } from 'framer-motion';
import {
  ChevronLeft,
  ChevronRight,
  Plus,
  Check,
  Pencil,
  Trash2,
} from 'lucide-react';
import api from '../services/api';
import { getLocalDateString } from '../utils/dateUtils';
import Modal from '../components/Modal';

const defaultCategories = ['Personal', 'DSA', 'React/Node', 'Interview Prep', 'English', 'Routine'];
const CUSTOM_CATEGORY_VALUE = '__custom__';

const emptyForm = {
  timeSlot: '09:00 - 10:00 PM',
  title: '',
  category: 'Personal',
  notes: '',
};

const pad2 = (n) => String(n).padStart(2, '0');

const getMonthDays = (year, monthIndex) => {
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  return Array.from({ length: daysInMonth }, (_, i) => {
    const day = i + 1;
    const dt = new Date(year, monthIndex, day);
    const weekday = dt.toLocaleDateString('en-US', { weekday: 'narrow' });
    const dateStr = `${year}-${pad2(monthIndex + 1)}-${pad2(day)}`;
    return { day, weekday, dateStr, isWeekend: dt.getDay() === 0 || dt.getDay() === 6 };
  });
};

const DailySchedulePage = () => {
  const todayStr = getLocalDateString();
  const now = new Date();

  const [viewYear, setViewYear] = useState(now.getFullYear());
  const [viewMonth, setViewMonth] = useState(now.getMonth());
  const [mobileDateStr, setMobileDateStr] = useState(todayStr);
  const [rows, setRows] = useState([]);
  const [loading, setLoading] = useState(true);

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [saving, setSaving] = useState(false);
  const [customCategories, setCustomCategories] = useState(() => {
    try {
      const saved = localStorage.getItem('cp_custom_categories');
      return saved ? JSON.parse(saved) : [];
    } catch {
      return [];
    }
  });
  const [addingCustomCat, setAddingCustomCat] = useState(false);
  const [customCatInput, setCustomCatInput] = useState('');

  const availableCategories = useMemo(() => {
    const merged = [...defaultCategories, ...customCategories];
    rows.forEach((row) => {
      if (row.category && !merged.includes(row.category)) {
        merged.push(row.category);
      }
    });
    return merged;
  }, [customCategories, rows]);

  const tableScrollRef = useRef(null);
  const todayHeaderRef = useRef(null);

  const monthDays = useMemo(() => getMonthDays(viewYear, viewMonth), [viewYear, viewMonth]);
  const monthLabel = useMemo(
    () =>
      new Date(viewYear, viewMonth, 1).toLocaleDateString('en-US', {
        month: 'long',
        year: 'numeric',
      }),
    [viewYear, viewMonth]
  );

  const monthDateSet = useMemo(() => new Set(monthDays.map((d) => d.dateStr)), [monthDays]);

  const fetchRows = useCallback(async () => {
    try {
      const { data } = await api.get('/routines');
      setRows(data);
    } catch (error) {
      console.error('Failed to load routine schedule:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRows();
  }, [fetchRows]);

  useEffect(() => {
    if (!loading && todayHeaderRef.current && tableScrollRef.current) {
      const container = tableScrollRef.current;
      const cell = todayHeaderRef.current;
      const targetScroll = Math.max(0, cell.offsetLeft - container.clientWidth / 2);
      container.scrollTo({ left: targetScroll, behavior: 'smooth' });
    }
  }, [loading, viewYear, viewMonth]);

  const shiftMonth = (delta) => {
    const next = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setMobileDateStr(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}-01`);
  };

  const goToCurrentMonth = () => {
    const cur = new Date();
    setViewYear(cur.getFullYear());
    setViewMonth(cur.getMonth());
    setMobileDateStr(todayStr);
  };

  const shiftMobileDay = (delta) => {
    const [y, m, d] = mobileDateStr.split('-').map(Number);
    const next = new Date(y, m - 1, d + delta);
    setViewYear(next.getFullYear());
    setViewMonth(next.getMonth());
    setMobileDateStr(`${next.getFullYear()}-${pad2(next.getMonth() + 1)}-${pad2(next.getDate())}`);
  };

  const mobileDateLabel = useMemo(() => {
    const [y, m, d] = mobileDateStr.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('en-US', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
  }, [mobileDateStr]);

  const handleToggleCell = async (rowId, dateStr) => {
    setRows((prev) =>
      prev.map((row) => {
        if (row._id !== rowId) return row;
        const exists = row.completedDates.includes(dateStr);
        return {
          ...row,
          completedDates: exists
            ? row.completedDates.filter((d) => d !== dateStr)
            : [...row.completedDates, dateStr],
        };
      })
    );

    try {
      await api.post(`/routines/${rowId}/toggle`, { date: dateStr });
    } catch {
      fetchRows();
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setAddingCustomCat(false);
    setCustomCatInput('');
    setFormOpen(true);
  };

  const openEditModal = (row) => {
    setEditingId(row._id);
    setForm({
      timeSlot: row.timeSlot,
      title: row.title,
      category: row.category || 'Personal',
      notes: row.notes || '',
    });
    setAddingCustomCat(false);
    setCustomCatInput('');
    setFormOpen(true);
  };

  const handleAddCustomCategory = () => {
    const trimmed = customCatInput.trim();
    if (!trimmed) return;
    if (!availableCategories.includes(trimmed)) {
      const updated = [...customCategories, trimmed];
      setCustomCategories(updated);
      localStorage.setItem('cp_custom_categories', JSON.stringify(updated));
    }
    setForm((prev) => ({ ...prev, category: trimmed }));
    setCustomCatInput('');
    setAddingCustomCat(false);
  };

  const handleSaveRow = async (e) => {
    e.preventDefault();
    const pendingCustom = addingCustomCat ? customCatInput.trim() : '';
    const finalCategory = pendingCustom || form.category || 'Personal';

    if (pendingCustom && !availableCategories.includes(pendingCustom)) {
      const updated = [...customCategories, pendingCustom];
      setCustomCategories(updated);
      localStorage.setItem('cp_custom_categories', JSON.stringify(updated));
    }

    const payload = { ...form, category: finalCategory };
    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/routines/${editingId}`, payload);
        setRows((prev) => prev.map((r) => (r._id === editingId ? data : r)));
      } else {
        const { data } = await api.post('/routines', payload);
        setRows((prev) => [...prev, data]);
      }
      setAddingCustomCat(false);
      setCustomCatInput('');
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteRow = async (id) => {
    const snapshot = rows;
    setRows((prev) => prev.filter((r) => r._id !== id));
    try {
      await api.delete(`/routines/${id}`);
    } catch {
      setRows(snapshot);
    }
  };

  const monthStats = useMemo(() => {
    let completedMonthTicks = 0;
    let completedToday = 0;
    const totalPossible = rows.length * monthDays.length;

    const perDayCounts = {};
    monthDays.forEach((d) => {
      perDayCounts[d.dateStr] = 0;
    });

    rows.forEach((row) => {
      if (row.completedDates.includes(todayStr)) {
        completedToday += 1;
      }
      row.completedDates.forEach((ds) => {
        if (monthDateSet.has(ds)) {
          completedMonthTicks += 1;
          perDayCounts[ds] += 1;
        }
      });
    });

    const monthPct = totalPossible > 0 ? Math.round((completedMonthTicks / totalPossible) * 100) : 0;
    return { completedMonthTicks, totalPossible, monthPct, completedToday, perDayCounts };
  }, [rows, monthDays, monthDateSet, todayStr]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -6 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl sm:text-[38px] font-bold text-text-primary leading-tight">
            Schedule
          </h1>
          <p className="text-[15px] text-text-secondary mt-1">
            6:00 AM to 9:00 PM monthly tracker &middot; {monthDays.length} days in {monthLabel}
          </p>
        </div>

        <button type="button" onClick={openCreateModal} className="cp-btn-primary">
          <Plus className="w-4 h-4" />
          <span>Add Row</span>
        </button>
      </div>

      {/* Month Controls + Summary */}
      <div className="cp-card p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="flex items-center gap-2.5 flex-wrap">
          <button
            type="button"
            onClick={() => shiftMonth(-1)}
            aria-label="Previous month"
            className="cp-circle-btn"
          >
            <ChevronLeft className="w-4 h-4" />
          </button>
          <span className="font-display text-lg font-bold text-text-primary min-w-[165px] text-center">
            {monthLabel}
          </span>
          <button
            type="button"
            onClick={() => shiftMonth(1)}
            aria-label="Next month"
            className="cp-circle-btn"
          >
            <ChevronRight className="w-4 h-4" />
          </button>
          <button
            type="button"
            onClick={goToCurrentMonth}
            className="cp-btn-secondary min-h-[38px] px-4 text-sm ml-1"
          >
            Today
          </button>
        </div>

        <div className="flex flex-wrap items-center gap-6 text-sm tabular-nums">
          <div>
            <span className="text-text-muted block text-xs">Today</span>
            <span className="font-bold text-text-primary text-base">
              {monthStats.completedToday} / {rows.length}
            </span>
          </div>
          <div>
            <span className="text-text-muted block text-xs">Month ticks</span>
            <span className="font-bold text-text-primary text-base">
              {monthStats.completedMonthTicks} / {monthStats.totalPossible}
            </span>
          </div>
          <div>
            <span className="text-text-muted block text-xs">Consistency</span>
            <span
              className="font-bold text-base"
              style={{ color: 'var(--accent-primary)' }}
            >
              {monthStats.monthPct}%
            </span>
          </div>
        </div>
      </div>

      {/* Mobile Responsive View (< 768px) */}
      <div className="md:hidden space-y-4">
        <div className="cp-card p-3.5 space-y-3">
          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={() => shiftMobileDay(-1)}
              aria-label="Previous day"
              className="cp-circle-btn shrink-0"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <div className="text-center">
              <div className="font-display font-bold text-base text-text-primary">
                {mobileDateLabel}
              </div>
              <div className="text-xs text-text-muted tabular-nums">
                {rows.filter((r) => r.completedDates.includes(mobileDateStr)).length} / {rows.length}{' '}
                done
              </div>
            </div>
            <button
              type="button"
              onClick={() => shiftMobileDay(1)}
              aria-label="Next day"
              className="cp-circle-btn shrink-0"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {monthDays.map((d) => {
              const active = d.dateStr === mobileDateStr;
              const isToday = d.dateStr === todayStr;
              return (
                <button
                  key={d.dateStr}
                  type="button"
                  onClick={() => setMobileDateStr(d.dateStr)}
                  className="min-w-[40px] h-[52px] rounded-[12px] border flex flex-col items-center justify-center shrink-0 tabular-nums transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--accent-primary)' : 'var(--bg-subtle)',
                    borderColor: active
                      ? 'var(--accent-primary)'
                      : isToday
                        ? 'var(--accent-primary)'
                        : 'var(--border-color)',
                    color: active ? 'var(--accent-ink)' : 'var(--text-primary)',
                  }}
                >
                  <span
                    className="text-[10px] font-medium leading-none"
                    style={{
                      color: active ? 'var(--accent-ink)' : 'var(--text-muted)',
                      opacity: active ? 0.78 : 1,
                    }}
                  >
                    {d.weekday}
                  </span>
                  <span className="text-sm font-bold leading-none mt-1">{d.day}</span>
                </button>
              );
            })}
          </div>
        </div>

        {loading ? (
          <div className="cp-card p-10 text-center text-sm text-text-muted">
            Loading schedule...
          </div>
        ) : (
          <div className="space-y-2.5">
            {rows.map((row) => {
              const checked = row.completedDates.includes(mobileDateStr);
              const rowMonthCount = monthDays.reduce(
                (acc, d) => acc + (row.completedDates.includes(d.dateStr) ? 1 : 0),
                0
              );

              return (
                <div
                  key={row._id}
                  className="cp-card p-3.5 flex items-center justify-between gap-2.5"
                >
                  <button
                    type="button"
                    onClick={() => handleToggleCell(row._id, mobileDateStr)}
                    className="flex items-center gap-3 min-w-0 flex-1 text-left min-h-[44px]"
                  >
                    <span
                      className="w-6 h-6 rounded-[7px] border flex items-center justify-center shrink-0 transition-colors"
                      style={{
                        backgroundColor: checked ? 'var(--accent-primary)' : 'transparent',
                        borderColor: checked ? 'var(--accent-primary)' : 'var(--border-strong)',
                      }}
                    >
                      {checked && (
                        <Check
                          className="w-4 h-4 stroke-[3]"
                          style={{ color: 'var(--accent-ink, #FFFFFF)' }}
                        />
                      )}
                    </span>
                    <div className="min-w-0 flex-1">
                      <div
                        className="text-[11px] font-semibold tabular-nums"
                        style={{ color: 'var(--accent-primary)' }}
                      >
                        {row.timeSlot}
                      </div>
                      <div
                        className={`text-[15px] font-medium truncate ${
                          checked ? 'line-through text-text-muted' : 'text-text-primary'
                        }`}
                      >
                        {row.title}
                      </div>
                      <div className="text-[11px] text-text-muted mt-0.5 tabular-nums">
                        {rowMonthCount}/{monthDays.length} this month
                      </div>
                    </div>
                  </button>

                  <div className="flex items-center gap-0.5 shrink-0">
                    <button
                      type="button"
                      onClick={() => openEditModal(row)}
                      aria-label="Edit row"
                      className="w-9 h-9 flex items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-subtle"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteRow(row._id)}
                      aria-label="Delete row"
                      className="w-9 h-9 flex items-center justify-center rounded-md text-text-muted hover:text-danger hover:bg-subtle"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop / Tablet Excel-Style Monthly Grid (>= 768px) */}
      <div className="hidden md:block cp-card overflow-hidden">
        {loading ? (
          <div className="p-12 text-center text-text-muted text-[15px]">
            Loading schedule...
          </div>
        ) : (
          <div ref={tableScrollRef} className="overflow-x-auto">
            <table className="border-separate border-spacing-0 w-max min-w-full text-sm">
              <thead>
                <tr>
                  <th
                    className="sticky left-0 z-30 text-left px-4 py-3.5 font-semibold text-text-secondary border-b border-r border-border min-w-[270px] sm:min-w-[310px]"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      boxShadow: '4px 0 12px -6px rgba(0, 0, 0, 0.14)',
                    }}
                  >
                    Time &amp; Schedule
                  </th>

                  {monthDays.map((d) => {
                    const isToday = d.dateStr === todayStr;
                    return (
                      <th
                        key={d.dateStr}
                        ref={isToday ? todayHeaderRef : null}
                        className="px-1 py-2.5 text-center border-b border-r border-border min-w-[42px] w-[42px] select-none tabular-nums"
                        style={{
                          backgroundColor: isToday
                            ? 'var(--accent-primary)'
                            : d.isWeekend
                              ? 'color-mix(in srgb, var(--bg-subtle) 75%, var(--bg-surface))'
                              : 'var(--bg-subtle)',
                          color: isToday ? '#FFFFFF' : 'var(--text-primary)',
                        }}
                      >
                        <div
                          className="text-[10px] font-medium leading-none"
                          style={{
                            color: isToday ? 'rgba(255,255,255,0.85)' : 'var(--text-muted)',
                          }}
                        >
                          {d.weekday}
                        </div>
                        <div className="text-[13px] font-bold mt-1 leading-none">{d.day}</div>
                      </th>
                    );
                  })}

                  <th
                    className="sticky right-0 z-30 px-4 py-3.5 text-center font-semibold text-text-secondary border-b border-l border-border min-w-[84px]"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      boxShadow: '-4px 0 12px -6px rgba(0, 0, 0, 0.14)',
                    }}
                  >
                    Done
                  </th>
                </tr>
              </thead>

              <tbody>
                {rows.map((row, rowIndex) => {
                  const isLastRow = rowIndex === rows.length - 1;
                  const rowCompletedCount = monthDays.reduce(
                    (acc, d) => acc + (row.completedDates.includes(d.dateStr) ? 1 : 0),
                    0
                  );
                  const rowPct =
                    monthDays.length > 0
                      ? Math.round((rowCompletedCount / monthDays.length) * 100)
                      : 0;

                  return (
                    <tr key={row._id} className="group transition-colors">
                      {/* Sticky Left Time + Title Cell */}
                      <td
                        className={`sticky left-0 z-20 px-4 py-2.5 border-r border-border align-middle ${
                          isLastRow ? '' : 'border-b'
                        }`}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          boxShadow: '4px 0 12px -6px rgba(0, 0, 0, 0.12)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <div
                              className="text-[11px] font-semibold tabular-nums leading-tight"
                              style={{ color: 'var(--accent-primary)' }}
                            >
                              {row.timeSlot}
                            </div>
                            <div className="text-[14px] font-medium text-text-primary truncate max-w-[195px] sm:max-w-[230px]">
                              {row.title}
                            </div>
                          </div>
                          <div className="flex items-center gap-0.5 shrink-0 opacity-60 group-hover:opacity-100 transition-opacity">
                            <button
                              type="button"
                              onClick={() => openEditModal(row)}
                              aria-label="Edit row"
                              className="w-7 h-7 flex items-center justify-center rounded-md text-text-muted hover:text-text-primary hover:bg-subtle"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteRow(row._id)}
                              aria-label="Delete row"
                              className="w-7 h-7 flex items-center justify-center rounded-md text-text-muted hover:text-danger hover:bg-subtle"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      </td>

                      {/* Day Tick Cells */}
                      {monthDays.map((d) => {
                        const checked = row.completedDates.includes(d.dateStr);
                        const isToday = d.dateStr === todayStr;

                        return (
                          <td
                            key={d.dateStr}
                            className={`p-0 border-r border-border text-center align-middle ${
                              isLastRow ? '' : 'border-b'
                            }`}
                            style={{
                              backgroundColor: isToday
                                ? 'var(--accent-soft)'
                                : d.isWeekend
                                  ? 'color-mix(in srgb, var(--bg-subtle) 40%, var(--bg-surface))'
                                  : 'var(--bg-surface)',
                            }}
                          >
                            <button
                              type="button"
                              onClick={() => handleToggleCell(row._id, d.dateStr)}
                              aria-label={`${row.title} on ${d.dateStr}`}
                              className="w-[42px] h-[50px] flex items-center justify-center hover:bg-subtle/60 transition-colors"
                            >
                              <span
                                className="w-[22px] h-[22px] rounded-[6px] border flex items-center justify-center transition-colors"
                                style={{
                                  backgroundColor: checked
                                    ? 'var(--accent-primary)'
                                    : 'transparent',
                                  borderColor: checked
                                    ? 'var(--accent-primary)'
                                    : isToday
                                      ? 'var(--accent-primary)'
                                      : 'var(--border-strong)',
                                }}
                              >
                                {checked && (
                                  <Check
                                    className="w-3.5 h-3.5 stroke-[3]"
                                    style={{ color: 'var(--accent-ink, #FFFFFF)' }}
                                  />
                                )}
                              </span>
                            </button>
                          </td>
                        );
                      })}

                      {/* Sticky Right Row Total */}
                      <td
                        className={`sticky right-0 z-20 px-3 py-2 text-center border-l border-border tabular-nums whitespace-nowrap ${
                          isLastRow ? '' : 'border-b'
                        }`}
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          boxShadow: '-4px 0 12px -6px rgba(0, 0, 0, 0.12)',
                        }}
                      >
                        <div className="text-[13px] font-bold text-text-primary">
                          {rowCompletedCount}/{monthDays.length}
                        </div>
                        <div className="text-[11px] text-text-muted">{rowPct}%</div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>

              {/* Bottom Daily Totals Row */}
              <tfoot>
                <tr>
                  <td
                    className="sticky left-0 z-30 px-4 py-3 font-semibold text-text-secondary border-t border-r border-border text-xs uppercase tracking-wider"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      boxShadow: '4px 0 12px -6px rgba(0, 0, 0, 0.14)',
                    }}
                  >
                    Daily total
                  </td>
                  {monthDays.map((d) => {
                    const count = monthStats.perDayCounts[d.dateStr] || 0;
                    const isToday = d.dateStr === todayStr;
                    return (
                      <td
                        key={d.dateStr}
                        className="px-1 py-3 text-center border-t border-r border-border text-xs font-bold tabular-nums"
                        style={{
                          backgroundColor: isToday ? 'var(--accent-soft)' : 'var(--bg-subtle)',
                          color: isToday
                            ? 'var(--accent-primary)'
                            : count > 0
                              ? 'var(--text-primary)'
                              : 'var(--text-muted)',
                        }}
                      >
                        {count}
                      </td>
                    );
                  })}
                  <td
                    className="sticky right-0 z-30 px-3 py-3 text-center border-t border-l border-border text-xs font-bold tabular-nums"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      color: 'var(--accent-primary)',
                      boxShadow: '-4px 0 12px -6px rgba(0, 0, 0, 0.14)',
                    }}
                  >
                    {monthStats.monthPct}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        )}
      </div>

      {/* Add / Edit Row Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit routine row' : 'Add routine row'}
      >
        <form onSubmit={handleSaveRow} className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Time slot
            </label>
            <input
              required
              className="cp-input"
              placeholder="e.g. 06:00 - 07:00 AM"
              value={form.timeSlot}
              onChange={(e) => setForm({ ...form, timeSlot: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Activity / task
            </label>
            <input
              required
              className="cp-input"
              placeholder="e.g. DSA Practice"
              value={form.title}
              onChange={(e) => setForm({ ...form, title: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Category
            </label>
            <select
              className="cp-input"
              value={addingCustomCat ? CUSTOM_CATEGORY_VALUE : form.category}
              onChange={(e) => {
                if (e.target.value === CUSTOM_CATEGORY_VALUE) {
                  setAddingCustomCat(true);
                } else {
                  setAddingCustomCat(false);
                  setCustomCatInput('');
                  setForm({ ...form, category: e.target.value });
                }
              }}
            >
              {availableCategories.map((cat) => (
                <option key={cat} value={cat}>
                  {cat}
                </option>
              ))}
              <option value={CUSTOM_CATEGORY_VALUE}>+ Custom category...</option>
            </select>

            {addingCustomCat && (
              <div className="flex items-center gap-2 mt-2.5">
                <input
                  type="text"
                  autoFocus
                  className="cp-input"
                  placeholder="Enter custom category (e.g. Gym, SQL)"
                  value={customCatInput}
                  onChange={(e) => setCustomCatInput(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') {
                      e.preventDefault();
                      handleAddCustomCategory();
                    }
                  }}
                />
                <button
                  type="button"
                  onClick={handleAddCustomCategory}
                  className="cp-btn-primary shrink-0 px-4"
                >
                  Add
                </button>
              </div>
            )}
          </div>

          <div>
            <label className="block text-sm font-medium text-text-secondary mb-1.5">
              Notes
            </label>
            <textarea
              rows={2}
              className="cp-input resize-none"
              value={form.notes}
              onChange={(e) => setForm({ ...form, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button type="button" onClick={() => setFormOpen(false)} className="cp-btn-secondary">
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cp-btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update' : 'Add row'}
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
};

export default DailySchedulePage;

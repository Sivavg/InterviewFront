import { useEffect, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  Search,
  Plus,
  Pencil,
  Trash2,
  X,
  LayoutGrid,
  List,
  ArrowUpDown,
  Copy,
  Check,
} from 'lucide-react';
import api from '../services/api';
import { getLocalDateString, formatReadableDate } from '../utils/dateUtils';
import CompanyAvatar from '../components/CompanyAvatar';
import Modal from '../components/Modal';

const statusFilters = [
  'All',
  'Selected',
  'Passed',
  'Next Round',
  'Pending Result',
  'On Hold',
  'Follow-up Needed',
  'Rejected',
  'No Show',
  'Withdrawn',
];

const emptyForm = {
  companyName: '',
  role: '',
  interviewDate: getLocalDateString(),
  location: '',
  roundsCleared: '1',
  outcome: 'Pending Result',
  expectedCtc: '',
  questionsAsked: '',
  notes: '',
};

const AttendedPage = () => {
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('All');
  const [sortOption, setSortOption] = useState('date_desc');
  const [viewMode, setViewMode] = useState('cards');

  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);
  const [detailRecord, setDetailRecord] = useState(null);
  const [saving, setSaving] = useState(false);
  const [copiedId, setCopiedId] = useState(null);

  const fetchRecords = useCallback(async () => {
    try {
      const { data } = await api.get('/attended');
      setRecords(data);
    } catch (error) {
      console.error('Failed to load attended companies:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchRecords();
  }, [fetchRecords]);

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records
      .filter((rec) => {
        const matchesStatus = statusFilter === 'All' || rec.outcome === statusFilter;
        const matchesQuery =
          !q ||
          rec.companyName.toLowerCase().includes(q) ||
          rec.role.toLowerCase().includes(q) ||
          (rec.location || '').toLowerCase().includes(q) ||
          (rec.questionsAsked || '').toLowerCase().includes(q);
        return matchesStatus && matchesQuery;
      })
      .sort((a, b) => {
        if (sortOption === 'date_asc') {
          return (a.interviewDate || '').localeCompare(b.interviewDate || '');
        }
        if (sortOption === 'company_asc') {
          return (a.companyName || '').localeCompare(b.companyName || '');
        }
        if (sortOption === 'outcome_asc') {
          return (a.outcome || '').localeCompare(b.outcome || '');
        }
        return (b.interviewDate || '').localeCompare(a.interviewDate || '');
      });
  }, [records, searchQuery, statusFilter, sortOption]);

  const stats = useMemo(() => {
    return {
      total: records.length,
      selected: records.filter((r) => r.outcome === 'Selected' || r.outcome === 'Passed').length,
      waiting: records.filter((r) =>
        ['Pending Result', 'On Hold', 'Next Round'].includes(r.outcome)
      ).length,
      followUp: records.filter((r) => r.outcome === 'Follow-up Needed').length,
    };
  }, [records]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormOpen(true);
  };

  const openEditModal = (rec) => {
    setEditingId(rec._id);
    setForm({
      companyName: rec.companyName,
      role: rec.role,
      interviewDate: rec.interviewDate,
      location: rec.location || '',
      roundsCleared: rec.roundsCleared || '1',
      outcome: rec.outcome || 'Pending Result',
      expectedCtc: rec.expectedCtc || '',
      questionsAsked: rec.questionsAsked || '',
      notes: rec.notes || '',
    });
    setFormOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/attended/${editingId}`, form);
        setRecords((prev) => prev.map((r) => (r._id === editingId ? data : r)));
        if (detailRecord?._id === editingId) {
          setDetailRecord(data);
        }
      } else {
        const { data } = await api.post('/attended', form);
        setRecords((prev) => [data, ...prev]);
      }
      setFormOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleQuickOutcomeChange = async (rec, newOutcome) => {
    const previous = rec.outcome;
    setRecords((prev) =>
      prev.map((r) => (r._id === rec._id ? { ...r, outcome: newOutcome } : r))
    );
    if (detailRecord?._id === rec._id) {
      setDetailRecord((prev) => ({ ...prev, outcome: newOutcome }));
    }
    try {
      await api.put(`/attended/${rec._id}`, { outcome: newOutcome });
    } catch {
      setRecords((prev) =>
        prev.map((r) => (r._id === rec._id ? { ...r, outcome: previous } : r))
      );
      if (detailRecord?._id === rec._id) {
        setDetailRecord((prev) => ({ ...prev, outcome: previous }));
      }
    }
  };

  const handleDelete = async (id) => {
    const snapshot = records;
    setRecords((prev) => prev.filter((r) => r._id !== id));
    if (detailRecord?._id === id) {
      setDetailRecord(null);
    }
    try {
      await api.delete(`/attended/${id}`);
    } catch {
      setRecords(snapshot);
    }
  };

  const handleCopyQuestions = async (rec) => {
    if (!rec.questionsAsked) return;
    try {
      await navigator.clipboard.writeText(rec.questionsAsked);
      setCopiedId(rec._id);
      setTimeout(() => setCopiedId(null), 1600);
    } catch {
      // Clipboard unavailable
    }
  };

  const getOutcomeBadgeClass = (outcome) => {
    if (outcome === 'Selected' || outcome === 'Passed') return 'cp-badge-success';
    if (outcome === 'Pending Result' || outcome === 'Next Round') return 'cp-badge-accent';
    if (outcome === 'Follow-up Needed' || outcome === 'On Hold') return 'cp-badge-warning';
    if (outcome === 'Withdrawn') return 'cp-badge-neutral';
    return 'cp-badge-danger';
  };

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-text-primary leading-tight">
            Attended Vault
          </h1>
          <p className="text-sm text-text-secondary mt-1">
            History of interviews attended, questions asked, and outcomes.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="cp-btn-primary">
          <Plus className="w-4 h-4" />
          <span>Add Company</span>
        </button>
      </div>

      {/* Unified Summary Strip */}
      <section className="cp-card overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-border">
          <div className="p-4 sm:p-5 border-r border-border lg:border-r-0">
            <p className="text-xs font-medium text-text-secondary">Total Logged</p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-text-primary font-display tabular-nums">
              {stats.total}
            </p>
          </div>
          <div className="p-4 sm:p-5">
            <p className="text-xs font-medium text-text-secondary inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--success)' }} />
              Selected / Passed
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-text-primary font-display tabular-nums">
              {stats.selected}
            </p>
          </div>
          <div className="p-4 sm:p-5 border-r border-border lg:border-r-0 border-t lg:border-t-0">
            <p className="text-xs font-medium text-text-secondary inline-flex items-center gap-1.5">
              <span
                className="w-2 h-2 rounded-full"
                style={{ backgroundColor: 'var(--accent-primary)' }}
              />
              Pending / On Hold
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-text-primary font-display tabular-nums">
              {stats.waiting}
            </p>
          </div>
          <div className="p-4 sm:p-5 border-t lg:border-t-0 border-border">
            <p className="text-xs font-medium text-text-secondary inline-flex items-center gap-1.5">
              <span className="w-2 h-2 rounded-full" style={{ backgroundColor: 'var(--warning)' }} />
              Follow-up Needed
            </p>
            <p className="mt-1.5 text-2xl sm:text-3xl font-bold text-text-primary font-display tabular-nums">
              {stats.followUp}
            </p>
          </div>
        </div>
      </section>

      {/* Toolbar: Search + Sort + View Toggle */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div className="relative flex-1 sm:max-w-sm">
            <Search className="w-4 h-4 text-text-muted absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search company, role, location, or questions..."
              className="cp-input pl-10 pr-9"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search"
                className="w-7 h-7 flex items-center justify-center rounded text-text-muted hover:text-text-primary absolute right-2 top-1/2 -translate-y-1/2"
              >
                <X className="w-3.5 h-3.5" />
              </button>
            )}
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex-1 sm:flex-initial">
              <ArrowUpDown className="w-3.5 h-3.5 text-text-muted absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <select
                aria-label="Sort companies"
                value={sortOption}
                onChange={(e) => setSortOption(e.target.value)}
                className="cp-input pl-8 pr-3 py-2 text-sm min-h-[42px]"
              >
                <option value="date_desc">Newest first</option>
                <option value="date_asc">Oldest first</option>
                <option value="company_asc">Company A–Z</option>
                <option value="outcome_asc">Outcome</option>
              </select>
            </div>

            <div className="hidden md:flex items-center p-1 rounded-lg border border-border bg-surface">
              <button
                type="button"
                onClick={() => setViewMode('cards')}
                aria-label="Card view"
                className={`w-9 h-8 rounded-md flex items-center justify-center transition-colors ${
                  viewMode === 'cards'
                    ? 'bg-subtle text-text-primary'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <LayoutGrid className="w-4 h-4" />
              </button>
              <button
                type="button"
                onClick={() => setViewMode('table')}
                aria-label="Table view"
                className={`w-9 h-8 rounded-md flex items-center justify-center transition-colors ${
                  viewMode === 'table'
                    ? 'bg-subtle text-text-primary'
                    : 'text-text-muted hover:text-text-primary'
                }`}
              >
                <List className="w-4 h-4" />
              </button>
            </div>
          </div>
        </div>

        {/* Status Filter Chips */}
        <div className="flex items-center gap-2 overflow-x-auto pb-1">
          {statusFilters.map((status) => {
            const active = statusFilter === status;
            return (
              <button
                key={status}
                type="button"
                onClick={() => setStatusFilter(status)}
                className={`min-h-[38px] px-3.5 rounded-full text-xs sm:text-sm font-medium whitespace-nowrap border transition-colors ${
                  active
                    ? 'border-accent text-accent'
                    : 'border-border bg-surface text-text-secondary hover:text-text-primary'
                }`}
                style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
              >
                {status}
              </button>
            );
          })}
        </div>
      </div>

      {/* Content */}
      {loading ? (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4">
          {[1, 2, 3].map((n) => (
            <div key={n} className="cp-card h-44 animate-pulse bg-subtle/40" />
          ))}
        </div>
      ) : filteredRecords.length === 0 ? (
        <div className="cp-card p-12 text-center">
          <p className="text-base font-medium text-text-primary">
            {records.length === 0 ? 'No attended companies yet.' : 'No matching records found.'}
          </p>
          <p className="text-sm text-text-secondary mt-1">
            {records.length === 0
              ? 'Mark an interview as attended or add a company manually.'
              : 'Try clearing your search or choosing another status filter.'}
          </p>
          {records.length === 0 && (
            <button type="button" onClick={openCreateModal} className="cp-btn-primary mt-4">
              <Plus className="w-4 h-4" />
              <span>Add Company</span>
            </button>
          )}
        </div>
      ) : viewMode === 'table' ? (
        /* Desktop Sortable Table */
        <div className="hidden md:block cp-card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-subtle/60 text-xs font-semibold text-text-secondary">
                  <th className="py-3 px-5">Company</th>
                  <th className="py-3 px-4">Date</th>
                  <th className="py-3 px-4">Location</th>
                  <th className="py-3 px-4">Rounds</th>
                  <th className="py-3 px-4">CTC</th>
                  <th className="py-3 px-4">Outcome</th>
                  <th className="py-3 px-5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border text-sm">
                {filteredRecords.map((rec) => (
                  <tr
                    key={rec._id}
                    onClick={() => setDetailRecord(rec)}
                    className="hover:bg-subtle/35 transition-colors cursor-pointer"
                  >
                    <td className="py-3.5 px-5">
                      <div className="flex items-center gap-3">
                        <CompanyAvatar name={rec.companyName} />
                        <div>
                          <p className="font-semibold text-text-primary">{rec.companyName}</p>
                          <p className="text-xs text-text-secondary">{rec.role}</p>
                        </div>
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-text-secondary whitespace-nowrap tabular-nums">
                      {formatReadableDate(rec.interviewDate)}
                    </td>
                    <td className="py-3.5 px-4 text-text-secondary">{rec.location || '—'}</td>
                    <td className="py-3.5 px-4 text-text-primary font-medium">
                      {rec.roundsCleared || '1'}
                    </td>
                    <td className="py-3.5 px-4 text-text-secondary">{rec.expectedCtc || '—'}</td>
                    <td className="py-3.5 px-4">
                      <span className={`cp-badge ${getOutcomeBadgeClass(rec.outcome)}`}>
                        {rec.outcome}
                      </span>
                    </td>
                    <td
                      className="py-3.5 px-5"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(rec)}
                          aria-label="Edit record"
                          className="w-9 h-9 flex items-center justify-center rounded-md text-text-secondary hover:text-text-primary hover:bg-subtle transition-colors"
                        >
                          <Pencil className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => handleDelete(rec._id)}
                          aria-label="Delete record"
                          className="w-9 h-9 flex items-center justify-center rounded-md text-text-secondary hover:text-danger hover:bg-subtle transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      ) : (
        /* Responsive Card Grid (Mobile + Desktop) */
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-4 items-stretch">
          <AnimatePresence>
            {filteredRecords.map((rec) => (
              <motion.article
                key={rec._id}
                layout
                initial={{ opacity: 0, scale: 0.985 }}
                animate={{ opacity: 1, scale: 1 }}
                exit={{ opacity: 0, scale: 0.98 }}
                transition={{ duration: 0.18, ease: [0.22, 1, 0.36, 1] }}
                onClick={() => setDetailRecord(rec)}
                className="cp-card p-5 flex flex-col justify-between gap-4 cursor-pointer hover:border-border-strong hover:bg-subtle/20 transition-colors"
              >
                <div className="space-y-3.5">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3 min-w-0">
                      <CompanyAvatar name={rec.companyName} />
                      <div className="min-w-0">
                        <h3 className="text-[15px] font-semibold text-text-primary truncate">
                          {rec.companyName}
                        </h3>
                        <p className="text-xs text-text-secondary truncate mt-0.5">{rec.role}</p>
                      </div>
                    </div>
                    <span className={`cp-badge shrink-0 ${getOutcomeBadgeClass(rec.outcome)}`}>
                      {rec.outcome}
                    </span>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-text-secondary tabular-nums">
                    <span>{formatReadableDate(rec.interviewDate)}</span>
                    {rec.location && (
                      <>
                        <span className="text-text-muted">&middot;</span>
                        <span>{rec.location}</span>
                      </>
                    )}
                    <span className="text-text-muted">&middot;</span>
                    <span>Rounds: {rec.roundsCleared || '1'}</span>
                    {rec.expectedCtc && (
                      <>
                        <span className="text-text-muted">&middot;</span>
                        <span className="text-text-primary font-medium">{rec.expectedCtc}</span>
                      </>
                    )}
                  </div>

                  {(rec.questionsAsked || rec.notes) && (
                    <p className="text-xs text-text-secondary bg-subtle/70 rounded-md px-3 py-2 line-clamp-2">
                      {rec.questionsAsked || rec.notes}
                    </p>
                  )}
                </div>

                <div
                  className="pt-3 border-t border-border flex items-center justify-between gap-2"
                  onClick={(e) => e.stopPropagation()}
                >
                  <button
                    type="button"
                    onClick={() => setDetailRecord(rec)}
                    className="text-xs font-medium text-accent hover:underline min-h-[36px] px-1"
                  >
                    View details
                  </button>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditModal(rec)}
                      aria-label="Edit record"
                      className="w-9 h-9 flex items-center justify-center rounded-md text-text-secondary hover:text-text-primary hover:bg-subtle transition-colors"
                    >
                      <Pencil className="w-4 h-4" />
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDelete(rec._id)}
                      aria-label="Delete record"
                      className="w-9 h-9 flex items-center justify-center rounded-md text-text-secondary hover:text-danger hover:bg-subtle transition-colors"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                </div>
              </motion.article>
            ))}
          </AnimatePresence>
        </div>
      )}

      {/* Add / Edit Modal */}
      <Modal
        isOpen={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingId ? 'Edit Company' : 'Add Company'}
      >
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Company</label>
              <input
                required
                className="cp-input"
                value={form.companyName}
                onChange={(e) => setForm({ ...form, companyName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Role</label>
              <input
                required
                className="cp-input"
                value={form.role}
                onChange={(e) => setForm({ ...form, role: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Interview Date
              </label>
              <input
                type="date"
                required
                className="cp-input"
                value={form.interviewDate}
                onChange={(e) => setForm({ ...form, interviewDate: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Location</label>
              <input
                className="cp-input"
                placeholder="Chennai / Online"
                value={form.location}
                onChange={(e) => setForm({ ...form, location: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Rounds</label>
              <input
                className="cp-input"
                placeholder="e.g. 2 / 3"
                value={form.roundsCleared}
                onChange={(e) => setForm({ ...form, roundsCleared: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Outcome</label>
              <select
                className="cp-input"
                value={form.outcome}
                onChange={(e) => setForm({ ...form, outcome: e.target.value })}
              >
                <option value="Selected">Selected</option>
                <option value="Passed">Passed</option>
                <option value="Next Round">Next Round</option>
                <option value="Pending Result">Pending Result</option>
                <option value="On Hold">On Hold</option>
                <option value="Follow-up Needed">Follow-up Needed</option>
                <option value="Rejected">Rejected</option>
                <option value="No Show">No Show</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">CTC</label>
              <input
                className="cp-input"
                placeholder="e.g. 8 LPA"
                value={form.expectedCtc}
                onChange={(e) => setForm({ ...form, expectedCtc: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Questions Asked
            </label>
            <textarea
              rows={3}
              className="cp-input resize-none"
              value={form.questionsAsked}
              onChange={(e) => setForm({ ...form, questionsAsked: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Notes</label>
            <textarea
              rows={3}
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
              {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Details Modal with Quick Status Update & Copy Questions */}
      <Modal
        isOpen={Boolean(detailRecord)}
        onClose={() => setDetailRecord(null)}
        title={detailRecord?.companyName || ''}
        subtitle={
          detailRecord
            ? `${detailRecord.role} · ${formatReadableDate(detailRecord.interviewDate)}`
            : ''
        }
      >
        {detailRecord && (
          <div className="space-y-5">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 p-3.5 rounded-lg bg-primary border border-border">
              <div>
                <p className="text-xs font-medium text-text-muted">Update Outcome</p>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-text-secondary">
                  <span>Rounds: {detailRecord.roundsCleared || '1'}</span>
                  {detailRecord.location && (
                    <>
                      <span>&middot;</span>
                      <span>{detailRecord.location}</span>
                    </>
                  )}
                  {detailRecord.expectedCtc && (
                    <>
                      <span>&middot;</span>
                      <span>CTC: {detailRecord.expectedCtc}</span>
                    </>
                  )}
                </div>
              </div>
              <select
                aria-label="Update outcome"
                value={detailRecord.outcome}
                onChange={(e) => handleQuickOutcomeChange(detailRecord, e.target.value)}
                className="cp-input w-full sm:w-auto py-2 text-sm min-h-[40px]"
              >
                <option value="Selected">Selected</option>
                <option value="Passed">Passed</option>
                <option value="Next Round">Next Round</option>
                <option value="Pending Result">Pending Result</option>
                <option value="On Hold">On Hold</option>
                <option value="Follow-up Needed">Follow-up Needed</option>
                <option value="Rejected">Rejected</option>
                <option value="No Show">No Show</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <h4 className="text-sm font-semibold text-text-primary">Questions Asked</h4>
                {detailRecord.questionsAsked && (
                  <button
                    type="button"
                    onClick={() => handleCopyQuestions(detailRecord)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-text-secondary hover:text-text-primary"
                  >
                    {copiedId === detailRecord._id ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-success" />
                        <span>Copied</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copy</span>
                      </>
                    )}
                  </button>
                )}
              </div>
              <div className="p-3.5 rounded-lg bg-subtle text-sm text-text-primary whitespace-pre-wrap">
                {detailRecord.questionsAsked || 'No questions added.'}
              </div>
            </div>

            <div>
              <h4 className="text-sm font-semibold text-text-primary mb-1.5">Notes</h4>
              <div className="p-3.5 rounded-lg bg-subtle text-sm text-text-primary whitespace-pre-wrap">
                {detailRecord.notes || 'No notes added.'}
              </div>
            </div>

            <div className="flex justify-end gap-2.5 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  const rec = detailRecord;
                  setDetailRecord(null);
                  openEditModal(rec);
                }}
                className="cp-btn-secondary"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setDetailRecord(null)}
                className="cp-btn-primary"
              >
                Close
              </button>
            </div>
          </div>
        )}
      </Modal>
    </motion.div>
  );
};

export default AttendedPage;

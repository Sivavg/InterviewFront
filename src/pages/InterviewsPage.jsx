import { useEffect, useState, useMemo, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Plus, Pencil, Trash2, Check, ExternalLink, CornerDownRight, Eye } from 'lucide-react';
import api from '../services/api';
import { getLocalDateString, formatReadableDate } from '../utils/dateUtils';
import Modal from '../components/Modal';

const filterTabs = ['All', 'Scheduled', 'Online', 'In-Person', 'Completed'];

const emptyForm = {
  companyName: '',
  role: '',
  date: getLocalDateString(),
  time: '10:00 AM',
  mode: 'Online',
  locationOrLink: '',
  roundName: 'Technical',
  prepStatus: 'In Progress',
  notes: '',
};

const emptyAttendForm = {
  roundsCleared: '1',
  outcome: 'Pending Result',
  expectedCtc: '',
  questionsAsked: '',
  notes: '',
  nextRoundName: 'Round 2',
  nextRoundDate: getLocalDateString(),
  nextRoundTime: '11:00 AM',
  nextRoundMode: 'Online',
  nextRoundLocationOrLink: '',
  nextRoundNotes: '',
};

const emptyNextRoundForm = {
  roundName: 'Round 2',
  date: getLocalDateString(),
  time: '11:00 AM',
  mode: 'Online',
  locationOrLink: '',
  notes: '',
};

const InterviewsPage = () => {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);
  const [activeFilter, setActiveFilter] = useState('All');

  const [formModalOpen, setFormModalOpen] = useState(false);
  const [editingId, setEditingId] = useState(null);
  const [form, setForm] = useState(emptyForm);

  const [attendTarget, setAttendTarget] = useState(null);
  const [attendForm, setAttendForm] = useState(emptyAttendForm);

  const [nextRoundTarget, setNextRoundTarget] = useState(null);
  const [nextRoundForm, setNextRoundForm] = useState(emptyNextRoundForm);

  const [detailTarget, setDetailTarget] = useState(null);

  const [saving, setSaving] = useState(false);

  const fetchInterviews = useCallback(async () => {
    try {
      const { data } = await api.get('/interviews');
      setInterviews(data);
    } catch (error) {
      console.error('Failed to load interviews:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchInterviews();
  }, [fetchInterviews]);

  const { rootInterviews, childrenByParent } = useMemo(() => {
    const idSet = new Set(interviews.map((i) => i._id));
    const map = {};

    interviews.forEach((item) => {
      if (item.parentInterviewId && idSet.has(item.parentInterviewId)) {
        if (!map[item.parentInterviewId]) {
          map[item.parentInterviewId] = [];
        }
        map[item.parentInterviewId].push(item);
      }
    });

    const roots = interviews.filter(
      (item) => !item.parentInterviewId || !idSet.has(item.parentInterviewId)
    );

    return { rootInterviews: roots, childrenByParent: map };
  }, [interviews]);

  const collectChain = useCallback(
    (rootItem) => {
      const chain = [];
      const queue = [...(childrenByParent[rootItem._id] || [])];
      while (queue.length > 0) {
        const next = queue.shift();
        chain.push(next);
        if (childrenByParent[next._id]) {
          queue.push(...childrenByParent[next._id]);
        }
      }
      return chain;
    },
    [childrenByParent]
  );

  const filteredInterviews = useMemo(() => {
    if (activeFilter === 'All') {
      return rootInterviews;
    }
    return interviews.filter((item) => {
      if (activeFilter === 'Scheduled') return item.status === 'Scheduled';
      if (activeFilter === 'Completed') return item.status === 'Completed';
      if (activeFilter === 'Online') return item.mode === 'Online';
      if (activeFilter === 'In-Person') return item.mode === 'Walk-in';
      return true;
    });
  }, [interviews, rootInterviews, activeFilter]);

  const openCreateModal = () => {
    setEditingId(null);
    setForm(emptyForm);
    setFormModalOpen(true);
  };

  const openEditModal = (item) => {
    setEditingId(item._id);
    setForm({
      companyName: item.companyName,
      role: item.role,
      date: item.date,
      time: item.time,
      mode: item.mode,
      locationOrLink: item.locationOrLink || '',
      roundName: item.roundName || '',
      prepStatus: item.prepStatus || 'In Progress',
      notes: item.notes || '',
    });
    setFormModalOpen(true);
  };

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      if (editingId) {
        const { data } = await api.put(`/interviews/${editingId}`, form);
        setInterviews((prev) => prev.map((item) => (item._id === editingId ? data : item)));
      } else {
        const { data } = await api.post('/interviews', form);
        setInterviews((prev) => [...prev, data]);
      }
      setFormModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id) => {
    const snapshot = interviews;
    setInterviews((prev) => prev.filter((item) => item._id !== id));
    try {
      await api.delete(`/interviews/${id}`);
    } catch {
      setInterviews(snapshot);
    }
  };

  const openAttendModal = (item) => {
    const nextNum = (item.roundNumber || 1) + 1;
    setAttendTarget(item);
    setAttendForm({
      ...emptyAttendForm,
      roundsCleared: item.roundName || `Round ${item.roundNumber || 1}`,
      outcome: 'Pending Result',
      notes: item.notes || '',
      nextRoundName: `Round ${nextNum}`,
      nextRoundDate: item.date || getLocalDateString(),
      nextRoundTime: '11:00 AM',
      nextRoundMode: item.mode || 'Online',
    });
  };

  const handleConfirmAttended = async (e) => {
    e.preventDefault();
    if (!attendTarget) return;
    setSaving(true);
    try {
      const payload = {
        roundsCleared: attendForm.roundsCleared,
        outcome: attendForm.outcome,
        expectedCtc: attendForm.expectedCtc,
        questionsAsked: attendForm.questionsAsked,
        notes: attendForm.notes,
      };

      if (attendForm.outcome === 'Next Round' && attendForm.nextRoundDate && attendForm.nextRoundTime) {
        payload.nextRound = {
          roundName: attendForm.nextRoundName,
          date: attendForm.nextRoundDate,
          time: attendForm.nextRoundTime,
          mode: attendForm.nextRoundMode,
          locationOrLink: attendForm.nextRoundLocationOrLink,
          notes: attendForm.nextRoundNotes,
        };
      }

      const { data } = await api.post(`/interviews/${attendTarget._id}/attend`, payload);
      setInterviews((prev) => {
        const updated = prev.map((item) =>
          item._id === attendTarget._id ? data.interview : item
        );
        return data.nextInterview ? [...updated, data.nextInterview] : updated;
      });
      setAttendTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const openNextRoundModal = (item) => {
    const nextNum = (item.roundNumber || 1) + 1;
    setNextRoundTarget(item);
    setNextRoundForm({
      roundName: `Round ${nextNum}`,
      date: getLocalDateString(),
      time: '11:00 AM',
      mode: item.mode || 'Online',
      locationOrLink: '',
      notes: '',
    });
  };

  const handleScheduleNextRound = async (e) => {
    e.preventDefault();
    if (!nextRoundTarget) return;
    setSaving(true);
    try {
      const { data } = await api.post(
        `/interviews/${nextRoundTarget._id}/next-round`,
        nextRoundForm
      );
      setInterviews((prev) => [
        ...prev.map((item) => (item._id === nextRoundTarget._id ? data.parent : item)),
        data.nextInterview,
      ]);
      setNextRoundTarget(null);
    } finally {
      setSaving(false);
    }
  };

  const getPrepBadgeClass = (prep) => {
    if (prep === 'Ready') return 'cp-badge-success';
    if (prep === 'In Progress') return 'cp-badge-warning';
    return 'cp-badge-neutral';
  };

  const getResultBadgeClass = (result) => {
    if (result === 'Selected' || result === 'Passed') return 'cp-badge-success';
    if (result === 'Next Round') return 'cp-badge-accent';
    if (result === 'Rejected' || result === 'No Show') return 'cp-badge-danger';
    if (result === 'On Hold' || result === 'Pending Result') return 'cp-badge-warning';
    return 'cp-badge-neutral';
  };

  const getRootOf = useCallback(
    (item) => {
      const byId = new Map(interviews.map((i) => [i._id, i]));
      let cur = item;
      const visited = new Set([cur._id]);
      while (cur.parentInterviewId && byId.has(cur.parentInterviewId) && !visited.has(cur.parentInterviewId)) {
        cur = byId.get(cur.parentInterviewId);
        visited.add(cur._id);
      }
      return cur;
    },
    [interviews]
  );

  const detailChain = useMemo(() => {
    if (!detailTarget) return [];
    const root = getRootOf(detailTarget);
    return [root, ...collectChain(root)];
  }, [detailTarget, getRootOf, collectChain]);

  const isUrl = (val) =>
    Boolean(val && (val.startsWith('http://') || val.startsWith('https://')));

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: -8 }}
      transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-text-primary leading-tight">
            Interviews
          </h1>
          <p className="text-[15px] text-text-secondary mt-1">
            Manage upcoming rounds, results, and next-round schedules.
          </p>
        </div>
        <button type="button" onClick={openCreateModal} className="cp-btn-primary">
          <Plus className="w-4 h-4" />
          <span>Add Interview</span>
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {filterTabs.map((tab) => {
          const active = activeFilter === tab;
          return (
            <button
              key={tab}
              type="button"
              onClick={() => setActiveFilter(tab)}
              className={`min-h-[42px] px-4 rounded-full text-sm font-medium whitespace-nowrap border transition-colors ${
                active
                  ? 'border-accent text-accent'
                  : 'border-border bg-surface text-text-secondary hover:text-text-primary'
              }`}
              style={active ? { backgroundColor: 'var(--accent-soft)' } : undefined}
            >
              {tab}
            </button>
          );
        })}
      </div>

      {/* Interviews List */}
      {loading ? (
        <div className="cp-card p-12 text-center text-[15px] text-text-muted">Loading...</div>
      ) : filteredInterviews.length === 0 ? (
        <div className="cp-card p-12 text-center">
          <p className="text-base font-medium text-text-primary">No interviews found.</p>
          <p className="text-sm text-text-secondary mt-1">
            Try a different filter or add a new interview.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 items-start">
          <AnimatePresence>
            {filteredInterviews.map((item) => {
              const isCompleted = item.status === 'Completed';
              const linkIsUrl = isUrl(item.locationOrLink);
              const followUpRounds = activeFilter === 'All' ? collectChain(item) : [];
              const hasNextRound = (childrenByParent[item._id] || []).length > 0;
              const lastRound =
                followUpRounds.length > 0 ? followUpRounds[followUpRounds.length - 1] : item;
              const canAddNextRound =
                isCompleted &&
                !hasNextRound &&
                !['Selected', 'Rejected', 'Withdrawn', 'No Show'].includes(item.result);

              const [yr, mo, dy] = (item.date || '').split('-').map(Number);
              const dateTile = yr ? new Date(yr, mo - 1, dy) : new Date();
              const monthShort = dateTile
                .toLocaleDateString('en-US', { month: 'short' })
                .toUpperCase();
              const dayNum = String(dateTile.getDate()).padStart(2, '0');

              return (
                <motion.article
                  key={item._id}
                  layout
                  initial={{ opacity: 0, scale: 0.98 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 0.97 }}
                  transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
                  className="cp-card-interactive p-5 sm:p-6 flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3.5">
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex items-start gap-3.5 min-w-0">
                        <div className="w-12 h-12 rounded-lg border border-border bg-primary flex flex-col items-center justify-center shrink-0 tabular-nums">
                          <span className="text-[11px] font-semibold text-accent leading-none">
                            {monthShort}
                          </span>
                          <span className="text-base font-bold text-text-primary leading-tight mt-0.5">
                            {dayNum}
                          </span>
                        </div>
                        <div className="min-w-0">
                          <h3 className="text-base font-semibold text-text-primary">
                            {item.companyName}
                          </h3>
                          <p className="text-sm text-text-secondary mt-0.5">{item.role}</p>
                        </div>
                      </div>
                      <span
                        className={`cp-badge shrink-0 ${
                          isCompleted
                            ? item.result
                              ? getResultBadgeClass(item.result)
                              : 'cp-badge-success'
                            : getPrepBadgeClass(item.prepStatus)
                        }`}
                      >
                        {isCompleted ? item.result || 'Attended' : item.prepStatus}
                      </span>
                    </div>

                    <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-secondary tabular-nums">
                      <span>{formatReadableDate(item.date)}</span>
                      <span className="text-text-muted">&middot;</span>
                      <span>{item.time}</span>
                      <span className="text-text-muted">&middot;</span>
                      <span>{item.mode}</span>
                      <span className="text-text-muted">&middot;</span>
                      <span className="font-medium text-text-primary">{item.roundName}</span>
                    </div>

                    {item.locationOrLink && (
                      <div className="text-sm">
                        {linkIsUrl ? (
                          <a
                            href={item.locationOrLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1.5 text-accent hover:underline font-medium"
                          >
                            <span>Open meeting link</span>
                            <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                          </a>
                        ) : (
                          <span className="text-text-secondary">{item.locationOrLink}</span>
                        )}
                      </div>
                    )}

                    {item.notes && (
                      <p className="text-sm text-text-secondary bg-subtle/80 rounded-md px-3 py-2 line-clamp-2">
                        {item.notes}
                      </p>
                    )}

                    {/* Nested Next Rounds Chain */}
                    {followUpRounds.length > 0 && (
                      <div className="pt-2 space-y-2.5">
                        {followUpRounds.map((nextItem) => {
                          const nextCompleted = nextItem.status === 'Completed';
                          const nextLinkIsUrl = isUrl(nextItem.locationOrLink);

                          return (
                            <div
                              key={nextItem._id}
                              className="rounded-lg border border-border bg-primary/70 p-3.5 space-y-2"
                            >
                              <div className="flex items-start justify-between gap-2">
                                <div className="flex items-center gap-2 min-w-0">
                                  <CornerDownRight className="w-4 h-4 text-accent shrink-0" />
                                  <span className="text-sm font-semibold text-text-primary truncate">
                                    Next: {nextItem.roundName}
                                  </span>
                                </div>
                                <span
                                  className={`cp-badge shrink-0 ${
                                    nextCompleted
                                      ? nextItem.result
                                        ? getResultBadgeClass(nextItem.result)
                                        : 'cp-badge-success'
                                      : 'cp-badge-accent'
                                  }`}
                                >
                                  {nextCompleted ? nextItem.result || 'Attended' : 'Scheduled'}
                                </span>
                              </div>

                              <div className="pl-6 flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-text-secondary tabular-nums">
                                <span>{formatReadableDate(nextItem.date)}</span>
                                <span className="text-text-muted">&middot;</span>
                                <span>{nextItem.time}</span>
                                <span className="text-text-muted">&middot;</span>
                                <span>{nextItem.mode}</span>
                              </div>

                              {nextItem.locationOrLink && (
                                <div className="pl-6 text-sm">
                                  {nextLinkIsUrl ? (
                                    <a
                                      href={nextItem.locationOrLink}
                                      target="_blank"
                                      rel="noreferrer"
                                      className="inline-flex items-center gap-1 text-accent hover:underline font-medium"
                                    >
                                      <span>Open link</span>
                                      <ExternalLink className="w-3 h-3 shrink-0" />
                                    </a>
                                  ) : (
                                    <span className="text-text-secondary">
                                      {nextItem.locationOrLink}
                                    </span>
                                  )}
                                </div>
                              )}

                              {nextItem.notes && (
                                <p className="ml-6 text-xs text-text-secondary bg-subtle/80 rounded px-2.5 py-1.5">
                                  {nextItem.notes}
                                </p>
                              )}

                              <div className="pl-6 pt-1 flex flex-wrap items-center justify-between gap-2">
                                {!nextCompleted ? (
                                  <button
                                    type="button"
                                    onClick={() => openAttendModal(nextItem)}
                                    className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-md text-xs font-medium"
                                    style={{
                                      backgroundColor: 'var(--success-soft)',
                                      color: 'var(--success)',
                                    }}
                                  >
                                    <Check className="w-3.5 h-3.5" />
                                    <span>Mark attended</span>
                                  </button>
                                ) : (
                                  nextItem._id === lastRound._id &&
                                  (childrenByParent[nextItem._id] || []).length === 0 &&
                                  !['Selected', 'Rejected', 'Withdrawn', 'No Show'].includes(
                                    nextItem.result
                                  ) && (
                                    <button
                                      type="button"
                                      onClick={() => openNextRoundModal(nextItem)}
                                      className="inline-flex items-center gap-1 px-2.5 min-h-[34px] rounded-md text-xs font-medium"
                                      style={{
                                        backgroundColor: 'var(--accent-soft)',
                                        color: 'var(--accent-primary)',
                                      }}
                                    >
                                      <Plus className="w-3.5 h-3.5" />
                                      <span>Next round</span>
                                    </button>
                                  )
                                )}

                                <div className="flex items-center gap-1 ml-auto">
                                  <button
                                    type="button"
                                    onClick={() => openEditModal(nextItem)}
                                    aria-label="Edit next round"
                                    className="w-8 h-8 flex items-center justify-center rounded-md text-text-secondary hover:text-text-primary hover:bg-subtle"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDelete(nextItem._id)}
                                    aria-label="Delete next round"
                                    className="w-8 h-8 flex items-center justify-center rounded-md text-text-secondary hover:text-danger hover:bg-subtle"
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="pt-3.5 border-t border-border flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      {!isCompleted ? (
                        <button
                          type="button"
                          onClick={() => openAttendModal(item)}
                          className="inline-flex items-center gap-1.5 px-3.5 min-h-[42px] rounded-md text-sm font-medium transition-colors"
                          style={{
                            backgroundColor: 'var(--success-soft)',
                            color: 'var(--success)',
                          }}
                        >
                          <Check className="w-4 h-4" />
                          <span>Mark attended</span>
                        </button>
                      ) : (
                        <>
                          <button
                            type="button"
                            onClick={() => setDetailTarget(item)}
                            className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-md text-sm font-medium border border-border bg-surface text-text-primary hover:bg-subtle transition-colors"
                          >
                            <Eye className="w-4 h-4" />
                            <span>View details</span>
                          </button>
                          {canAddNextRound ? (
                            <button
                              type="button"
                              onClick={() => openNextRoundModal(item)}
                              className="inline-flex items-center gap-1.5 px-3 min-h-[42px] rounded-md text-sm font-medium transition-colors"
                              style={{
                                backgroundColor: 'var(--accent-soft)',
                                color: 'var(--accent-primary)',
                              }}
                            >
                              <Plus className="w-4 h-4" />
                              <span>Next round</span>
                            </button>
                          ) : hasNextRound ? (
                            <span className="text-xs text-text-muted px-1">
                              Next round added
                            </span>
                          ) : null}
                        </>
                      )}
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditModal(item)}
                        aria-label="Edit interview"
                        className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-md text-text-secondary hover:text-text-primary hover:bg-subtle transition-colors"
                      >
                        <Pencil className="w-4 h-4" />
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDelete(item._id)}
                        aria-label="Delete interview"
                        className="min-w-[42px] min-h-[42px] flex items-center justify-center rounded-md text-text-secondary hover:text-danger hover:bg-subtle transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </motion.article>
              );
            })}
          </AnimatePresence>
        </div>
      )}

      {/* Create / Edit Modal */}
      <Modal
        isOpen={formModalOpen}
        onClose={() => setFormModalOpen(false)}
        title={editingId ? 'Edit Interview' : 'Add Interview'}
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
              <label className="block text-sm font-medium text-text-primary mb-1.5">Date</label>
              <input
                type="date"
                required
                className="cp-input"
                value={form.date}
                onChange={(e) => setForm({ ...form, date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Time</label>
              <input
                required
                className="cp-input"
                value={form.time}
                onChange={(e) => setForm({ ...form, time: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Mode</label>
              <select
                className="cp-input"
                value={form.mode}
                onChange={(e) => setForm({ ...form, mode: e.target.value })}
              >
                <option value="Online">Online</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Phone">Phone</option>
              </select>
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Round</label>
              <input
                className="cp-input"
                value={form.roundName}
                onChange={(e) => setForm({ ...form, roundName: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Status</label>
              <select
                className="cp-input"
                value={form.prepStatus}
                onChange={(e) => setForm({ ...form, prepStatus: e.target.value })}
              >
                <option value="Not Started">Not Started</option>
                <option value="In Progress">In Progress</option>
                <option value="Ready">Ready</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Meeting Link or Address
            </label>
            <input
              className="cp-input"
              placeholder="https://meet.google.com/... or office address"
              value={form.locationOrLink}
              onChange={(e) => setForm({ ...form, locationOrLink: e.target.value })}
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
            <button
              type="button"
              onClick={() => setFormModalOpen(false)}
              className="cp-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cp-btn-primary">
              {saving ? 'Saving...' : editingId ? 'Update' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Mark as Attended Modal (with optional Next Round scheduling) */}
      <Modal
        isOpen={Boolean(attendTarget)}
        onClose={() => setAttendTarget(null)}
        title={`Update ${attendTarget?.companyName || ''} Result`}
        subtitle="Log the outcome and optionally schedule the next round date."
      >
        <form onSubmit={handleConfirmAttended} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Rounds Cleared
              </label>
              <input
                className="cp-input"
                placeholder="e.g. Round 1"
                value={attendForm.roundsCleared}
                onChange={(e) => setAttendForm({ ...attendForm, roundsCleared: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Result</label>
              <select
                className="cp-input"
                value={attendForm.outcome}
                onChange={(e) => setAttendForm({ ...attendForm, outcome: e.target.value })}
              >
                <option value="Pending Result">Pending Result</option>
                <option value="On Hold">On Hold</option>
                <option value="Next Round">Next Round (Schedule date)</option>
                <option value="Passed">Passed</option>
                <option value="Selected">Selected</option>
                <option value="Rejected">Rejected</option>
                <option value="No Show">No Show</option>
                <option value="Withdrawn">Withdrawn</option>
              </select>
            </div>
          </div>

          {attendForm.outcome === 'Next Round' && (
            <div className="p-4 rounded-lg border border-border bg-primary/60 space-y-3.5">
              <p className="text-sm font-semibold text-text-primary">Next Round Details</p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Round Name
                  </label>
                  <input
                    required
                    className="cp-input"
                    placeholder="e.g. Technical Round 2"
                    value={attendForm.nextRoundName}
                    onChange={(e) =>
                      setAttendForm({ ...attendForm, nextRoundName: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">Mode</label>
                  <select
                    className="cp-input"
                    value={attendForm.nextRoundMode}
                    onChange={(e) =>
                      setAttendForm({ ...attendForm, nextRoundMode: e.target.value })
                    }
                  >
                    <option value="Online">Online</option>
                    <option value="Walk-in">Walk-in</option>
                    <option value="Phone">Phone</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Next Date
                  </label>
                  <input
                    type="date"
                    required
                    className="cp-input"
                    value={attendForm.nextRoundDate}
                    onChange={(e) =>
                      setAttendForm({ ...attendForm, nextRoundDate: e.target.value })
                    }
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-text-secondary mb-1">
                    Next Time
                  </label>
                  <input
                    required
                    className="cp-input"
                    placeholder="11:00 AM"
                    value={attendForm.nextRoundTime}
                    onChange={(e) =>
                      setAttendForm({ ...attendForm, nextRoundTime: e.target.value })
                    }
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Meeting Link or Address
                </label>
                <input
                  className="cp-input"
                  placeholder="Optional link or office location"
                  value={attendForm.nextRoundLocationOrLink}
                  onChange={(e) =>
                    setAttendForm({ ...attendForm, nextRoundLocationOrLink: e.target.value })
                  }
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-text-secondary mb-1">
                  Prep Notes for Next Round
                </label>
                <input
                  className="cp-input"
                  placeholder="Topics to revise..."
                  value={attendForm.nextRoundNotes}
                  onChange={(e) =>
                    setAttendForm({ ...attendForm, nextRoundNotes: e.target.value })
                  }
                />
              </div>
            </div>
          )}

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Expected CTC
            </label>
            <input
              className="cp-input"
              placeholder="e.g. 8 LPA"
              value={attendForm.expectedCtc}
              onChange={(e) => setAttendForm({ ...attendForm, expectedCtc: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Questions Asked
            </label>
            <textarea
              rows={2}
              className="cp-input resize-none"
              value={attendForm.questionsAsked}
              onChange={(e) => setAttendForm({ ...attendForm, questionsAsked: e.target.value })}
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Notes</label>
            <textarea
              rows={2}
              className="cp-input resize-none"
              value={attendForm.notes}
              onChange={(e) => setAttendForm({ ...attendForm, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setAttendTarget(null)}
              className="cp-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cp-btn-primary">
              {saving
                ? 'Saving...'
                : attendForm.outcome === 'Next Round'
                  ? 'Save & Schedule Next Round'
                  : 'Save Result'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Standalone Schedule Next Round Modal */}
      <Modal
        isOpen={Boolean(nextRoundTarget)}
        onClose={() => setNextRoundTarget(null)}
        title={`Schedule Next Round — ${nextRoundTarget?.companyName || ''}`}
        subtitle={`Adds the next interview right under ${nextRoundTarget?.roundName || 'this round'}.`}
      >
        <form onSubmit={handleScheduleNextRound} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">
                Round Name
              </label>
              <input
                required
                className="cp-input"
                placeholder="e.g. HR / Managerial"
                value={nextRoundForm.roundName}
                onChange={(e) =>
                  setNextRoundForm({ ...nextRoundForm, roundName: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Mode</label>
              <select
                className="cp-input"
                value={nextRoundForm.mode}
                onChange={(e) => setNextRoundForm({ ...nextRoundForm, mode: e.target.value })}
              >
                <option value="Online">Online</option>
                <option value="Walk-in">Walk-in</option>
                <option value="Phone">Phone</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Date</label>
              <input
                type="date"
                required
                className="cp-input"
                value={nextRoundForm.date}
                onChange={(e) => setNextRoundForm({ ...nextRoundForm, date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Time</label>
              <input
                required
                className="cp-input"
                placeholder="11:00 AM"
                value={nextRoundForm.time}
                onChange={(e) => setNextRoundForm({ ...nextRoundForm, time: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Meeting Link or Address
            </label>
            <input
              className="cp-input"
              placeholder="Optional link or office location"
              value={nextRoundForm.locationOrLink}
              onChange={(e) =>
                setNextRoundForm({ ...nextRoundForm, locationOrLink: e.target.value })
              }
            />
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">Notes</label>
            <textarea
              rows={2}
              className="cp-input resize-none"
              placeholder="Preparation notes..."
              value={nextRoundForm.notes}
              onChange={(e) => setNextRoundForm({ ...nextRoundForm, notes: e.target.value })}
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setNextRoundTarget(null)}
              className="cp-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cp-btn-primary">
              {saving ? 'Scheduling...' : 'Add Next Round'}
            </button>
          </div>
        </form>
      </Modal>
      {/* Interview Details Modal */}
      <Modal
        isOpen={Boolean(detailTarget)}
        onClose={() => setDetailTarget(null)}
        title={detailTarget?.companyName || ''}
        subtitle={
          detailTarget
            ? `${detailTarget.role} · ${detailTarget.roundName}`
            : ''
        }
      >
        {detailTarget && (
          <div className="space-y-5">
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`cp-badge ${
                  detailTarget.status === 'Completed'
                    ? detailTarget.result
                      ? getResultBadgeClass(detailTarget.result)
                      : 'cp-badge-success'
                    : getPrepBadgeClass(detailTarget.prepStatus)
                }`}
              >
                {detailTarget.status === 'Completed'
                  ? detailTarget.result || 'Attended'
                  : detailTarget.prepStatus}
              </span>
              <span className="cp-badge cp-badge-neutral">{detailTarget.mode}</span>
              <span className="cp-badge cp-badge-neutral tabular-nums">
                {formatReadableDate(detailTarget.date)} &middot; {detailTarget.time}
              </span>
            </div>

            {detailTarget.locationOrLink && (
              <div>
                <h4 className="text-sm font-semibold text-text-primary mb-1">
                  Meeting Link / Address
                </h4>
                {isUrl(detailTarget.locationOrLink) ? (
                  <a
                    href={detailTarget.locationOrLink}
                    target="_blank"
                    rel="noreferrer"
                    className="inline-flex items-center gap-1.5 text-sm text-accent hover:underline font-medium break-all"
                  >
                    <span>{detailTarget.locationOrLink}</span>
                    <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                  </a>
                ) : (
                  <p className="text-sm text-text-secondary">{detailTarget.locationOrLink}</p>
                )}
              </div>
            )}

            <div>
              <h4 className="text-sm font-semibold text-text-primary mb-1.5">Notes</h4>
              <div className="p-3.5 rounded-lg bg-subtle text-sm text-text-primary whitespace-pre-wrap">
                {detailTarget.notes || 'No notes added for this round.'}
              </div>
            </div>

            {detailChain.length > 1 && (
              <div>
                <h4 className="text-sm font-semibold text-text-primary mb-2">
                  Round History ({detailChain.length})
                </h4>
                <div className="space-y-2.5">
                  {detailChain.map((round) => {
                    const isCurrent = round._id === detailTarget._id;
                    const done = round.status === 'Completed';
                    return (
                      <div
                        key={round._id}
                        className="p-3 rounded-lg border text-sm space-y-1"
                        style={{
                          borderColor: isCurrent ? 'var(--accent-primary)' : 'var(--border-color)',
                          backgroundColor: isCurrent ? 'var(--accent-soft)' : 'var(--bg-primary)',
                        }}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-semibold text-text-primary">
                            {round.roundName}
                          </span>
                          <span
                            className={`cp-badge ${
                              done
                                ? round.result
                                  ? getResultBadgeClass(round.result)
                                  : 'cp-badge-success'
                                : 'cp-badge-accent'
                            }`}
                          >
                            {done ? round.result || 'Attended' : 'Scheduled'}
                          </span>
                        </div>
                        <p className="text-xs text-text-secondary tabular-nums">
                          {formatReadableDate(round.date)} &middot; {round.time} &middot;{' '}
                          {round.mode}
                        </p>
                        {round.notes && (
                          <p className="text-xs text-text-secondary pt-1">{round.notes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <div className="flex justify-end gap-2.5 pt-2 border-t border-border">
              <button
                type="button"
                onClick={() => {
                  const target = detailTarget;
                  setDetailTarget(null);
                  openEditModal(target);
                }}
                className="cp-btn-secondary"
              >
                Edit
              </button>
              <button
                type="button"
                onClick={() => setDetailTarget(null)}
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

export default InterviewsPage;

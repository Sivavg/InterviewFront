import { useEffect, useState, useCallback, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Check, ExternalLink } from 'lucide-react';
import api from '../services/api';
import { getLocalDateString, formatReadableDate } from '../utils/dateUtils';
import AnimatedCounter from '../components/AnimatedCounter';
import Modal from '../components/Modal';

const emptyInterview = {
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

const isUrl = (val) =>
  Boolean(val && (val.startsWith('http://') || val.startsWith('https://')));

const DashboardPage = () => {
  const today = getLocalDateString();

  const [interviews, setInterviews] = useState([]);
  const [attended, setAttended] = useState([]);
  const [routines, setRoutines] = useState([]);
  const [loading, setLoading] = useState(true);

  const [interviewModalOpen, setInterviewModalOpen] = useState(false);
  const [interviewForm, setInterviewForm] = useState(emptyInterview);
  const [saving, setSaving] = useState(false);

  const loadDashboard = useCallback(async () => {
    try {
      const [intRes, attRes, rouRes] = await Promise.all([
        api.get('/interviews'),
        api.get('/attended'),
        api.get('/routines'),
      ]);
      setInterviews(intRes.data);
      setAttended(attRes.data);
      setRoutines(rouRes.data);
    } catch (error) {
      console.error('Dashboard load failed:', error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const upcomingInterviews = useMemo(
    () =>
      interviews
        .filter((i) => i.status === 'Scheduled')
        .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time)),
    [interviews]
  );

  const followUpCompanies = useMemo(
    () =>
      attended.filter((a) =>
        ['Pending Result', 'On Hold', 'Next Round', 'Follow-up Needed'].includes(a.outcome)
      ),
    [attended]
  );

  const outcomeCounts = useMemo(() => {
    return {
      selected: attended.filter((a) => ['Selected', 'Passed'].includes(a.outcome)).length,
      nextRound: attended.filter((a) => a.outcome === 'Next Round').length,
      waiting: attended.filter((a) =>
        ['Pending Result', 'On Hold', 'Follow-up Needed'].includes(a.outcome)
      ).length,
      closed: attended.filter((a) => ['Rejected', 'No Show', 'Withdrawn'].includes(a.outcome))
        .length,
    };
  }, [attended]);

  const routineDoneToday = useMemo(
    () => routines.filter((r) => r.completedDates.includes(today)).length,
    [routines, today]
  );
  const routineTotal = routines.length;
  const routineProgress = routineTotal > 0 ? routineDoneToday / routineTotal : 0;
  const routinePct = Math.round(routineProgress * 100);

  const handleToggleRoutine = async (rowId) => {
    setRoutines((prev) =>
      prev.map((row) => {
        if (row._id !== rowId) return row;
        const exists = row.completedDates.includes(today);
        return {
          ...row,
          completedDates: exists
            ? row.completedDates.filter((d) => d !== today)
            : [...row.completedDates, today],
        };
      })
    );

    try {
      await api.post(`/routines/${rowId}/toggle`, { date: today });
    } catch {
      loadDashboard();
    }
  };

  const handleCreateInterview = async (e) => {
    e.preventDefault();
    setSaving(true);
    try {
      const { data } = await api.post('/interviews', interviewForm);
      setInterviews((prev) => [...prev, data]);
      setInterviewForm(emptyInterview);
      setInterviewModalOpen(false);
    } finally {
      setSaving(false);
    }
  };

  const getOutcomeBadgeClass = (outcome) => {
    if (outcome === 'Selected' || outcome === 'Passed') return 'cp-badge-success';
    if (outcome === 'Next Round') return 'cp-badge-accent';
    if (outcome === 'Rejected' || outcome === 'No Show') return 'cp-badge-danger';
    if (outcome === 'Withdrawn') return 'cp-badge-neutral';
    return 'cp-badge-warning';
  };

  const nextUpcoming = upcomingInterviews.slice(0, 5);
  const recentFollowUps = followUpCompanies.slice(0, 5);
  const totalVault = attended.length || 1;

  const pipelineRows = [
    { label: 'Selected / Passed', count: outcomeCounts.selected, color: 'var(--success)' },
    { label: 'Next Round', count: outcomeCounts.nextRound, color: 'var(--accent-primary)' },
    { label: 'Pending / On Hold', count: outcomeCounts.waiting, color: 'var(--warning)' },
    { label: 'Rejected / Closed', count: outcomeCounts.closed, color: 'var(--danger)' },
  ];

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2, ease: [0.22, 1, 0.36, 1] }}
      className="space-y-6"
    >
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl sm:text-[28px] font-bold text-text-primary leading-tight">
            Dashboard
          </h1>
          <p className="text-sm text-text-secondary mt-1">{formatReadableDate(today)}</p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <Link to="/daily-schedule" className="cp-btn-secondary">
            Daily Schedule
          </Link>
          <button
            type="button"
            onClick={() => setInterviewModalOpen(true)}
            className="cp-btn-primary"
          >
            <Plus className="w-4 h-4" />
            <span>New Interview</span>
          </button>
        </div>
      </div>

      {/* Unified Metrics Strip (Stripe / Vercel style — single hairline container) */}
      <section className="cp-card overflow-hidden">
        <div className="grid grid-cols-2 lg:grid-cols-4 divide-y sm:divide-y-0 lg:divide-x divide-border">
          <Link
            to="/interviews"
            className="p-5 sm:p-6 hover:bg-subtle/40 transition-colors border-r border-border lg:border-r-0"
          >
            <p className="text-[13px] font-medium text-text-secondary">Upcoming</p>
            <p className="mt-2 text-3xl font-bold text-text-primary font-display tabular-nums">
              <AnimatedCounter value={upcomingInterviews.length} />
            </p>
            <p className="mt-1 text-xs text-text-muted">Scheduled interviews</p>
          </Link>

          <Link
            to="/attended"
            className="p-5 sm:p-6 hover:bg-subtle/40 transition-colors lg:border-r-0"
          >
            <p className="text-[13px] font-medium text-text-secondary">Attended</p>
            <p className="mt-2 text-3xl font-bold text-text-primary font-display tabular-nums">
              <AnimatedCounter value={attended.length} />
            </p>
            <p className="mt-1 text-xs text-text-muted">
              {outcomeCounts.selected} selected / passed
            </p>
          </Link>

          <Link
            to="/daily-schedule"
            className="p-5 sm:p-6 hover:bg-subtle/40 transition-colors border-r border-border lg:border-r-0 border-t lg:border-t-0"
          >
            <p className="text-[13px] font-medium text-text-secondary">Today&apos;s Routine</p>
            <p className="mt-2 text-3xl font-bold text-text-primary font-display tabular-nums">
              <AnimatedCounter value={routineDoneToday} />
              <span className="text-lg font-medium text-text-muted">/{routineTotal}</span>
            </p>
            <p className="mt-1 text-xs text-text-muted tabular-nums">{routinePct}% completed</p>
          </Link>

          <Link
            to="/attended"
            className="p-5 sm:p-6 hover:bg-subtle/40 transition-colors border-t lg:border-t-0 border-border"
          >
            <p className="text-[13px] font-medium text-text-secondary">Follow-ups</p>
            <p className="mt-2 text-3xl font-bold text-text-primary font-display tabular-nums">
              <AnimatedCounter value={followUpCompanies.length} />
            </p>
            <p className="mt-1 text-xs text-text-muted">Pending / on hold</p>
          </Link>
        </div>
      </section>

      {/* Main Content Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Upcoming Interviews Table + Pipeline */}
        <div className="lg:col-span-7 space-y-6">
          <section className="cp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-text-primary">Upcoming Interviews</h2>
              <Link to="/interviews" className="text-xs font-medium text-accent hover:underline">
                View all
              </Link>
            </div>

            {loading ? (
              <div className="p-6 space-y-3">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-10 rounded bg-subtle animate-pulse" />
                ))}
              </div>
            ) : nextUpcoming.length === 0 ? (
              <div className="px-5 py-10 text-center">
                <p className="text-sm text-text-secondary">No upcoming interviews scheduled.</p>
                <button
                  type="button"
                  onClick={() => setInterviewModalOpen(true)}
                  className="mt-2 text-sm font-medium text-accent hover:underline"
                >
                  Schedule interview
                </button>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {nextUpcoming.map((item) => {
                  const isToday = item.date === today;
                  return (
                    <div
                      key={item._id}
                      className="px-5 py-3.5 hover:bg-subtle/35 transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-2.5"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="text-sm font-semibold text-text-primary">
                            {item.companyName}
                          </span>
                          <span className="text-xs text-text-muted">&middot;</span>
                          <span className="text-xs font-medium text-text-secondary">
                            {item.roundName}
                          </span>
                          {isToday && <span className="cp-badge cp-badge-accent">Today</span>}
                        </div>
                        <p className="text-xs text-text-secondary mt-0.5">{item.role}</p>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                        <div className="text-xs text-text-secondary tabular-nums sm:text-right">
                          <div className="font-medium text-text-primary">
                            {formatReadableDate(item.date)}
                          </div>
                          <div className="text-text-muted">
                            {item.time} &middot; {item.mode}
                          </div>
                        </div>
                        {isUrl(item.locationOrLink) && (
                          <a
                            href={item.locationOrLink}
                            target="_blank"
                            rel="noreferrer"
                            className="inline-flex items-center gap-1 text-xs font-medium text-accent hover:underline min-h-[36px]"
                          >
                            <span>Join</span>
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>

          {/* Application Pipeline */}
          <section className="cp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-text-primary">Outcome Breakdown</h2>
              <span className="text-xs text-text-muted tabular-nums">
                {attended.length} attended
              </span>
            </div>

            <div className="p-5 space-y-4">
              <div className="h-2.5 w-full rounded-full bg-subtle overflow-hidden flex gap-[2px]">
                {pipelineRows.map((row) => {
                  const pct = attended.length > 0 ? (row.count / totalVault) * 100 : 0;
                  if (pct <= 0) return null;
                  return (
                    <motion.div
                      key={row.label}
                      className="h-full origin-left"
                      style={{ width: `${pct}%`, backgroundColor: row.color }}
                      initial={{ scaleX: 0 }}
                      animate={{ scaleX: 1 }}
                      transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    />
                  );
                })}
              </div>

              <div className="divide-y divide-border border-t border-border">
                {pipelineRows.map((row) => {
                  const pct =
                    attended.length > 0 ? Math.round((row.count / totalVault) * 100) : 0;
                  return (
                    <div
                      key={row.label}
                      className="py-2.5 flex items-center justify-between text-sm"
                    >
                      <span className="inline-flex items-center gap-2.5 text-text-secondary">
                        <span
                          className="w-2 h-2 rounded-full shrink-0"
                          style={{ backgroundColor: row.color }}
                        />
                        <span>{row.label}</span>
                      </span>
                      <span className="font-medium text-text-primary tabular-nums">
                        {row.count}
                        <span className="text-xs text-text-muted ml-1.5">{pct}%</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        </div>

        {/* Right: Follow-ups + Today's Routine */}
        <div className="lg:col-span-5 space-y-6">
          <section className="cp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between">
              <h2 className="text-[15px] font-semibold text-text-primary">Follow-ups</h2>
              <Link to="/attended" className="text-xs font-medium text-accent hover:underline">
                Vault
              </Link>
            </div>

            {loading ? (
              <div className="p-5 space-y-2.5">
                {[1, 2].map((n) => (
                  <div key={n} className="h-9 rounded bg-subtle animate-pulse" />
                ))}
              </div>
            ) : recentFollowUps.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-text-secondary">
                No pending follow-ups.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {recentFollowUps.map((rec) => (
                  <div
                    key={rec._id}
                    className="px-5 py-3 flex items-center justify-between gap-3 hover:bg-subtle/35 transition-colors"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-text-primary truncate">
                        {rec.companyName}
                      </p>
                      <p className="text-xs text-text-muted truncate">{rec.role}</p>
                    </div>
                    <span className={`cp-badge shrink-0 ${getOutcomeBadgeClass(rec.outcome)}`}>
                      {rec.outcome}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section className="cp-card overflow-hidden">
            <div className="px-5 py-4 border-b border-border flex items-center justify-between gap-3">
              <div>
                <h2 className="text-[15px] font-semibold text-text-primary">Today&apos;s Routine</h2>
                <p className="text-xs text-text-muted tabular-nums mt-0.5">
                  {routineDoneToday} of {routineTotal} done
                </p>
              </div>
              <Link
                to="/daily-schedule"
                className="text-xs font-medium text-accent hover:underline shrink-0"
              >
                Open sheet
              </Link>
            </div>

            <div className="h-[3px] w-full bg-subtle overflow-hidden">
              <motion.div
                className="h-full origin-left"
                style={{ backgroundColor: 'var(--accent-primary)' }}
                initial={false}
                animate={{ scaleX: routineProgress }}
                transition={{ duration: 0.25, ease: [0.22, 1, 0.36, 1] }}
              />
            </div>

            {loading ? (
              <div className="p-5 space-y-2.5">
                {[1, 2, 3].map((n) => (
                  <div key={n} className="h-9 rounded bg-subtle animate-pulse" />
                ))}
              </div>
            ) : routines.length === 0 ? (
              <p className="px-5 py-8 text-center text-sm text-text-secondary">
                No routine rows configured.
              </p>
            ) : (
              <div className="max-h-[340px] overflow-y-auto divide-y divide-border">
                {routines.map((row) => {
                  const done = row.completedDates.includes(today);
                  return (
                    <button
                      key={row._id}
                      type="button"
                      onClick={() => handleToggleRoutine(row._id)}
                      className="w-full text-left px-5 py-3 hover:bg-subtle/35 transition-colors flex items-center gap-3 min-h-[48px]"
                    >
                      <span
                        className="w-[18px] h-[18px] rounded-[5px] border flex items-center justify-center shrink-0 transition-colors"
                        style={{
                          backgroundColor: done ? 'var(--accent-primary)' : 'transparent',
                          borderColor: done ? 'var(--accent-primary)' : 'var(--border-strong)',
                        }}
                      >
                        {done && (
                          <Check
                            className="w-3 h-3 stroke-[3]"
                            style={{ color: 'var(--accent-ink, #FFFFFF)' }}
                          />
                        )}
                      </span>
                      <div className="min-w-0 flex-1 flex items-center justify-between gap-3">
                        <span
                          className={`text-sm truncate ${
                            done ? 'line-through text-text-muted' : 'text-text-primary'
                          }`}
                        >
                          {row.title}
                        </span>
                        <span className="text-xs text-text-muted tabular-nums shrink-0 hidden sm:inline">
                          {row.timeSlot}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </section>
        </div>
      </div>

      {/* Add Interview Modal */}
      <Modal
        isOpen={interviewModalOpen}
        onClose={() => setInterviewModalOpen(false)}
        title="New Interview"
      >
        <form onSubmit={handleCreateInterview} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Company</label>
              <input
                required
                className="cp-input"
                placeholder="e.g. Zoho"
                value={interviewForm.companyName}
                onChange={(e) =>
                  setInterviewForm({ ...interviewForm, companyName: e.target.value })
                }
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Role</label>
              <input
                required
                className="cp-input"
                placeholder="e.g. MERN Developer"
                value={interviewForm.role}
                onChange={(e) => setInterviewForm({ ...interviewForm, role: e.target.value })}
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
                value={interviewForm.date}
                onChange={(e) => setInterviewForm({ ...interviewForm, date: e.target.value })}
              />
            </div>
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Time</label>
              <input
                required
                className="cp-input"
                placeholder="10:30 AM"
                value={interviewForm.time}
                onChange={(e) => setInterviewForm({ ...interviewForm, time: e.target.value })}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
            <div>
              <label className="block text-sm font-medium text-text-primary mb-1.5">Mode</label>
              <select
                className="cp-input"
                value={interviewForm.mode}
                onChange={(e) => setInterviewForm({ ...interviewForm, mode: e.target.value })}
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
                placeholder="Technical / HR"
                value={interviewForm.roundName}
                onChange={(e) => setInterviewForm({ ...interviewForm, roundName: e.target.value })}
              />
            </div>
          </div>

          <div>
            <label className="block text-sm font-medium text-text-primary mb-1.5">
              Meeting Link or Address
            </label>
            <input
              className="cp-input"
              placeholder="Google Meet link or office address"
              value={interviewForm.locationOrLink}
              onChange={(e) =>
                setInterviewForm({ ...interviewForm, locationOrLink: e.target.value })
              }
            />
          </div>

          <div className="flex justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={() => setInterviewModalOpen(false)}
              className="cp-btn-secondary"
            >
              Cancel
            </button>
            <button type="submit" disabled={saving} className="cp-btn-primary">
              {saving ? 'Saving...' : 'Save'}
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
};

export default DashboardPage;

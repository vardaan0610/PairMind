import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  BarChart2, TrendingUp, CheckCircle2, Clock, AlertCircle,
  Users, FileText, MessageSquare, Calendar, ArrowLeft,
  RefreshCw, CheckSquare, Layers, ShieldCheck, Code2, BookOpen
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { api, getStoredUser } from '../services/api';

export default function TeamAnalyticsPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const currentUser = getStoredUser();

  const [dateRange, setDateRange] = useState('30d'); // '7d' | '30d' | '90d' | 'all'
  const [project, setProject] = useState(null);
  const [room, setRoom] = useState(null);
  const [analytics, setAnalytics] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const loadAnalytics = async () => {
    setLoading(true);
    setError('');
    try {
      const projDetails = await api.getProject(projectId);
      setProject(projDetails.project);
      setRoom(projDetails.room);

      const data = await api.getProjectAnalytics(projectId, dateRange);
      setAnalytics(data);
    } catch (err) {
      setError(err.message || 'Failed to load project analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAnalytics();
  }, [projectId, dateRange]);

  const overview = analytics?.overview || {};
  const distributions = analytics?.distributions || {};
  const trends = analytics?.trends || [];
  const timeline = analytics?.timeline || {};
  const contributors = analytics?.contributors || [];

  // SVG Helper: Calculate points for Area / Line Chart
  const renderTrendChart = () => {
    if (!trends || trends.length === 0) {
      return (
        <div className="py-12 text-center text-xs text-gray-400">
          No historical trend data available for this range.
        </div>
      );
    }

    const maxVal = Math.max(...trends.map(t => Math.max(t.completed || 0, t.activities || 0, t.created || 0)), 4);
    const width = 600;
    const height = 180;
    const padding = 30;
    const chartW = width - padding * 2;
    const chartH = height - padding * 2;

    const getX = (idx) => padding + (idx / Math.max(trends.length - 1, 1)) * chartW;
    const getY = (val) => height - padding - (val / maxVal) * chartH;

    // Line for completed tasks
    const completedPoints = trends.map((t, i) => `${getX(i)},${getY(t.completed || 0)}`).join(' ');
    // Line for activity
    const activityPoints = trends.map((t, i) => `${getX(i)},${getY(t.activities || 0)}`).join(' ');

    return (
      <div className="w-full overflow-x-auto">
        <svg viewBox={`0 0 ${width} ${height}`} className="w-full h-48 text-xs font-mono">
          {/* Horizontal grid lines */}
          {[0, 0.25, 0.5, 0.75, 1].map((pct, idx) => {
            const y = height - padding - pct * chartH;
            const val = Math.round(pct * maxVal);
            return (
              <g key={idx}>
                <line x1={padding} y1={y} x2={width - padding} y2={y} stroke="#f1f5f9" strokeWidth="1" />
                <text x={padding - 6} y={y + 3} textAnchor="end" fill="#94a3b8" fontSize="9">
                  {val}
                </text>
              </g>
            );
          })}

          {/* Activity Line (Blue) */}
          <polyline
            fill="none"
            stroke="#6366f1"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={activityPoints}
          />

          {/* Completed Line (Emerald) */}
          <polyline
            fill="none"
            stroke="#10b981"
            strokeWidth="2.5"
            strokeLinecap="round"
            strokeLinejoin="round"
            points={completedPoints}
          />

          {/* Data Points */}
          {trends.map((t, i) => (
            <g key={i}>
              <circle cx={getX(i)} cy={getY(t.completed || 0)} r="3" fill="#10b981" />
              <circle cx={getX(i)} cy={getY(t.activities || 0)} r="3" fill="#6366f1" />
            </g>
          ))}

          {/* X Axis Labels */}
          {trends.filter((_, idx) => idx % Math.ceil(trends.length / 6) === 0).map((t, i) => {
            const originalIdx = trends.indexOf(t);
            return (
              <text
                key={i}
                x={getX(originalIdx)}
                y={height - 8}
                textAnchor="middle"
                fill="#94a3b8"
                fontSize="9"
              >
                {t.date.slice(5)}
              </text>
            );
          })}
        </svg>

        <div className="flex items-center justify-center space-x-6 mt-2 text-xs">
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            <span className="text-gray-600 font-medium">Tasks Completed</span>
          </div>
          <div className="flex items-center space-x-1.5">
            <span className="w-2.5 h-2.5 rounded-full bg-indigo-500"></span>
            <span className="text-gray-600 font-medium">Collaboration Events</span>
          </div>
        </div>
      </div>
    );
  };

  // SVG Donut Chart for Status Distribution
  const renderStatusDonut = () => {
    const statusData = distributions.status || [];
    const total = statusData.reduce((acc, s) => acc + s.count, 0);

    if (total === 0) {
      return <div className="py-8 text-center text-xs text-gray-400">No tasks created yet</div>;
    }

    let accumulatedAngle = 0;
    const radius = 35;
    const strokeWidth = 14;
    const circumference = 2 * Math.PI * radius;

    return (
      <div className="flex flex-col sm:flex-row items-center justify-around gap-4 py-2">
        <div className="relative w-32 h-32 flex items-center justify-center">
          <svg className="w-full h-full -rotate-90" viewBox="0 0 100 100">
            {statusData.map((item, idx) => {
              if (item.count === 0) return null;
              const fraction = item.count / total;
              const strokeDasharray = `${fraction * circumference} ${circumference}`;
              const strokeDashoffset = -accumulatedAngle * circumference;
              accumulatedAngle += fraction;

              return (
                <circle
                  key={idx}
                  cx="50"
                  cy="50"
                  r={radius}
                  fill="transparent"
                  stroke={item.color}
                  strokeWidth={strokeWidth}
                  strokeDasharray={strokeDasharray}
                  strokeDashoffset={strokeDashoffset}
                  className="transition-all duration-300"
                />
              );
            })}
          </svg>
          <div className="absolute text-center">
            <span className="text-base font-bold text-gray-900">{total}</span>
            <span className="block text-[10px] text-gray-400 uppercase">Tasks</span>
          </div>
        </div>

        <div className="space-y-2 text-xs">
          {statusData.map((s, idx) => (
            <div key={idx} className="flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full" style={{ backgroundColor: s.color }}></span>
              <span className="text-gray-700 font-medium">{s.name}:</span>
              <span className="font-bold text-gray-900">{s.count}</span>
              <span className="text-[11px] text-gray-400">
                ({Math.round((s.count / total) * 100)}%)
              </span>
            </div>
          ))}
        </div>
      </div>
    );
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      {/* Subheader */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <Link
              to="/dashboard"
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-gray-900 tracking-tight">
                  {project?.name || 'Project'} — Team Analytics
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono font-semibold bg-emerald-50 text-emerald-700 border border-emerald-200">
                  Real Aggregations
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Data-driven overview of task progress, collaboration metrics, and team contributions.
              </p>
            </div>
          </div>

          {/* Quick Actions & Date Filters */}
          <div className="flex flex-wrap items-center gap-2">
            {/* Date Range Selector */}
            <div className="bg-gray-100 p-1 rounded-lg flex items-center space-x-1 border border-gray-200">
              {[
                { id: '7d', label: '7 Days' },
                { id: '30d', label: '30 Days' },
                { id: '90d', label: '90 Days' },
                { id: 'all', label: 'All Time' }
              ].map((pill) => (
                <button
                  key={pill.id}
                  onClick={() => setDateRange(pill.id)}
                  className={`px-2.5 py-1 text-xs font-semibold rounded-md transition ${
                    dateRange === pill.id
                      ? 'bg-white text-indigo-600 shadow-2xs'
                      : 'text-gray-600 hover:text-gray-900'
                  }`}
                >
                  {pill.label}
                </button>
              ))}
            </div>

            <button
              onClick={loadAnalytics}
              className="p-1.5 rounded-lg border border-gray-200 bg-white text-gray-500 hover:text-indigo-600 transition"
              title="Refresh metrics"
            >
              <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
            </button>

            <button
              onClick={() => navigate(`/projects/${projectId}/management`)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-2xs"
            >
              <CheckSquare className="w-3.5 h-3.5 text-blue-600" />
              <span>Kanban Tasks</span>
            </button>

            <button
              onClick={() => navigate(`/projects/${projectId}/docs`)}
              className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-2xs"
            >
              <BookOpen className="w-3.5 h-3.5 text-purple-600" />
              <span>Documentation</span>
            </button>
          </div>
        </div>
      </div>

      {/* Main Analytics Content */}
      <main className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {error && (
          <div className="mb-6 p-4 rounded-xl bg-red-50 border border-red-200 text-xs text-red-700 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {loading && !analytics ? (
          <div className="py-24 text-center text-sm text-gray-500">Calculating project analytics...</div>
        ) : (
          <div className="space-y-6">
            {/* 1. Metric Overview Cards */}
            <div className="grid grid-cols-2 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Total Tasks & Completion % */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 uppercase">Tasks Progress</span>
                  <div className="w-7 h-7 rounded-lg bg-indigo-50 text-indigo-600 flex items-center justify-center">
                    <CheckCircle2 className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-baseline space-x-2">
                    <span className="text-2xl font-bold text-gray-900">{overview.completed_tasks || 0}</span>
                    <span className="text-xs text-gray-400">/ {overview.total_tasks || 0} finished</span>
                  </div>
                  <div className="w-full bg-gray-100 h-2 rounded-full mt-2 overflow-hidden">
                    <div
                      className="bg-indigo-600 h-full rounded-full transition-all duration-300"
                      style={{ width: `${overview.completion_rate || 0}%` }}
                    ></div>
                  </div>
                  <span className="text-[11px] text-indigo-600 font-semibold mt-1 block">
                    {overview.completion_rate || 0}% completion rate
                  </span>
                </div>
              </div>

              {/* Overdue Tasks */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 uppercase">Overdue Tasks</span>
                  <div className="w-7 h-7 rounded-lg bg-red-50 text-red-600 flex items-center justify-center">
                    <Clock className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-bold text-gray-900">{overview.overdue_tasks || 0}</span>
                  <p className="text-[11px] text-gray-500 mt-1">
                    {overview.overdue_tasks > 0
                      ? 'Tasks past target due date requiring attention'
                      : 'All task schedules are currently on track'}
                  </p>
                </div>
              </div>

              {/* Milestones Health */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 uppercase">Milestones</span>
                  <div className="w-7 h-7 rounded-lg bg-purple-50 text-purple-600 flex items-center justify-center">
                    <Calendar className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <div className="flex items-baseline space-x-2">
                    <span className="text-2xl font-bold text-gray-900">{overview.milestones_completed || 0}</span>
                    <span className="text-xs text-gray-400">/ {overview.milestones_total || 0} achieved</span>
                  </div>
                  <span className="text-[11px] text-purple-700 font-medium mt-1 block">
                    Avg Milestone Progress: {overview.milestone_progress_avg || 0}%
                  </span>
                </div>
              </div>

              {/* Collaboration Activity */}
              <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-gray-500 uppercase">Team Collaboration</span>
                  <div className="w-7 h-7 rounded-lg bg-emerald-50 text-emerald-600 flex items-center justify-center">
                    <Users className="w-4 h-4" />
                  </div>
                </div>
                <div className="mt-3">
                  <span className="text-2xl font-bold text-gray-900">{overview.active_participants_count || 1}</span>
                  <span className="text-xs text-gray-400 ml-1.5">active contributors</span>
                  <p className="text-[11px] text-gray-500 mt-1">
                    {overview.chat_messages_count || 0} chat messages &bull; {overview.activity_events_count || 0} project actions
                  </p>
                </div>
              </div>
            </div>

            {/* 2. Charts Row: Status Donut & Trends Area */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Task Status Donut */}
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs flex flex-col justify-between">
                <div>
                  <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
                    <Layers className="w-4 h-4 text-indigo-600" />
                    <span>Task Status Breakdown</span>
                  </h3>
                  <p className="text-xs text-gray-500 mt-0.5">Distribution across Kanban columns</p>
                </div>
                {renderStatusDonut()}
              </div>

              {/* Trends Over Time */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
                <div className="flex items-center justify-between mb-2">
                  <div>
                    <h3 className="text-sm font-bold text-gray-900 flex items-center space-x-2">
                      <TrendingUp className="w-4 h-4 text-emerald-600" />
                      <span>Completion & Activity Trends</span>
                    </h3>
                    <p className="text-xs text-gray-500 mt-0.5">
                      Completed tasks and collaboration volume over selected date range
                    </p>
                  </div>
                  <span className="text-[11px] font-mono text-gray-400">
                    Range: {dateRange.toUpperCase()}
                  </span>
                </div>
                {renderTrendChart()}
              </div>
            </div>

            {/* 3. Priority Breakdown & Timeline Row */}
            <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
              {/* Priority Breakdown Bar */}
              <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-gray-900 mb-1">Tasks by Priority</h3>
                <p className="text-xs text-gray-500 mb-4">Urgency levels across open and closed tasks</p>

                <div className="space-y-3">
                  {(distributions.priority || []).map((p, idx) => {
                    const totalTasks = overview.total_tasks || 1;
                    const pct = Math.round((p.count / totalTasks) * 100);

                    return (
                      <div key={idx}>
                        <div className="flex items-center justify-between text-xs mb-1">
                          <span className="font-semibold text-gray-700">{p.name} Priority</span>
                          <span className="font-mono text-gray-900 font-bold">{p.count} tasks ({pct}%)</span>
                        </div>
                        <div className="w-full bg-gray-100 h-2 rounded-full overflow-hidden">
                          <div
                            className="h-full rounded-full transition-all duration-300"
                            style={{ width: `${pct}%`, backgroundColor: p.color }}
                          ></div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Timeline & Upcoming Deadlines */}
              <div className="lg:col-span-2 bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
                <h3 className="text-sm font-bold text-gray-900 mb-1 flex items-center space-x-2">
                  <Clock className="w-4 h-4 text-amber-500" />
                  <span>Upcoming Project Targets</span>
                </h3>
                <p className="text-xs text-gray-500 mb-4">Upcoming milestones and near-term task deadlines</p>

                {(!timeline.upcoming_tasks || timeline.upcoming_tasks.length === 0) && (!timeline.milestones || timeline.milestones.length === 0) ? (
                  <div className="py-8 text-center text-xs text-gray-400">
                    No deadlines or upcoming milestones scheduled.
                  </div>
                ) : (
                  <div className="space-y-3">
                    {(timeline.milestones || []).map((m) => (
                      <div
                        key={`m-${m.id}`}
                        className="p-3 bg-purple-50/50 border border-purple-100 rounded-lg flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-2.5">
                          <Calendar className="w-4 h-4 text-purple-600 flex-shrink-0" />
                          <div>
                            <span className="text-xs font-bold text-gray-900">{m.name}</span>
                            <span className="text-[10px] text-purple-700 ml-2 font-semibold">
                              Milestone &bull; {m.status}
                            </span>
                          </div>
                        </div>
                        <div className="text-right">
                          <span className="text-xs font-bold text-purple-700">{m.progress}%</span>
                          <span className="text-[10px] text-gray-400 block">
                            {m.end_date ? `Due: ${new Date(m.end_date).toLocaleDateString()}` : 'No deadline'}
                          </span>
                        </div>
                      </div>
                    ))}

                    {(timeline.upcoming_tasks || []).slice(0, 5).map((t) => (
                      <div
                        key={`t-${t.id}`}
                        className="p-2.5 bg-gray-50 border border-gray-200 rounded-lg flex items-center justify-between"
                      >
                        <div className="flex items-center space-x-2">
                          <CheckSquare className="w-3.5 h-3.5 text-indigo-500 flex-shrink-0" />
                          <span className="text-xs font-semibold text-gray-800 truncate max-w-xs">{t.title}</span>
                          <span className="text-[10px] px-1.5 py-0.2 rounded bg-white text-gray-600 border border-gray-200">
                            {t.priority}
                          </span>
                        </div>
                        <div className="text-right text-[11px]">
                          <span className="text-gray-500 font-mono">
                            {new Date(t.due_date).toLocaleDateString()}
                          </span>
                          <span className="text-gray-400 block text-[10px]">{t.assignee_name}</span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* 4. Descriptive Team Contributor Summaries */}
            <div className="bg-white rounded-xl border border-gray-200 p-5 shadow-2xs">
              <h3 className="text-sm font-bold text-gray-900 mb-1 flex items-center space-x-2">
                <Users className="w-4 h-4 text-indigo-600" />
                <span>Team Contributor Summaries</span>
              </h3>
              <p className="text-xs text-gray-500 mb-4">
                Descriptive and collaborative contribution breakdown across all project members
              </p>

              {contributors.length === 0 ? (
                <div className="py-8 text-center text-xs text-gray-400">No member data recorded yet.</div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                  {contributors.map((c) => (
                    <div
                      key={c.user_id}
                      className="p-4 rounded-xl border border-gray-200 bg-gray-50/50 hover:bg-gray-50 transition flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-center justify-between mb-2">
                          <div className="flex items-center space-x-2">
                            <div className="w-7 h-7 rounded-full bg-indigo-600 text-white font-bold text-xs flex items-center justify-center">
                              {(c.name || 'U')[0].toUpperCase()}
                            </div>
                            <div>
                              <h4 className="text-xs font-bold text-gray-900">{c.name}</h4>
                              <span className="text-[10px] text-gray-400">{c.role}</span>
                            </div>
                          </div>
                          <span className="text-[10px] font-bold px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 border border-indigo-200">
                            {c.tasks_completed} Done
                          </span>
                        </div>

                        <p className="text-xs text-gray-600 mt-2">
                          {c.summary}
                        </p>
                      </div>

                      <div className="mt-4 pt-2.5 border-t border-gray-200/60 flex items-center justify-between text-[11px] text-gray-500">
                        <span>{c.tasks_assigned} tasks assigned</span>
                        <span>{c.chat_messages} chat interactions</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
}

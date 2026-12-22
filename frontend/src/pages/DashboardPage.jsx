import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import {
  FolderCode, Plus, Users, ArrowRight, Clock,
  FileCode, Terminal, AlertCircle, CheckCircle, Shield, X,
  CheckSquare, BarChart2, BookOpen
} from 'lucide-react';
import GitHubIcon from '../components/GitHubIcon';
import Navbar from '../components/Navbar';
import { api, getStoredUser } from '../services/api';

export default function DashboardPage() {
  const navigate = useNavigate();
  const user = getStoredUser();

  const [ownedProjects, setOwnedProjects] = useState([]);
  const [joinedProjects, setJoinedProjects] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // GitHub connection status
  const [ghStatus, setGhStatus] = useState({ connected: false, username: '' });

  // Modal States
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showJoinModal, setShowJoinModal] = useState(false);

  // Form States
  const [newProject, setNewProject] = useState({
    name: '',
    description: '',
    language: 'python',
    maxParticipants: 10
  });
  const [roomCodeToJoin, setRoomCodeToJoin] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [modalError, setModalError] = useState('');

  const loadData = async () => {
    setLoading(true);
    setError('');
    try {
      const [projRes, ghRes] = await Promise.all([
        api.getProjects(),
        api.getGitHubStatus().catch(() => ({ connected: false }))
      ]);
      setOwnedProjects(projRes.owned_projects || []);
      setJoinedProjects(projRes.joined_projects || []);
      setGhStatus(ghRes);
    } catch (err) {
      setError(err.message || 'Failed to load dashboard data.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleCreateProject = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!newProject.name.trim()) {
      setModalError('Project name is required.');
      return;
    }

    setActionLoading(true);
    try {
      const res = await api.createProject(
        newProject.name.trim(),
        newProject.description.trim(),
        newProject.language,
        newProject.maxParticipants
      );
      setShowCreateModal(false);
      setNewProject({ name: '', description: '', language: 'python', maxParticipants: 10 });
      if (res.room && res.room.room_code) {
        navigate(`/workspace/${res.room.room_code}`);
      } else {
        loadData();
      }
    } catch (err) {
      setModalError(err.message || 'Failed to create project.');
    } finally {
      setActionLoading(false);
    }
  };

  const handleJoinRoom = async (e) => {
    e.preventDefault();
    setModalError('');
    if (!roomCodeToJoin.trim()) {
      setModalError('Room code is required.');
      return;
    }

    setActionLoading(true);
    try {
      const cleanCode = roomCodeToJoin.trim().toUpperCase();
      const res = await api.joinRoom(cleanCode);
      setShowJoinModal(false);
      setRoomCodeToJoin('');
      navigate(`/workspace/${cleanCode}`);
    } catch (err) {
      setModalError(err.message || 'Could not join room. Check the code.');
    } finally {
      setActionLoading(false);
    }
  };

  const getLangBadge = (lang) => {
    const l = (lang || '').toLowerCase();
    switch (l) {
      case 'python':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 border border-blue-200 dark:border-blue-800">Python</span>;
      case 'javascript':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-amber-50 text-amber-700 dark:bg-amber-950 dark:text-amber-300 border border-amber-200 dark:border-amber-800">JavaScript</span>;
      case 'typescript':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-sky-50 text-sky-700 dark:bg-sky-950 dark:text-sky-300 border border-sky-200 dark:border-sky-800">TypeScript</span>;
      case 'cpp':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-emerald-50 text-emerald-700 dark:bg-emerald-950 dark:text-emerald-300 border border-emerald-200 dark:border-emerald-800">C++</span>;
      case 'c':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-teal-50 text-teal-700 dark:bg-teal-950 dark:text-teal-300 border border-teal-200 dark:border-teal-800">C</span>;
      case 'java':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-red-50 text-red-700 dark:bg-red-950 dark:text-red-300 border border-red-200 dark:border-red-800">Java</span>;
      case 'html':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-orange-50 text-orange-700 dark:bg-orange-950 dark:text-orange-300 border border-orange-200 dark:border-orange-800">HTML5</span>;
      case 'css':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">CSS3</span>;
      case 'sql':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300 border border-slate-300 dark:border-slate-700">SQL</span>;
      case 'rust':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-stone-100 text-stone-700 dark:bg-stone-800 dark:text-stone-300 border border-stone-300 dark:border-stone-700">Rust</span>;
      case 'go':
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-cyan-50 text-cyan-700 dark:bg-cyan-950 dark:text-cyan-300 border border-cyan-200 dark:border-cyan-800">Go</span>;
      default:
        return <span className="px-2 py-0.5 rounded text-[11px] font-mono font-semibold bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300 border border-gray-300 dark:border-gray-700">{lang}</span>;
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col transition-colors duration-150">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 w-full flex-1">
        {/* Welcome Header */}
        <div className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-6 mb-8 shadow-xs flex flex-col md:flex-row md:items-center md:justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
              Welcome back, {user ? user.name : 'Developer'}!
            </h1>
            <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
              PairMind Real-Time Collaborative Workspace
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => { setModalError(''); setShowJoinModal(true); }}
              className="px-4 py-2 text-sm font-medium text-gray-700 dark:text-gray-200 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 rounded-lg hover:bg-gray-50 dark:hover:bg-gray-750 shadow-xs transition flex items-center space-x-2"
            >
              <Users className="w-4 h-4 text-blue-600 dark:text-blue-400" />
              <span>Join Collaboration Room</span>
            </button>

            <button
              onClick={() => { setModalError(''); setShowCreateModal(true); }}
              className="px-4 py-2 text-sm font-medium text-white bg-blue-600 rounded-lg hover:bg-blue-700 shadow-xs transition flex items-center space-x-2"
            >
              <Plus className="w-4 h-4" />
              <span>Create New Project</span>
            </button>
          </div>
        </div>

        {/* Status Banners & GitHub Status */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
          <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-2xs flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-blue-50 dark:bg-blue-950/60 border border-blue-100 dark:border-blue-900 text-blue-600 dark:text-blue-400 flex items-center justify-center">
                <FolderCode className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">My Projects</div>
                <div className="text-lg font-bold text-gray-900 dark:text-white">{ownedProjects.length}</div>
              </div>
            </div>
            <span className="text-xs text-blue-600 dark:text-blue-400 font-medium">Owned</span>
          </div>

          <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-2xs flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-100 dark:border-emerald-900 text-emerald-600 dark:text-emerald-400 flex items-center justify-center">
                <Users className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">Collaborating</div>
                <div className="text-lg font-bold text-gray-900 dark:text-white">{joinedProjects.length}</div>
              </div>
            </div>
            <span className="text-xs text-emerald-600 dark:text-emerald-400 font-medium">Rooms Joined</span>
          </div>

          <div className="bg-white dark:bg-gray-900 p-4 rounded-xl border border-gray-200 dark:border-gray-800 shadow-2xs flex items-center justify-between">
            <div className="flex items-center space-x-3">
              <div className="w-9 h-9 rounded-lg bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300 flex items-center justify-center">
                <GitHubIcon className="w-5 h-5" />
              </div>
              <div>
                <div className="text-xs text-gray-500 dark:text-gray-400 font-medium">GitHub Account</div>
                <div className="text-sm font-semibold text-gray-900 dark:text-white">
                  {ghStatus.connected ? `@${ghStatus.username}` : 'Not Connected'}
                </div>
              </div>
            </div>
            <button
              onClick={() => navigate('/settings')}
              className="text-xs text-blue-600 dark:text-blue-400 font-medium hover:underline"
            >
              {ghStatus.connected ? 'Settings' : 'Connect'}
            </button>
          </div>
        </div>

        {error && (
          <div className="mb-6 p-4 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 text-sm flex items-center space-x-2">
            <AlertCircle className="w-5 h-5 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Owned Projects Section */}
        <section className="mb-10">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white flex items-center space-x-2">
              <span>My Projects</span>
              <span className="text-xs font-normal text-gray-500 dark:text-gray-400">({ownedProjects.length})</span>
            </h2>
          </div>

          {loading ? (
            <div className="py-12 text-center text-gray-500 dark:text-gray-400 text-sm">Loading your workspaces...</div>
          ) : ownedProjects.length === 0 ? (
            <div className="bg-white dark:bg-gray-900 border-2 border-dashed border-gray-200 dark:border-gray-800 rounded-xl p-8 text-center">
              <FolderCode className="w-10 h-10 text-gray-400 mx-auto mb-2" />
              <h3 className="text-sm font-semibold text-gray-900 dark:text-white">No projects created yet</h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 max-w-sm mx-auto">
                Create your first collaborative project in Python, JavaScript, C++, or Java to invite team members.
              </p>
              <button
                onClick={() => { setModalError(''); setShowCreateModal(true); }}
                className="mt-4 inline-flex items-center space-x-1.5 px-3 py-1.5 text-xs font-medium text-white bg-blue-600 rounded-md hover:bg-blue-700 transition"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Project</span>
              </button>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {ownedProjects.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-2xs hover:shadow-sm hover:border-blue-300 dark:hover:border-blue-700 transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <h3 className="text-base font-bold text-gray-900 dark:text-white truncate pr-2">{p.name}</h3>
                      {getLangBadge(p.language)}
                    </div>
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                      {p.description || 'No description provided.'}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 dark:border-gray-800 flex flex-col space-y-2">
                    <div className="flex items-center justify-between text-xs">
                      <div className="flex items-center space-x-2">
                        <Link
                          to={`/projects/${p.id}/management`}
                          className="inline-flex items-center space-x-1 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:text-blue-600 bg-gray-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 px-2 py-1 rounded transition"
                          title="Kanban tasks & milestones"
                        >
                          <CheckSquare className="w-3 h-3 text-blue-500" />
                          <span>Tasks</span>
                        </Link>
                        <Link
                          to={`/projects/${p.id}/analytics`}
                          className="inline-flex items-center space-x-1 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:text-emerald-600 bg-gray-50 dark:bg-gray-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 px-2 py-1 rounded transition"
                          title="Team analytics"
                        >
                          <BarChart2 className="w-3 h-3 text-emerald-500" />
                          <span>Analytics</span>
                        </Link>
                        <Link
                          to={`/projects/${p.id}/docs`}
                          className="inline-flex items-center space-x-1 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:text-sky-600 bg-gray-50 dark:bg-gray-800 hover:bg-sky-50 dark:hover:bg-sky-950/40 px-2 py-1 rounded transition"
                          title="Documentation generator"
                        >
                          <BookOpen className="w-3 h-3 text-sky-500" />
                          <span>Docs</span>
                        </Link>
                      </div>

                      <button
                        onClick={async () => {
                          try {
                            const details = await api.getProject(p.id);
                            if (details.room) {
                              navigate(`/workspace/${details.room.room_code}`);
                            }
                          } catch (err) {
                            alert(err.message);
                          }
                        }}
                        className="inline-flex items-center space-x-1 text-xs font-semibold text-blue-600 dark:text-blue-400 hover:underline"
                      >
                        <span>Workspace</span>
                        <ArrowRight className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        {/* Joined Projects Section */}
        {joinedProjects.length > 0 && (
          <section className="mb-10">
            <h2 className="text-lg font-bold text-gray-900 dark:text-white mb-4 flex items-center space-x-2">
              <span>Collaborative Projects</span>
              <span className="text-xs font-normal text-gray-500 dark:text-gray-400">({joinedProjects.length})</span>
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
              {joinedProjects.map((p) => (
                <div
                  key={p.id}
                  className="bg-white dark:bg-gray-900 rounded-xl border border-gray-200 dark:border-gray-800 p-5 shadow-2xs hover:shadow-sm transition flex flex-col justify-between"
                >
                  <div>
                    <div className="flex items-start justify-between">
                      <h3 className="text-base font-bold text-gray-900 dark:text-white truncate pr-2">{p.name}</h3>
                      {getLangBadge(p.language)}
                    </div>
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400 line-clamp-2">
                      Owner: {p.owner_name} &bull; {p.description || 'Collaborator access'}
                    </p>
                  </div>

                  <div className="mt-5 pt-3 border-t border-gray-100 dark:border-gray-800 flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <Link
                        to={`/projects/${p.id}/management`}
                        className="inline-flex items-center space-x-1 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:text-blue-600 bg-gray-50 dark:bg-gray-800 hover:bg-blue-50 dark:hover:bg-blue-950/40 px-2 py-1 rounded transition"
                      >
                        <CheckSquare className="w-3 h-3 text-blue-500" />
                        <span>Tasks</span>
                      </Link>
                      <Link
                        to={`/projects/${p.id}/analytics`}
                        className="inline-flex items-center space-x-1 text-[11px] font-semibold text-gray-600 dark:text-gray-300 hover:text-emerald-600 bg-gray-50 dark:bg-gray-800 hover:bg-emerald-50 dark:hover:bg-emerald-950/40 px-2 py-1 rounded transition"
                      >
                        <BarChart2 className="w-3 h-3 text-emerald-500" />
                        <span>Analytics</span>
                      </Link>
                    </div>

                    <button
                      onClick={async () => {
                        try {
                          const details = await api.getProject(p.id);
                          if (details.room) {
                            navigate(`/workspace/${details.room.room_code}`);
                          }
                        } catch (err) {
                          alert(err.message);
                        }
                      }}
                      className="inline-flex items-center space-x-1 text-xs font-semibold text-emerald-600 dark:text-emerald-400 hover:underline"
                    >
                      <span>Enter Room</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}
      </main>

      {/* CREATE PROJECT MODAL */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-md w-full p-6 border border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Create New Project</h3>
              <button onClick={() => setShowCreateModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center space-x-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleCreateProject} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Project Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. Binary Search Tree Demo"
                  value={newProject.name}
                  onChange={(e) => setNewProject({ ...newProject, name: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Description (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="Collaborative workspace with team..."
                  value={newProject.description}
                  onChange={(e) => setNewProject({ ...newProject, description: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Primary Language
                </label>
                <select
                  value={newProject.language}
                  onChange={(e) => setNewProject({ ...newProject, language: e.target.value })}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white rounded-lg text-sm text-gray-900 focus:outline-none focus:ring-2 focus:ring-blue-500"
                >
                  <optgroup label="Web & Frontend">
                    <option value="html">HTML5 (.html)</option>
                    <option value="css">CSS3 (.css)</option>
                    <option value="javascript">JavaScript / Node.js (.js)</option>
                    <option value="typescript">TypeScript (.ts)</option>
                  </optgroup>
                  <optgroup label="Core & Systems">
                    <option value="python">Python 3 (.py)</option>
                    <option value="c">C (.c)</option>
                    <option value="cpp">C++ (.cpp)</option>
                    <option value="java">Java (.java)</option>
                    <option value="rust">Rust (.rs)</option>
                    <option value="go">Go (.go)</option>
                  </optgroup>
                  <optgroup label="Data & Documentation">
                    <option value="sql">SQL Database (.sql)</option>
                    <option value="json">JSON Configuration (.json)</option>
                    <option value="markdown">Markdown Documentation (.md)</option>
                  </optgroup>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between">
                  <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                    Room Participant Capacity
                  </label>
                  <span className="text-xs font-mono font-bold text-blue-600 dark:text-blue-400 bg-blue-50 dark:bg-blue-950/60 px-2 py-0.5 rounded border border-blue-200 dark:border-blue-800">
                    {newProject.maxParticipants} Participants Max
                  </span>
                </div>

                <input
                  type="range"
                  min="2"
                  max="50"
                  value={newProject.maxParticipants}
                  onChange={(e) => setNewProject({ ...newProject, maxParticipants: parseInt(e.target.value) || 2 })}
                  className="mt-2 w-full accent-blue-600 cursor-pointer"
                />

                <div className="mt-2 flex flex-wrap items-center gap-1.5">
                  {[2, 4, 6, 10, 20, 50].map((num) => (
                    <button
                      key={num}
                      type="button"
                      onClick={() => setNewProject({ ...newProject, maxParticipants: num })}
                      className={`px-2.5 py-1 text-xs rounded border transition ${
                        newProject.maxParticipants === num
                          ? 'bg-blue-600 text-white border-blue-600 font-semibold shadow-2xs'
                          : 'bg-gray-50 dark:bg-gray-800 hover:bg-gray-100 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-300 border-gray-200 dark:border-gray-700'
                      }`}
                    >
                      {num === 2 ? '2 (Pair)' : num === 4 ? '4 (Team)' : num === 10 ? '10 (Standard)' : `${num}`}
                    </button>
                  ))}
                </div>
                <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                  Controls how many simultaneous active developers can collaborate in this room.
                </p>
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="px-4 py-2 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
                >
                  {actionLoading ? 'Creating...' : 'Create & Open'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* JOIN ROOM MODAL */}
      {showJoinModal && (
        <div className="fixed inset-0 z-50 bg-black/50 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white dark:bg-gray-900 rounded-xl shadow-xl max-w-sm w-full p-6 border border-gray-200 dark:border-gray-800">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-lg font-bold text-gray-900 dark:text-white">Join Collaboration Room</h3>
              <button onClick={() => setShowJoinModal(false)} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-200">
                <X className="w-5 h-5" />
              </button>
            </div>

            {modalError && (
              <div className="mb-4 p-2.5 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-700 dark:text-red-300 flex items-center space-x-1.5">
                <AlertCircle className="w-4 h-4 flex-shrink-0" />
                <span>{modalError}</span>
              </div>
            )}

            <form onSubmit={handleJoinRoom} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 dark:text-gray-300 uppercase tracking-wider">
                  Room Code
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g. 8A3F2C10"
                  value={roomCodeToJoin}
                  onChange={(e) => setRoomCodeToJoin(e.target.value.toUpperCase())}
                  className="mt-1 block w-full px-3 py-2 border border-gray-300 dark:border-gray-700 dark:bg-gray-800 dark:text-white rounded-lg text-sm text-gray-900 font-mono tracking-wider focus:outline-none focus:ring-2 focus:ring-blue-500 uppercase"
                />
                <p className="mt-1 text-[11px] text-gray-500 dark:text-gray-400">
                  Ask your project owner for their 8-character room invitation code.
                </p>
              </div>

              <div className="pt-2 flex justify-end space-x-3">
                <button
                  type="button"
                  onClick={() => setShowJoinModal(false)}
                  className="px-4 py-2 text-xs font-medium text-gray-600 dark:text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-800 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs font-medium text-white bg-blue-600 hover:bg-blue-700 rounded-lg disabled:opacity-50"
                >
                  {actionLoading ? 'Joining...' : 'Join Room'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

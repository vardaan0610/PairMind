import React, { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  User, FolderGit2, Users, CheckSquare, FileText, Activity,
  Calendar, Shield, ArrowRight, ExternalLink, Edit3, Check,
  Clock, AlertCircle, Sparkles, RefreshCw, FolderCode, Award
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { api, getStoredUser, setStoredUser } from '../services/api';

const AVATAR_PRESETS = [
  { id: 'avatar-1', bg: 'from-blue-500 to-indigo-600', label: 'Indigo Explorer' },
  { id: 'avatar-2', bg: 'from-emerald-400 to-teal-600', label: 'Emerald Coder' },
  { id: 'avatar-3', bg: 'from-purple-500 to-pink-600', label: 'Violet Architect' },
  { id: 'avatar-4', bg: 'from-amber-400 to-orange-500', label: 'Amber Engineer' },
  { id: 'avatar-5', bg: 'from-rose-500 to-red-600', label: 'Crimson DevOps' },
  { id: 'avatar-6', bg: 'from-cyan-400 to-blue-600', label: 'Cyan Specialist' },
  { id: 'avatar-7', bg: 'from-lime-400 to-emerald-600', label: 'Lime Hacker' },
  { id: 'avatar-8', bg: 'from-fuchsia-500 to-indigo-600', label: 'Fuchsia Lead' }
];

export default function ProfilePage() {
  const [worksData, setWorksData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [activeTab, setActiveTab] = useState('owned_projects'); // 'owned_projects', 'collaborations', 'tasks', 'docs', 'activity'

  // Edit Profile Modal
  const [isEditingProfile, setIsEditingProfile] = useState(false);
  const [nameInput, setNameInput] = useState('');
  const [selectedAvatar, setSelectedAvatar] = useState('avatar-1');
  const [savingProfile, setSavingProfile] = useState(false);

  const loadUserWorks = async () => {
    setLoading(true);
    setError('');
    try {
      const data = await api.getUserWorks();
      setWorksData(data);
      setNameInput(data.user?.name || '');
      setSelectedAvatar(data.user?.avatar || 'avatar-1');
    } catch (err) {
      setError(err.message || 'Failed to load user works data');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadUserWorks();
  }, []);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSavingProfile(true);
    try {
      const res = await api.updateUserProfile(nameInput.trim(), selectedAvatar);
      setIsEditingProfile(false);
      // Update stored user
      const curr = getStoredUser() || {};
      setStoredUser({ ...curr, name: res.user.name, avatar: res.user.avatar });
      loadUserWorks();
    } catch (err) {
      alert(err.message || 'Failed to update profile');
    } finally {
      setSavingProfile(false);
    }
  };

  const getAvatarGradient = (avatarId) => {
    const found = AVATAR_PRESETS.find((a) => a.id === avatarId);
    return found ? found.bg : 'from-indigo-500 to-purple-600';
  };

  const user = worksData?.user;
  const summary = worksData?.summary || {};

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors duration-200">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        {/* Top Profile Header Card */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-200 dark:border-gray-700 shadow-sm p-6 sm:p-8 mb-8">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
            <div className="flex items-center space-x-5">
              {/* Avatar Circle */}
              <div
                className={`w-20 h-20 rounded-2xl bg-gradient-to-tr ${getAvatarGradient(
                  user?.avatar
                )} text-white font-black text-2xl flex items-center justify-center shadow-lg ring-4 ring-white dark:ring-gray-750`}
              >
                {user?.name ? user.name.charAt(0).toUpperCase() : 'U'}
              </div>

              <div>
                <div className="flex items-center space-x-3">
                  <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                    {user?.name || 'Developer Profile'}
                  </h1>
                  <span className="px-2.5 py-0.5 rounded-full text-xs font-semibold bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                    PairMind Member
                  </span>
                </div>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">{user?.email}</p>
                <div className="flex items-center space-x-4 mt-2 text-xs text-gray-500 dark:text-gray-400">
                  <span className="flex items-center space-x-1">
                    <Calendar className="w-3.5 h-3.5 text-gray-400" />
                    <span>Joined {user?.created_at ? new Date(user.created_at).toLocaleDateString() : '2026'}</span>
                  </span>
                  {user?.github_connected && (
                    <span className="flex items-center space-x-1 text-emerald-600 dark:text-emerald-400 font-medium">
                      <Check className="w-3.5 h-3.5" />
                      <span>GitHub: @{user.github_username}</span>
                    </span>
                  )}
                </div>
              </div>
            </div>

            <div className="flex items-center space-x-3">
              <button
                onClick={() => setIsEditingProfile(true)}
                className="flex items-center space-x-1.5 px-4 py-2 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold rounded-xl text-xs transition"
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit Profile & Avatar</span>
              </button>
              <button
                onClick={loadUserWorks}
                className="p-2 text-gray-500 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-xl transition"
                title="Refresh"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
              </button>
            </div>
          </div>

          {/* Quick Metrics Bar */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mt-8 pt-6 border-t border-gray-100 dark:border-gray-750">
            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750/50 border border-gray-100 dark:border-gray-700/60">
              <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <span>Owned Projects</span>
                <FolderGit2 className="w-4 h-4 text-indigo-500" />
              </div>
              <p className="text-2xl font-black text-gray-900 dark:text-white">
                {summary.total_owned_projects ?? 0}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750/50 border border-gray-100 dark:border-gray-700/60">
              <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <span>Collaborations</span>
                <Users className="w-4 h-4 text-teal-500" />
              </div>
              <p className="text-2xl font-black text-gray-900 dark:text-white">
                {summary.total_collaborative_projects ?? 0}
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750/50 border border-gray-100 dark:border-gray-700/60">
              <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <span>Assigned Tasks</span>
                <CheckSquare className="w-4 h-4 text-emerald-500" />
              </div>
              <p className="text-2xl font-black text-gray-900 dark:text-white">
                {summary.total_assigned_tasks ?? 0}{' '}
                <span className="text-xs font-medium text-emerald-600 dark:text-emerald-400">
                  ({summary.completed_tasks ?? 0} done)
                </span>
              </p>
            </div>

            <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750/50 border border-gray-100 dark:border-gray-700/60">
              <div className="flex items-center justify-between text-gray-500 dark:text-gray-400 text-xs font-semibold uppercase tracking-wider mb-1">
                <span>Authored Docs</span>
                <FileText className="w-4 h-4 text-amber-500" />
              </div>
              <p className="text-2xl font-black text-gray-900 dark:text-white">
                {summary.total_authored_documents ?? 0}
              </p>
            </div>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center space-x-2 border-b border-gray-200 dark:border-gray-750 pb-px mb-6 overflow-x-auto scrollbar-none">
          <button
            onClick={() => setActiveTab('owned_projects')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
              activeTab === 'owned_projects'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <FolderGit2 className="w-4 h-4" />
            <span>My Projects ({worksData?.owned_projects?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('collaborations')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
              activeTab === 'collaborations'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <Users className="w-4 h-4" />
            <span>Collaborations ({worksData?.collaborative_projects?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('tasks')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
              activeTab === 'tasks'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <CheckSquare className="w-4 h-4" />
            <span>Assigned Tasks ({worksData?.assigned_tasks?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('docs')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
              activeTab === 'docs'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <FileText className="w-4 h-4" />
            <span>Authored Documentation ({worksData?.authored_documents?.length || 0})</span>
          </button>

          <button
            onClick={() => setActiveTab('activity')}
            className={`flex items-center space-x-2 px-4 py-2.5 text-xs font-bold border-b-2 transition whitespace-nowrap ${
              activeTab === 'activity'
                ? 'border-indigo-600 text-indigo-600 dark:text-indigo-400'
                : 'border-transparent text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
            }`}
          >
            <Activity className="w-4 h-4" />
            <span>Recent Activity ({worksData?.recent_activity?.length || 0})</span>
          </button>
        </div>

        {/* Tab 1: Owned Projects */}
        {activeTab === 'owned_projects' && (
          <div>
            {worksData?.owned_projects?.length === 0 ? (
              <div className="py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-center p-8">
                <FolderGit2 className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">No owned projects yet</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 mb-4">
                  Create a collaborative project from the dashboard to get started.
                </p>
                <Link
                  to="/dashboard"
                  className="inline-flex items-center space-x-1.5 px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-xl transition shadow-xs"
                >
                  <FolderCode className="w-4 h-4" />
                  <span>Go to Dashboard</span>
                </Link>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {worksData?.owned_projects?.map((proj) => (
                  <div
                    key={proj.id}
                    className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 flex flex-col shadow-xs hover:shadow-md transition"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                          {proj.name}
                        </h3>
                        <span className="text-[11px] font-mono text-gray-400 dark:text-gray-500 block mt-0.5">
                          Room: {proj.room_code || 'N/A'}
                        </span>
                      </div>
                      <span className="text-[10px] uppercase font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {proj.language}
                      </span>
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mb-4 flex-1">
                      {proj.description || 'No description provided.'}
                    </p>

                    <div className="pt-3 border-t border-gray-100 dark:border-gray-750 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-4">
                      <span>{proj.file_count} files</span>
                      <span>{proj.task_count} tasks</span>
                      <span>{proj.document_count} docs</span>
                    </div>

                    <div className="flex items-center space-x-2">
                      {proj.room_code && (
                        <Link
                          to={`/workspace/${proj.room_code}`}
                          className="flex-1 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs shadow-xs text-center transition flex items-center justify-center space-x-1"
                        >
                          <span>Open Workspace</span>
                          <ArrowRight className="w-3.5 h-3.5" />
                        </Link>
                      )}
                      <Link
                        to={`/projects/${proj.id}/management`}
                        className="px-3 py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-semibold rounded-xl text-xs transition"
                        title="Project Management"
                      >
                        Kanban
                      </Link>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 2: Collaborative Projects */}
        {activeTab === 'collaborations' && (
          <div>
            {worksData?.collaborative_projects?.length === 0 ? (
              <div className="py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-center p-8">
                <Users className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">No collaborative projects yet</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  When team members invite you or you join a room code, shared projects will appear here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {worksData?.collaborative_projects?.map((proj) => (
                  <div
                    key={proj.id}
                    className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 flex flex-col shadow-xs hover:shadow-md transition"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                          {proj.name}
                        </h3>
                        <span className="text-xs text-gray-500 dark:text-gray-400 block mt-0.5">
                          Owner: {proj.owner_name}
                        </span>
                      </div>
                      <span
                        className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                          proj.role === 'EDITOR'
                            ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                            : 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                        }`}
                      >
                        {proj.role}
                      </span>
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 line-clamp-2 mb-4 flex-1">
                      {proj.description || 'Collaborative team repository.'}
                    </p>

                    <div className="pt-3 border-t border-gray-100 dark:border-gray-750 flex items-center justify-between text-xs text-gray-500 dark:text-gray-400 mb-4">
                      <span>{proj.file_count} files</span>
                      <span>{proj.task_count} tasks</span>
                      <span>{proj.language}</span>
                    </div>

                    <Link
                      to={`/workspace/${proj.room_code}`}
                      className="w-full py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs shadow-xs text-center transition flex items-center justify-center space-x-1"
                    >
                      <span>Join Workspace</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 3: Assigned Tasks */}
        {activeTab === 'tasks' && (
          <div className="space-y-4">
            {worksData?.assigned_tasks?.length === 0 ? (
              <div className="py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-center p-8">
                <CheckSquare className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">No tasks assigned yet</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Tasks assigned to your user account across projects will automatically appear here.
                </p>
              </div>
            ) : (
              <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 overflow-hidden divide-y divide-gray-100 dark:divide-gray-750">
                {worksData?.assigned_tasks?.map((task) => (
                  <div key={task.id} className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-gray-50/60 dark:hover:bg-gray-750/50 transition">
                    <div className="flex-1">
                      <div className="flex items-center space-x-3 mb-1.5">
                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                            task.status === 'Done'
                              ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                              : task.status === 'In Progress'
                              ? 'bg-blue-50 text-blue-700 dark:bg-blue-950/60 dark:text-blue-300 border-blue-200 dark:border-blue-800'
                              : 'bg-amber-50 text-amber-700 dark:bg-amber-950/60 dark:text-amber-300 border-amber-200 dark:border-amber-800'
                          }`}
                        >
                          {task.status}
                        </span>

                        <span
                          className={`text-[10px] font-bold px-2 py-0.5 rounded ${
                            task.priority === 'High'
                              ? 'bg-red-50 text-red-600 dark:bg-red-950/50 dark:text-red-300'
                              : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300'
                          }`}
                        >
                          {task.priority} Priority
                        </span>

                        <span className="text-xs font-semibold text-indigo-600 dark:text-indigo-400">
                          {task.project_name}
                        </span>
                      </div>

                      <h4 className="text-sm font-bold text-gray-900 dark:text-white leading-tight">
                        {task.title}
                      </h4>

                      {task.description && (
                        <p className="text-xs text-gray-500 dark:text-gray-400 mt-1 line-clamp-1">
                          {task.description}
                        </p>
                      )}

                      <div className="flex items-center space-x-4 mt-2 text-[11px] text-gray-400">
                        {task.due_date && (
                          <span className="flex items-center space-x-1">
                            <Clock className="w-3 h-3" />
                            <span>Due: {new Date(task.due_date).toLocaleDateString()}</span>
                          </span>
                        )}
                        {task.total_subtasks > 0 && (
                          <span>
                            Checklist: {task.completed_subtasks}/{task.total_subtasks} completed
                          </span>
                        )}
                      </div>
                    </div>

                    <Link
                      to={`/projects/${task.project_id}/management`}
                      className="px-3.5 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-semibold rounded-lg text-xs transition self-start sm:self-center"
                    >
                      View in Kanban
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 4: Authored Documentation */}
        {activeTab === 'docs' && (
          <div>
            {worksData?.authored_documents?.length === 0 ? (
              <div className="py-16 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-center p-8">
                <FileText className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
                <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">No authored documents yet</h3>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                  Technical documentation you create or generate will be cataloged here.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {worksData?.authored_documents?.map((doc) => (
                  <div
                    key={doc.id}
                    className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6 flex flex-col shadow-xs"
                  >
                    <div className="flex items-start justify-between mb-3">
                      <div>
                        <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                          {doc.title}
                        </h3>
                        <span className="text-xs text-indigo-600 dark:text-indigo-400 font-medium block mt-0.5">
                          {doc.project_name}
                        </span>
                      </div>
                      <span className="text-[10px] font-bold px-2 py-0.5 rounded bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 border border-indigo-200 dark:border-indigo-800">
                        {doc.document_type}
                      </span>
                    </div>

                    <p className="text-xs text-gray-500 dark:text-gray-400 mb-4 flex-1">
                      Last updated: {doc.updated_at ? new Date(doc.updated_at).toLocaleDateString() : 'N/A'}
                    </p>

                    <Link
                      to={`/projects/${doc.project_id}/docs`}
                      className="w-full py-2 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-semibold rounded-xl text-xs text-center transition"
                    >
                      Open Document Viewer
                    </Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* Tab 5: Personal Activity */}
        {activeTab === 'activity' && (
          <div className="bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 p-6">
            {worksData?.recent_activity?.length === 0 ? (
              <div className="py-12 text-center text-xs text-gray-500">No recorded activity yet.</div>
            ) : (
              <div className="space-y-4">
                {worksData?.recent_activity?.map((act) => (
                  <div key={act.id} className="flex items-start space-x-3 text-xs">
                    <div className="p-1.5 rounded-lg bg-indigo-50 dark:bg-indigo-950/50 text-indigo-600 dark:text-indigo-400 mt-0.5">
                      <Activity className="w-3.5 h-3.5" />
                    </div>
                    <div className="flex-1">
                      <div className="flex items-center space-x-2">
                        <span className="font-bold text-gray-900 dark:text-white">{act.title}</span>
                        <span className="text-[11px] text-indigo-600 dark:text-indigo-400">({act.project_name})</span>
                      </div>
                      {act.description && (
                        <p className="text-gray-500 dark:text-gray-400 mt-0.5 leading-relaxed">{act.description}</p>
                      )}
                      <span className="text-[10px] text-gray-400 block mt-1">
                        {act.created_at ? new Date(act.created_at).toLocaleString() : ''}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}
      </main>

      {/* Edit Profile Modal */}
      {isEditingProfile && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
          <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full p-6 shadow-2xl border border-gray-200 dark:border-gray-700">
            <h3 className="text-lg font-bold text-gray-900 dark:text-white mb-4">Edit Profile & Avatar</h3>

            <form onSubmit={handleUpdateProfile} className="space-y-4">
              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                  Display Name
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  className="w-full px-3 py-2 bg-gray-50 dark:bg-gray-750 border border-gray-300 dark:border-gray-600 rounded-xl text-xs text-gray-900 dark:text-white font-medium focus:ring-2 focus:ring-indigo-500"
                  required
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-2">
                  Choose Color Preset Avatar
                </label>
                <div className="grid grid-cols-4 gap-3">
                  {AVATAR_PRESETS.map((av) => (
                    <button
                      key={av.id}
                      type="button"
                      onClick={() => setSelectedAvatar(av.id)}
                      className={`h-12 rounded-xl bg-gradient-to-tr ${av.bg} flex items-center justify-center text-white font-black text-sm shadow-xs transition-transform ${
                        selectedAvatar === av.id ? 'ring-3 ring-indigo-500 scale-105' : 'opacity-80 hover:opacity-100'
                      }`}
                      title={av.label}
                    >
                      {selectedAvatar === av.id ? '✓' : nameInput.charAt(0).toUpperCase() || 'U'}
                    </button>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-end space-x-2 pt-4 border-t border-gray-100 dark:border-gray-750 text-xs">
                <button
                  type="button"
                  onClick={() => setIsEditingProfile(false)}
                  className="px-3 py-2 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg font-medium"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProfile}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs transition disabled:opacity-50"
                >
                  {savingProfile ? 'Saving...' : 'Save Profile'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}

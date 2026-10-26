import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Palette, User, Terminal, LayoutDashboard, Bell, Shield,
  Bot, GitBranch, Eye, Database, Check, AlertCircle, RotateCcw,
  Download, Upload, Save, ArrowLeft, LogOut, KeyRound, Key, ExternalLink
} from 'lucide-react';
import Navbar from '../components/Navbar';
import GitHubIcon from '../components/GitHubIcon';
import { useSettings } from '../context/SettingsContext';
import { api, getStoredUser, removeAuthToken } from '../services/api';

const SETTING_TABS = [
  { id: 'appearance', label: 'Appearance', icon: Palette, desc: 'Themes, accent palettes, and display density' },
  { id: 'account', label: 'Account', icon: User, desc: 'Profile details, password security, and avatar' },
  { id: 'editor', label: 'Editor', icon: Terminal, desc: 'Monaco editor fonts, tabs, line numbers, and formatting' },
  { id: 'workspace', label: 'Workspace', icon: LayoutDashboard, desc: 'Default layout views, confirmations, and behaviors' },
  { id: 'notifications', label: 'Notifications', icon: Bell, desc: 'Collaboration alerts, mentions, and updates' },
  { id: 'privacy', label: 'Privacy & Security', icon: Shield, desc: 'Live cursor broadcasting and visibility rules' },
  { id: 'ai', label: 'AI Settings', icon: Bot, desc: 'AI Assistant reasoning style, prompt context, and token lengths' },
  { id: 'github', label: 'GitHub', icon: GitBranch, desc: 'Personal access token, repository sync, and commits' },
  { id: 'accessibility', label: 'Accessibility', icon: Eye, desc: 'High contrast, text scaling, and reduced motion' },
  { id: 'data_storage', label: 'Data & Storage', icon: Database, desc: 'Backup JSON export, import, and factory reset' }
];

const ACCENT_COLORS = [
  { id: 'indigo', label: 'Indigo', hex: 'bg-indigo-600' },
  { id: 'blue', label: 'Ocean Blue', hex: 'bg-blue-600' },
  { id: 'emerald', label: 'Emerald', hex: 'bg-emerald-600' },
  { id: 'purple', label: 'Royal Purple', hex: 'bg-purple-600' },
  { id: 'amber', label: 'Amber Gold', hex: 'bg-amber-600' },
  { id: 'rose', label: 'Crimson Rose', hex: 'bg-rose-600' }
];

export default function ProfileSettingsPage() {
  const navigate = useNavigate();
  const user = getStoredUser();
  const {
    settings,
    updateSetting,
    updateCategory,
    resetSettings,
    exportSettings,
    importSettings
  } = useSettings();

  const [activeTab, setActiveTab] = useState('appearance');
  const [saveBanner, setSaveBanner] = useState('');
  const [errorBanner, setErrorBanner] = useState('');

  // Password state
  const [currentPassword, setCurrentPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [passwordLoading, setPasswordLoading] = useState(false);

  // GitHub state
  const [tokenInput, setTokenInput] = useState('');
  const [connectingGitHub, setConnectingGitHub] = useState(false);

  // Show transient banner
  const triggerSaveBanner = (msg = 'Settings saved and applied instantly.') => {
    setSaveBanner(msg);
    setTimeout(() => setSaveBanner(''), 3000);
  };

  // Password update
  const handlePasswordChange = async (e) => {
    e.preventDefault();
    setErrorBanner('');
    if (newPassword !== confirmPassword) {
      setErrorBanner('New passwords do not match.');
      return;
    }
    if (newPassword.length < 6) {
      setErrorBanner('New password must be at least 6 characters.');
      return;
    }
    setPasswordLoading(true);
    try {
      await api.changeUserPassword(currentPassword, newPassword);
      triggerSaveBanner('Password updated successfully!');
      setCurrentPassword('');
      setNewPassword('');
      setConfirmPassword('');
    } catch (err) {
      setErrorBanner(err.message || 'Failed to change password.');
    } finally {
      setPasswordLoading(false);
    }
  };

  // GitHub Connect/Disconnect
  const handleConnectGitHub = async (e) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setConnectingGitHub(true);
    setErrorBanner('');
    try {
      const res = await api.connectGitHub(tokenInput.trim());
      triggerSaveBanner(`Connected to GitHub as @${res.username}!`);
      setTokenInput('');
    } catch (err) {
      setErrorBanner(err.message || 'Failed to connect to GitHub.');
    } finally {
      setConnectingGitHub(false);
    }
  };

  const handleDisconnectGitHub = async () => {
    if (!window.confirm('Disconnect your GitHub connection?')) return;
    try {
      await api.disconnectGitHub();
      triggerSaveBanner('GitHub account disconnected.');
    } catch (err) {
      setErrorBanner(err.message || 'Failed to disconnect GitHub.');
    }
  };

  // Export JSON
  const handleExport = async () => {
    try {
      const data = await exportSettings();
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `pairmind-settings-${new Date().toISOString().slice(0, 10)}.json`;
      a.click();
      URL.revokeObjectURL(url);
      triggerSaveBanner('Settings configuration exported.');
    } catch (err) {
      setErrorBanner(err.message || 'Failed to export settings.');
    }
  };

  // Import JSON
  const handleImport = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (event) => {
      try {
        const parsed = JSON.parse(event.target.result);
        await importSettings(parsed);
        triggerSaveBanner('Settings successfully imported and restored!');
      } catch (err) {
        setErrorBanner('Invalid JSON file format. Failed to import.');
      }
    };
    reader.readAsText(file);
  };

  // Reset all
  const handleResetAll = async () => {
    if (!window.confirm('Reset all settings to initial PairMind defaults?')) return;
    try {
      await resetSettings();
      triggerSaveBanner('Settings reset to system defaults.');
    } catch (err) {
      setErrorBanner('Failed to reset settings.');
    }
  };

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors duration-200">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        {/* Header Breadcrumb */}
        <div className="mb-6 flex items-center justify-between">
          <div className="flex items-center space-x-2">
            <Link
              to="/dashboard"
              className="text-xs font-semibold text-indigo-600 dark:text-indigo-400 hover:underline flex items-center space-x-1"
            >
              <ArrowLeft className="w-3.5 h-3.5" />
              <span>Back to Dashboard</span>
            </Link>
          </div>

          <div className="flex items-center space-x-3">
            {saveBanner && (
              <div className="px-3 py-1.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-xs text-emerald-700 dark:text-emerald-300 flex items-center space-x-1.5 animate-in fade-in">
                <Check className="w-3.5 h-3.5 text-emerald-500" />
                <span>{saveBanner}</span>
              </div>
            )}
            {errorBanner && (
              <div className="px-3 py-1.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400 flex items-center space-x-1.5 animate-in fade-in">
                <AlertCircle className="w-3.5 h-3.5 text-red-500" />
                <span>{errorBanner}</span>
              </div>
            )}
          </div>
        </div>

        {/* Main Settings Container: Sidebar + Content */}
        <div className="bg-white dark:bg-gray-800 rounded-3xl border border-gray-200 dark:border-gray-700 shadow-sm overflow-hidden flex flex-col md:flex-row min-h-[680px]">
          {/* Settings Left Navigation Sidebar */}
          <aside className="w-full md:w-72 border-b md:border-b-0 md:border-r border-gray-200 dark:border-gray-700 bg-gray-50/50 dark:bg-gray-850/50 p-4 shrink-0">
            <div className="px-3 py-2 mb-2">
              <h2 className="text-sm font-bold text-gray-900 dark:text-white uppercase tracking-wider">
                Preferences
              </h2>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-0.5">Customize your PairMind environment</p>
            </div>

            <nav className="space-y-1">
              {SETTING_TABS.map((tab) => {
                const Icon = tab.icon;
                const active = activeTab === tab.id;
                return (
                  <button
                    key={tab.id}
                    onClick={() => {
                      setActiveTab(tab.id);
                      setErrorBanner('');
                    }}
                    className={`w-full flex items-center space-x-3 px-3.5 py-2.5 rounded-xl text-xs font-semibold transition text-left ${
                      active
                        ? 'bg-indigo-600 text-white shadow-xs'
                        : 'text-gray-700 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-750'
                    }`}
                  >
                    <Icon className={`w-4 h-4 ${active ? 'text-white' : 'text-gray-400 dark:text-gray-500'}`} />
                    <span>{tab.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>

          {/* Settings Content Area */}
          <section className="flex-1 p-6 sm:p-8 overflow-y-auto">
            {/* Header info of active section */}
            <div className="pb-6 mb-6 border-b border-gray-100 dark:border-gray-750">
              <h3 className="text-xl font-bold text-gray-900 dark:text-white">
                {SETTING_TABS.find((t) => t.id === activeTab)?.label}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
                {SETTING_TABS.find((t) => t.id === activeTab)?.desc}
              </p>
            </div>

            {/* TAB 1: APPEARANCE */}
            {activeTab === 'appearance' && (
              <div className="space-y-6 max-w-2xl">
                {/* Theme Mode */}
                <div>
                  <label className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider block mb-2">
                    Interface Theme
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {[
                      { id: 'light', label: 'Light', desc: 'Clean bright palette' },
                      { id: 'dark', label: 'Dark', desc: 'Dim low-light UI' },
                      { id: 'system', label: 'System', desc: 'Sync with OS' }
                    ].map((t) => (
                      <button
                        key={t.id}
                        onClick={() => {
                          updateSetting('appearance', 'theme', t.id);
                          triggerSaveBanner();
                        }}
                        className={`p-3.5 rounded-2xl border text-left transition ${
                          settings.appearance?.theme === t.id
                            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 ring-2 ring-indigo-500/20'
                            : 'border-gray-200 dark:border-gray-700 hover:border-gray-300'
                        }`}
                      >
                        <span className="font-bold text-xs text-gray-900 dark:text-white block">{t.label}</span>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 block">{t.desc}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Accent Color */}
                <div>
                  <label className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider block mb-2">
                    Accent Color
                  </label>
                  <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                    {ACCENT_COLORS.map((c) => (
                      <button
                        key={c.id}
                        onClick={() => {
                          updateSetting('appearance', 'accent_color', c.id);
                          triggerSaveBanner();
                        }}
                        className={`flex items-center space-x-3 p-3 rounded-2xl border transition ${
                          settings.appearance?.accent_color === c.id
                            ? 'border-indigo-600 bg-indigo-50/40 dark:bg-indigo-950/40 ring-1 ring-indigo-500'
                            : 'border-gray-200 dark:border-gray-700'
                        }`}
                      >
                        <span className={`w-5 h-5 rounded-full ${c.hex} shadow-xs`} />
                        <span className="text-xs font-semibold text-gray-800 dark:text-gray-200">{c.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                {/* UI Density */}
                <div>
                  <label className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider block mb-2">
                    Information Density
                  </label>
                  <div className="grid grid-cols-2 gap-3">
                    {['comfortable', 'compact'].map((d) => (
                      <button
                        key={d}
                        onClick={() => {
                          updateSetting('appearance', 'density', d);
                          triggerSaveBanner();
                        }}
                        className={`p-3 rounded-2xl border text-left transition capitalize ${
                          settings.appearance?.density === d
                            ? 'border-indigo-600 bg-indigo-50/50 dark:bg-indigo-950/40 font-bold text-indigo-600'
                            : 'border-gray-200 dark:border-gray-700 text-gray-700 dark:text-gray-300'
                        }`}
                      >
                        <span className="text-xs font-semibold block capitalize">{d}</span>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">
                          {d === 'comfortable' ? 'Generous padding and relaxed spacing' : 'High density for power users'}
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* TAB 2: ACCOUNT */}
            {activeTab === 'account' && (
              <div className="space-y-6 max-w-xl">
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750/60 border border-gray-200 dark:border-gray-700">
                  <span className="text-xs font-bold text-gray-500 uppercase tracking-wider block">Account Email</span>
                  <p className="text-sm font-medium text-gray-900 dark:text-white mt-1">{user?.email}</p>
                  <span className="text-xs text-gray-400 mt-0.5 block">Managed securely via SQLite user database</span>
                </div>

                {/* Password Change Form */}
                <form onSubmit={handlePasswordChange} className="space-y-3.5 pt-2">
                  <h4 className="text-xs font-bold text-gray-900 dark:text-white uppercase tracking-wider flex items-center space-x-1.5">
                    <KeyRound className="w-4 h-4 text-indigo-500" />
                    <span>Change Account Password</span>
                  </h4>

                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                      Current Password
                    </label>
                    <input
                      type="password"
                      value={currentPassword}
                      onChange={(e) => setCurrentPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                      New Password (minimum 6 characters)
                    </label>
                    <input
                      type="password"
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <div>
                    <label className="text-xs font-semibold text-gray-700 dark:text-gray-300 block mb-1">
                      Confirm New Password
                    </label>
                    <input
                      type="password"
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-xs text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500"
                      required
                    />
                  </div>

                  <button
                    type="submit"
                    disabled={passwordLoading}
                    className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs shadow-xs transition disabled:opacity-50 flex items-center space-x-1.5"
                  >
                    <span>{passwordLoading ? 'Updating Password...' : 'Update Password'}</span>
                  </button>
                </form>

                <div className="pt-6 border-t border-gray-100 dark:border-gray-750">
                  <button
                    onClick={() => {
                      removeAuthToken();
                      navigate('/login');
                    }}
                    className="px-4 py-2 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 font-semibold rounded-xl text-xs transition flex items-center space-x-1.5"
                  >
                    <LogOut className="w-4 h-4" />
                    <span>Log Out from PairMind</span>
                  </button>
                </div>
              </div>
            )}

            {/* TAB 3: EDITOR */}
            {activeTab === 'editor' && (
              <div className="space-y-6 max-w-2xl text-xs">
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      Font Size (px)
                    </label>
                    <select
                      value={settings.editor?.font_size || 13}
                      onChange={(e) => {
                        updateSetting('editor', 'font_size', Number(e.target.value));
                        triggerSaveBanner();
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                    >
                      {[11, 12, 13, 14, 15, 16, 18, 20].map((s) => (
                        <option key={s} value={s}>{s} px</option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      Tab Indentation Size
                    </label>
                    <select
                      value={settings.editor?.tab_size || 4}
                      onChange={(e) => {
                        updateSetting('editor', 'tab_size', Number(e.target.value));
                        triggerSaveBanner();
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                    >
                      <option value={2}>2 Spaces</option>
                      <option value={4}>4 Spaces</option>
                      <option value={8}>8 Spaces</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      Word Wrapping
                    </label>
                    <select
                      value={settings.editor?.word_wrap || 'on'}
                      onChange={(e) => {
                        updateSetting('editor', 'word_wrap', e.target.value);
                        triggerSaveBanner();
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                    >
                      <option value="on">On (Wrap long lines)</option>
                      <option value="off">Off (Horizontal scroll)</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      Cursor Style
                    </label>
                    <select
                      value={settings.editor?.cursor_style || 'line'}
                      onChange={(e) => {
                        updateSetting('editor', 'cursor_style', e.target.value);
                        triggerSaveBanner();
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                    >
                      <option value="line">Line (|)</option>
                      <option value="block">Block (█)</option>
                      <option value="underline">Underline (_)</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      Line Numbers
                    </label>
                    <select
                      value={settings.editor?.line_numbers || 'on'}
                      onChange={(e) => {
                        updateSetting('editor', 'line_numbers', e.target.value);
                        triggerSaveBanner();
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                    >
                      <option value="on">On</option>
                      <option value="off">Off</option>
                      <option value="relative">Relative</option>
                    </select>
                  </div>

                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      Auto-Save Interval (ms)
                    </label>
                    <input
                      type="number"
                      step={500}
                      value={settings.editor?.auto_save_delay || 2000}
                      onChange={(e) => {
                        updateSetting('editor', 'auto_save_delay', Number(e.target.value));
                        triggerSaveBanner();
                      }}
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                    />
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  {[
                    { key: 'minimap', label: 'Code Minimap Navigation', desc: 'Display code overview sidebar on the right of the editor' },
                    { key: 'bracket_colorization', label: 'Bracket Pair Colorization', desc: 'Render matching bracket pairs with distinct visual colors' },
                    { key: 'insert_spaces', label: 'Insert Spaces Instead of Tabs', desc: 'Replace physical tabs with spaces upon pressing Tab key' },
                    { key: 'format_on_save', label: 'Format on Save', desc: 'Automatically format files upon synchronization' }
                  ].map((item) => (
                    <label
                      key={item.key}
                      className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer"
                    >
                      <div>
                        <span className="font-bold text-gray-800 dark:text-gray-200 block">{item.label}</span>
                        <span className="text-[11px] text-gray-500 dark:text-gray-400">{item.desc}</span>
                      </div>
                      <input
                        type="checkbox"
                        checked={Boolean(settings.editor?.[item.key])}
                        onChange={(e) => {
                          updateSetting('editor', item.key, e.target.checked);
                          triggerSaveBanner();
                        }}
                        className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                      />
                    </label>
                  ))}
                </div>
              </div>
            )}

            {/* TAB 4: WORKSPACE */}
            {activeTab === 'workspace' && (
              <div className="space-y-4 max-w-xl text-xs">
                {[
                  { key: 'confirm_delete_files', label: 'Confirm Before Deleting Files', desc: 'Prompt modal dialog before deleting project files' },
                  { key: 'confirm_leave_room', label: 'Confirm Before Leaving Room', desc: 'Warn when navigating away from an active collaboration room' },
                  { key: 'file_explorer_auto_reveal', label: 'Auto-Reveal Active File in Tree', desc: 'Highlight active document in the file tree' }
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-200 block">{item.label}</span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">{item.desc}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.workspace?.[item.key])}
                      onChange={(e) => {
                        updateSetting('workspace', item.key, e.target.checked);
                        triggerSaveBanner();
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}

            {/* TAB 5: NOTIFICATIONS */}
            {activeTab === 'notifications' && (
              <div className="space-y-4 max-w-xl text-xs">
                {[
                  { key: 'task_assignments', label: 'Task Assignments', desc: 'Notify when tasks are assigned to you' },
                  { key: 'task_updates', label: 'Task Status & Progress', desc: 'Alerts when assigned tasks are moved or updated' },
                  { key: 'chat_mentions', label: 'Chat Mentions', desc: 'Notification sound and badge when mentioned in room chat' },
                  { key: 'github_results', label: 'GitHub Push & Commit Results', desc: 'Alerts when repositories or branches update' },
                  { key: 'doc_generation', label: 'Documentation Generation', desc: 'Notify when automated docs are prepared' },
                  { key: 'plugin_alerts', label: 'Plugin & Extension Alerts', desc: 'Notifications from active plugins (Pomodoro, QA Checklist)' }
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-200 block">{item.label}</span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">{item.desc}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.notifications?.[item.key])}
                      onChange={(e) => {
                        updateSetting('notifications', item.key, e.target.checked);
                        triggerSaveBanner();
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}

            {/* TAB 6: PRIVACY & SECURITY */}
            {activeTab === 'privacy' && (
              <div className="space-y-4 max-w-xl text-xs">
                {[
                  { key: 'show_online_status', label: 'Broadcast Online Presence', desc: 'Show other collaborators when you are active in the room' },
                  { key: 'show_live_cursor', label: 'Broadcast Multi-Cursor Position', desc: 'Display your live cursor tag in Monaco editor' },
                  { key: 'show_current_file_line', label: 'Broadcast Active File & Line', desc: 'Allow teammates to see which file and line you are editing' },
                  { key: 'allow_project_invitations', label: 'Accept Project Collaborations', desc: 'Allow owners to invite your username to their projects' }
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-200 block">{item.label}</span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">{item.desc}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.privacy?.[item.key])}
                      onChange={(e) => {
                        updateSetting('privacy', item.key, e.target.checked);
                        triggerSaveBanner();
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}

            {/* TAB 7: AI SETTINGS */}
            {activeTab === 'ai' && (
              <div className="space-y-5 max-w-xl text-xs">
                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer">
                  <div>
                    <span className="font-bold text-gray-800 dark:text-gray-200 block">Enable AI Assistant</span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Enable Gemini and local intelligent assistant features
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ai?.enabled)}
                    onChange={(e) => {
                      updateSetting('ai', 'enabled', e.target.checked);
                      triggerSaveBanner();
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                  />
                </label>

                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    AI Response Style
                  </label>
                  <select
                    value={settings.ai?.response_style || 'balanced'}
                    onChange={(e) => {
                      updateSetting('ai', 'response_style', e.target.value);
                      triggerSaveBanner();
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                  >
                    <option value="balanced">Balanced (Clear explanations & examples)</option>
                    <option value="concise">Concise (Direct code diffs without chit-chat)</option>
                    <option value="detailed">Detailed (In-depth algorithmic analysis)</option>
                    <option value="academic">Academic (Rigorous software engineering proofs)</option>
                  </select>
                </div>

                <label className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer">
                  <div>
                    <span className="font-bold text-gray-800 dark:text-gray-200 block">Allow Project File Context</span>
                    <span className="text-[11px] text-gray-500 dark:text-gray-400">
                      Include relevant open files in AI prompt context
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={Boolean(settings.ai?.allow_source_files)}
                    onChange={(e) => {
                      updateSetting('ai', 'allow_source_files', e.target.checked);
                      triggerSaveBanner();
                    }}
                    className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                  />
                </label>
              </div>
            )}

            {/* TAB 8: GITHUB */}
            {activeTab === 'github' && (
              <div className="space-y-6 max-w-xl text-xs">
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700">
                  <div className="flex items-center space-x-3 mb-2">
                    <GitHubIcon className="w-5 h-5 text-gray-900 dark:text-white" />
                    <span className="text-sm font-bold text-gray-900 dark:text-white">
                      GitHub Cloud Connection
                    </span>
                  </div>
                  <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                    Connect your GitHub account using a Personal Access Token (classic or fine-grained with <code className="px-1 py-0.5 bg-gray-200 dark:bg-gray-700 rounded text-[11px]">repo</code> scope).
                  </p>
                </div>

                <form onSubmit={handleConnectGitHub} className="space-y-3">
                  <div>
                    <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                      GitHub Personal Access Token
                    </label>
                    <input
                      type="password"
                      value={tokenInput}
                      onChange={(e) => setTokenInput(e.target.value)}
                      placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
                      className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl text-gray-900 dark:text-white focus:ring-2 focus:ring-indigo-500 font-mono"
                    />
                  </div>

                  <div className="flex items-center space-x-2">
                    <button
                      type="submit"
                      disabled={connectingGitHub}
                      className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl transition disabled:opacity-50"
                    >
                      {connectingGitHub ? 'Verifying...' : 'Connect GitHub Token'}
                    </button>
                    <button
                      type="button"
                      onClick={handleDisconnectGitHub}
                      className="px-4 py-2 border border-gray-300 dark:border-gray-600 hover:bg-gray-100 dark:hover:bg-gray-700 text-gray-700 dark:text-gray-300 font-semibold rounded-xl transition"
                    >
                      Disconnect
                    </button>
                  </div>
                </form>
              </div>
            )}

            {/* TAB 9: ACCESSIBILITY */}
            {activeTab === 'accessibility' && (
              <div className="space-y-5 max-w-xl text-xs">
                <div>
                  <label className="font-bold text-gray-700 dark:text-gray-300 block mb-1">
                    Text Scale
                  </label>
                  <select
                    value={settings.accessibility?.text_scale || 'standard'}
                    onChange={(e) => {
                      updateSetting('accessibility', 'text_scale', e.target.value);
                      triggerSaveBanner();
                    }}
                    className="w-full px-3 py-2 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-xl font-medium"
                  >
                    <option value="standard">Standard (100%)</option>
                    <option value="large">Large (115%)</option>
                    <option value="extra-large">Extra Large (130%)</option>
                  </select>
                </div>

                {[
                  { key: 'high_contrast', label: 'High Contrast Mode', desc: 'Enhance visual contrast borders and text readability' },
                  { key: 'reduced_motion', label: 'Reduced Motion', desc: 'Minimize animations and smooth scrolling transitions' },
                  { key: 'enhanced_focus', label: 'Enhanced Focus Rings', desc: 'Prominent focus outlines for keyboard navigation' }
                ].map((item) => (
                  <label
                    key={item.key}
                    className="flex items-center justify-between p-3.5 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 cursor-pointer"
                  >
                    <div>
                      <span className="font-bold text-gray-800 dark:text-gray-200 block">{item.label}</span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">{item.desc}</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={Boolean(settings.accessibility?.[item.key])}
                      onChange={(e) => {
                        updateSetting('accessibility', item.key, e.target.checked);
                        triggerSaveBanner();
                      }}
                      className="rounded text-indigo-600 focus:ring-indigo-500 w-4 h-4 cursor-pointer"
                    />
                  </label>
                ))}
              </div>
            )}

            {/* TAB 10: DATA & STORAGE */}
            {activeTab === 'data_storage' && (
              <div className="space-y-6 max-w-xl text-xs">
                <div className="p-4 rounded-2xl bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700">
                  <span className="font-bold text-gray-900 dark:text-white block mb-1">
                    PairMind Engine v2.0.0
                  </span>
                  <p className="text-gray-500 dark:text-gray-400 leading-relaxed">
                    Settings and plugin states are persisted in your local SQLite database and synchronized with browser storage for zero latency.
                  </p>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <button
                    onClick={handleExport}
                    className="p-3.5 rounded-2xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 font-semibold text-gray-800 dark:text-gray-200 flex items-center justify-center space-x-2 transition"
                  >
                    <Download className="w-4 h-4 text-indigo-500" />
                    <span>Export Settings JSON</span>
                  </button>

                  <label className="p-3.5 rounded-2xl border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 font-semibold text-gray-800 dark:text-gray-200 flex items-center justify-center space-x-2 transition cursor-pointer">
                    <Upload className="w-4 h-4 text-emerald-500" />
                    <span>Import Settings JSON</span>
                    <input type="file" accept=".json" onChange={handleImport} className="hidden" />
                  </label>
                </div>

                <div className="pt-6 border-t border-gray-100 dark:border-gray-750">
                  <button
                    onClick={handleResetAll}
                    className="px-4 py-2 border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950/40 text-red-600 dark:text-red-400 hover:bg-red-100 font-semibold rounded-xl transition flex items-center space-x-1.5"
                  >
                    <RotateCcw className="w-4 h-4" />
                    <span>Reset All Settings to Factory Defaults</span>
                  </button>
                </div>
              </div>
            )}
          </section>
        </div>
      </main>
    </div>
  );
}

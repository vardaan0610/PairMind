import React, { useState, useEffect } from 'react';
import {
  Blocks, Search, Filter, Check, Play, Settings, Trash2,
  Sparkles, ExternalLink, Shield, Code2, FileText, Clock,
  CheckSquare, Braces, AlertCircle, RefreshCw, Power
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { api } from '../services/api';
import CodeFormatterModal from '../components/plugins/CodeFormatterModal';
import MarkdownPreviewModal from '../components/plugins/MarkdownPreviewModal';
import PomodoroTimerModal from '../components/plugins/PomodoroTimerModal';
import ProjectChecklistModal from '../components/plugins/ProjectChecklistModal';
import JsonFormatterModal from '../components/plugins/JsonFormatterModal';
import PluginSettingsModal from '../components/plugins/PluginSettingsModal';
import PluginPermissionsModal from '../components/plugins/PluginPermissionsModal';

const CATEGORIES = [
  'All',
  'Development Tools',
  'Productivity',
  'Code Quality',
  'Project Management',
  'Documentation'
];

export default function PluginsPage() {
  const [plugins, setPlugins] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('All');
  const [activeTab, setActiveTab] = useState('all'); // 'all' or 'installed'

  // Modals state
  const [permissionsModalPlugin, setPermissionsModalPlugin] = useState(null);
  const [settingsModalPlugin, setSettingsModalPlugin] = useState(null);
  const [activeToolModal, setActiveToolModal] = useState(null); // 'code-formatter', 'markdown-preview', etc.

  const loadPlugins = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPlugins();
      setPlugins(res.plugins || []);
    } catch (err) {
      setError(err.message || 'Failed to load plugins');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadPlugins();
  }, []);

  const handleInstallClick = (plugin) => {
    if (plugin.required_permissions && plugin.required_permissions.length > 0) {
      setPermissionsModalPlugin(plugin);
    } else {
      executeInstall(plugin.id);
    }
  };

  const executeInstall = async (pluginId) => {
    setPermissionsModalPlugin(null);
    try {
      await api.installPlugin(pluginId);
      loadPlugins();
    } catch (err) {
      alert(err.message || 'Failed to install plugin');
    }
  };

  const handleUninstall = async (pluginId) => {
    if (!window.confirm('Are you sure you want to uninstall this plugin? Custom preferences will be retained.')) return;
    try {
      await api.uninstallPlugin(pluginId);
      loadPlugins();
    } catch (err) {
      alert(err.message || 'Failed to uninstall plugin');
    }
  };

  const handleToggle = async (pluginId, currentEnabled) => {
    try {
      await api.togglePlugin(pluginId, !currentEnabled);
      loadPlugins();
    } catch (err) {
      alert(err.message || 'Failed to toggle plugin');
    }
  };

  const renderPluginIcon = (iconName) => {
    switch (iconName) {
      case 'Code2':
        return <Code2 className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />;
      case 'FileText':
        return <FileText className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />;
      case 'Clock':
        return <Clock className="w-6 h-6 text-rose-600 dark:text-rose-400" />;
      case 'CheckSquare':
        return <CheckSquare className="w-6 h-6 text-amber-600 dark:text-amber-400" />;
      case 'Braces':
        return <Braces className="w-6 h-6 text-purple-600 dark:text-purple-400" />;
      default:
        return <Blocks className="w-6 h-6 text-indigo-600 dark:text-indigo-400" />;
    }
  };

  const filteredPlugins = plugins.filter((p) => {
    const matchesCategory = selectedCategory === 'All' || p.category === selectedCategory;
    const matchesSearch =
      p.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.description.toLowerCase().includes(searchQuery.toLowerCase()) ||
      p.category.toLowerCase().includes(searchQuery.toLowerCase());
    const matchesTab = activeTab === 'all' || (activeTab === 'installed' && p.installed);
    return matchesCategory && matchesSearch && matchesTab;
  });

  const installedCount = plugins.filter((p) => p.installed).length;

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-900 flex flex-col transition-colors duration-200">
      <Navbar />

      <main className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-10 w-full flex-1">
        {/* Top Header */}
        <div className="flex flex-col md:flex-row md:items-center md:justify-between pb-8 border-b border-gray-200 dark:border-gray-800 gap-4">
          <div>
            <div className="flex items-center space-x-3">
              <div className="p-2.5 rounded-xl bg-indigo-600 text-white shadow-sm">
                <Blocks className="w-7 h-7" />
              </div>
              <div>
                <h1 className="text-2xl font-bold text-gray-900 dark:text-white tracking-tight">
                  Plugin & Extension System
                </h1>
                <p className="text-sm text-gray-500 dark:text-gray-400 mt-0.5">
                  Expand PairMind with modular tools, productivity aids, and code standardizers
                </p>
              </div>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={loadPlugins}
              className="flex items-center space-x-1.5 px-3 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750 text-gray-700 dark:text-gray-200 rounded-xl text-xs font-semibold shadow-xs transition"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
              <span>Refresh Library</span>
            </button>
          </div>
        </div>

        {/* Tab & Search Navigation */}
        <div className="my-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
          {/* Tabs */}
          <div className="flex items-center bg-gray-200/60 dark:bg-gray-800 p-1 rounded-xl w-fit">
            <button
              onClick={() => setActiveTab('all')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'all'
                  ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              All Plugins ({plugins.length})
            </button>
            <button
              onClick={() => setActiveTab('installed')}
              className={`px-4 py-1.5 rounded-lg text-xs font-semibold transition ${
                activeTab === 'installed'
                  ? 'bg-white dark:bg-gray-700 text-indigo-600 dark:text-indigo-400 shadow-xs'
                  : 'text-gray-600 dark:text-gray-400 hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Installed ({installedCount})
            </button>
          </div>

          {/* Search bar */}
          <div className="relative max-w-sm w-full">
            <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search plugins by name, category, or features..."
              className="w-full pl-9 pr-4 py-2 bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl text-xs text-gray-900 dark:text-white placeholder-gray-400 focus:outline-hidden focus:ring-2 focus:ring-indigo-500 shadow-xs"
            />
          </div>
        </div>

        {/* Category Pills */}
        <div className="flex items-center space-x-2 overflow-x-auto pb-4 scrollbar-none">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              onClick={() => setSelectedCategory(cat)}
              className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap transition ${
                selectedCategory === cat
                  ? 'bg-indigo-600 text-white shadow-xs'
                  : 'bg-white dark:bg-gray-800 text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-750'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>

        {/* Error Alert */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400 flex items-center space-x-2 mb-6">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Plugins Grid */}
        {loading ? (
          <div className="py-20 text-center text-sm text-gray-500 dark:text-gray-400">
            Scanning local plugin registry and manifests...
          </div>
        ) : filteredPlugins.length === 0 ? (
          <div className="py-20 bg-white dark:bg-gray-800 rounded-2xl border border-gray-200 dark:border-gray-700 text-center p-8">
            <Blocks className="w-12 h-12 text-gray-300 dark:text-gray-600 mx-auto mb-3" />
            <h3 className="text-base font-bold text-gray-800 dark:text-gray-200">No plugins found</h3>
            <p className="text-xs text-gray-500 dark:text-gray-400 mt-1">
              Try adjusting your category filter or search query.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {filteredPlugins.map((plugin) => (
              <div
                key={plugin.id}
                className={`bg-white dark:bg-gray-800 rounded-2xl border transition-all duration-200 flex flex-col p-6 shadow-xs hover:shadow-md ${
                  plugin.installed
                    ? 'border-indigo-200 dark:border-indigo-800/80 ring-1 ring-indigo-500/10'
                    : 'border-gray-200 dark:border-gray-700'
                }`}
              >
                {/* Plugin Card Header */}
                <div className="flex items-start justify-between mb-4">
                  <div className="flex items-center space-x-3.5">
                    <div className="w-12 h-12 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 flex items-center justify-center">
                      {renderPluginIcon(plugin.icon)}
                    </div>
                    <div>
                      <h3 className="text-base font-bold text-gray-900 dark:text-white leading-tight">
                        {plugin.name}
                      </h3>
                      <div className="flex items-center space-x-2 mt-1">
                        <span className="text-xs text-gray-500 dark:text-gray-400">
                          by {plugin.author}
                        </span>
                        <span className="text-[10px] px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-mono">
                          v{plugin.version}
                        </span>
                      </div>
                    </div>
                  </div>

                  {plugin.installed && (
                    <span
                      className={`text-[10px] font-bold px-2 py-0.5 rounded-full border ${
                        plugin.enabled
                          ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 border-emerald-200 dark:border-emerald-800'
                          : 'bg-gray-100 text-gray-600 dark:bg-gray-700 dark:text-gray-300 border-gray-300 dark:border-gray-600'
                      }`}
                    >
                      {plugin.enabled ? 'Enabled' : 'Disabled'}
                    </span>
                  )}
                </div>

                {/* Description */}
                <p className="text-xs text-gray-600 dark:text-gray-300 line-clamp-3 mb-4 leading-relaxed flex-1">
                  {plugin.description}
                </p>

                {/* Permissions & Category Badges */}
                <div className="pt-3 border-t border-gray-100 dark:border-gray-750 mb-4 flex flex-wrap items-center gap-1.5">
                  <span className="text-[10px] px-2 py-0.5 rounded-md bg-indigo-50 text-indigo-700 dark:bg-indigo-950/50 dark:text-indigo-300 font-medium">
                    {plugin.category}
                  </span>

                  {plugin.required_permissions && plugin.required_permissions.map((perm) => (
                    <span
                      key={perm}
                      className="text-[10px] px-2 py-0.5 rounded-md bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-300 font-medium flex items-center gap-1"
                    >
                      <Shield className="w-2.5 h-2.5 text-gray-400" />
                      {perm.replace('_', ' ')}
                    </span>
                  ))}
                </div>

                {/* Action Buttons */}
                <div className="pt-2 flex items-center justify-between gap-2">
                  {!plugin.installed ? (
                    <button
                      onClick={() => handleInstallClick(plugin)}
                      className="w-full py-2 px-3 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-xl text-xs shadow-xs transition flex items-center justify-center space-x-1.5"
                    >
                      <span>Install Plugin</span>
                    </button>
                  ) : (
                    <>
                      <div className="flex items-center space-x-1">
                        {/* Launch interactive tool modal if enabled */}
                        <button
                          onClick={() => setActiveToolModal(plugin.id)}
                          disabled={!plugin.enabled}
                          className="px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 disabled:opacity-40 text-white text-xs font-semibold rounded-lg shadow-xs transition flex items-center space-x-1"
                          title="Open Interactive Tool"
                        >
                          <Play className="w-3.5 h-3.5 fill-current" />
                          <span>Launch</span>
                        </button>

                        {/* Configure Settings */}
                        <button
                          onClick={() => setSettingsModalPlugin(plugin)}
                          className="p-1.5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
                          title="Configure Settings"
                        >
                          <Settings className="w-4 h-4" />
                        </button>

                        {/* Enable/Disable Toggle */}
                        <button
                          onClick={() => handleToggle(plugin.id, plugin.enabled)}
                          className={`p-1.5 rounded-lg transition ${
                            plugin.enabled
                              ? 'text-emerald-600 hover:bg-emerald-50 dark:hover:bg-emerald-950/40'
                              : 'text-gray-400 hover:bg-gray-100 dark:hover:bg-gray-700'
                          }`}
                          title={plugin.enabled ? 'Disable Plugin' : 'Enable Plugin'}
                        >
                          <Power className="w-4 h-4" />
                        </button>
                      </div>

                      {/* Uninstall Button */}
                      <button
                        onClick={() => handleUninstall(plugin.id)}
                        className="p-1.5 text-gray-400 hover:text-red-600 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition"
                        title="Uninstall"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </main>

      {/* Interactive Tool Modals */}
      <CodeFormatterModal
        isOpen={activeToolModal === 'code-formatter'}
        onClose={() => setActiveToolModal(null)}
      />

      <MarkdownPreviewModal
        isOpen={activeToolModal === 'markdown-preview'}
        onClose={() => setActiveToolModal(null)}
      />

      <PomodoroTimerModal
        isOpen={activeToolModal === 'pomodoro-timer'}
        onClose={() => setActiveToolModal(null)}
      />

      <ProjectChecklistModal
        isOpen={activeToolModal === 'project-checklist'}
        onClose={() => setActiveToolModal(null)}
      />

      <JsonFormatterModal
        isOpen={activeToolModal === 'json-formatter'}
        onClose={() => setActiveToolModal(null)}
      />

      {/* Settings & Permissions Modals */}
      <PluginSettingsModal
        isOpen={!!settingsModalPlugin}
        onClose={() => setSettingsModalPlugin(null)}
        plugin={settingsModalPlugin}
        onSettingsUpdated={() => loadPlugins()}
      />

      <PluginPermissionsModal
        isOpen={!!permissionsModalPlugin}
        onClose={() => setPermissionsModalPlugin(null)}
        plugin={permissionsModalPlugin}
        onConfirm={() => executeInstall(permissionsModalPlugin.id)}
      />
    </div>
  );
}

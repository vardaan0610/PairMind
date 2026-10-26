import React, { useState, useEffect } from 'react';
import { X, Settings, RotateCcw, Check, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function PluginSettingsModal({ isOpen, onClose, plugin, onSettingsUpdated }) {
  const [config, setConfig] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (isOpen && plugin) {
      loadSettings();
    }
  }, [isOpen, plugin]);

  const loadSettings = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.getPluginSettings(plugin.id);
      setConfig(res.settings || plugin.config_schema || {});
    } catch {
      setConfig(plugin.config_schema || {});
    } finally {
      setLoading(false);
    }
  };

  if (!isOpen || !plugin) return null;

  const handleFieldChange = (key, value) => {
    setConfig((prev) => ({ ...prev, [key]: value }));
  };

  const handleSave = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      await api.updatePluginSettings(plugin.id, config);
      setMessage('Settings saved successfully!');
      if (onSettingsUpdated) onSettingsUpdated(plugin.id, config);
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to update settings');
    } finally {
      setSaving(false);
    }
  };

  const handleReset = async () => {
    setSaving(true);
    setError('');
    setMessage('');
    try {
      const res = await api.resetPluginSettings(plugin.id);
      setConfig(res.settings?.settings || plugin.config_schema || {});
      setMessage('Settings reset to default!');
      if (onSettingsUpdated) onSettingsUpdated(plugin.id, plugin.config_schema);
      setTimeout(() => setMessage(''), 3000);
    } catch (err) {
      setError(err.message || 'Failed to reset settings');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
              <Settings className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Configure {plugin.name}
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Adjust plugin preferences and configuration parameters</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Form Body */}
        <div className="p-6 max-h-[60vh] overflow-y-auto space-y-4 text-xs">
          {message && (
            <div className="p-2.5 rounded-lg bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 flex items-center space-x-2">
              <Check className="w-4 h-4 shrink-0" />
              <span>{message}</span>
            </div>
          )}

          {error && (
            <div className="p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-600 dark:text-red-400 flex items-center space-x-2">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          {loading ? (
            <div className="py-8 text-center text-gray-400">Loading plugin configuration...</div>
          ) : (
            Object.entries(config).map(([key, value]) => {
              if (Array.isArray(value)) return null; // Checklist items handled in interactive modal
              const label = key.replace(/_/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

              if (typeof value === 'boolean') {
                return (
                  <div key={key} className="flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700">
                    <div>
                      <span className="font-semibold text-gray-800 dark:text-gray-200 block">{label}</span>
                      <span className="text-[11px] text-gray-500 dark:text-gray-400">Toggle this plugin behavior</span>
                    </div>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={value}
                        onChange={(e) => handleFieldChange(key, e.target.checked)}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-gray-200 peer-focus:outline-hidden rounded-full peer dark:bg-gray-700 peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-gray-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all dark:border-gray-600 peer-checked:bg-indigo-600"></div>
                    </label>
                  </div>
                );
              }

              if (typeof value === 'number') {
                return (
                  <div key={key} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700">
                    <label className="font-semibold text-gray-800 dark:text-gray-200 block mb-1">{label}</label>
                    <input
                      type="number"
                      value={value}
                      onChange={(e) => handleFieldChange(key, Number(e.target.value))}
                      className="w-full px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white font-medium focus:ring-1 focus:ring-indigo-500"
                    />
                  </div>
                );
              }

              return (
                <div key={key} className="p-3 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700">
                  <label className="font-semibold text-gray-800 dark:text-gray-200 block mb-1">{label}</label>
                  <input
                    type="text"
                    value={value}
                    onChange={(e) => handleFieldChange(key, e.target.value)}
                    className="w-full px-3 py-1.5 bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-600 rounded-lg text-gray-900 dark:text-white font-medium focus:ring-1 focus:ring-indigo-500"
                  />
                </div>
              );
            })
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850 text-xs">
          <button
            onClick={handleReset}
            disabled={saving || loading}
            className="flex items-center space-x-1 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition disabled:opacity-50"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>

          <div className="flex items-center space-x-2">
            <button
              onClick={onClose}
              className="px-3 py-1.5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg font-medium transition"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving || loading}
              className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs transition disabled:opacity-50"
            >
              {saving ? 'Saving...' : 'Save Settings'}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

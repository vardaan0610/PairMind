import React, { useState } from 'react';
import { X, Braces, Copy, Check, Sparkles, Minimize2, AlertCircle, CheckCircle } from 'lucide-react';

const SAMPLE_JSON = `{
  "project": "PairMind",
  "version": "2.0.0",
  "modules": [
    "realtime_editor",
    "project_management",
    "team_analytics",
    "documentation_generator",
    "plugin_system",
    "application_settings",
    "user_works"
  ],
  "configuration": {
    "database": "sqlite",
    "realtime": true,
    "theme": "system"
  }
}`;

export default function JsonFormatterModal({ isOpen, onClose }) {
  const [jsonText, setJsonText] = useState(SAMPLE_JSON);
  const [formattedText, setFormattedText] = useState('');
  const [error, setError] = useState('');
  const [stats, setStats] = useState(null);
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleBeautify = (spaces = 2) => {
    setError('');
    try {
      const parsed = JSON.parse(jsonText);
      const res = JSON.stringify(parsed, null, spaces);
      setFormattedText(res);
      calculateStats(parsed);
    } catch (err) {
      setError(err.message || 'Invalid JSON syntax');
      setStats(null);
    }
  };

  const handleMinify = () => {
    setError('');
    try {
      const parsed = JSON.parse(jsonText);
      const res = JSON.stringify(parsed);
      setFormattedText(res);
      calculateStats(parsed);
    } catch (err) {
      setError(err.message || 'Invalid JSON syntax');
      setStats(null);
    }
  };

  const calculateStats = (obj) => {
    const isArray = Array.isArray(obj);
    const keyCount = typeof obj === 'object' && obj !== null ? Object.keys(obj).length : 0;
    const byteSize = new Blob([JSON.stringify(obj)]).size;
    setStats({
      type: isArray ? 'Array' : 'Object',
      topLevelKeys: keyCount,
      byteSize: `${byteSize} bytes`
    });
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(formattedText || jsonText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-4xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
              <Braces className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                JSON Formatter & Validator
                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-800">
                  v1.1.0
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Validate JSON payloads, beautify indentation, and minify structures</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action Toolbar */}
        <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-750 bg-white dark:bg-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => handleBeautify(2)}
              className="flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-xs transition"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Beautify (2 spaces)</span>
            </button>
            <button
              onClick={() => handleBeautify(4)}
              className="flex items-center space-x-1 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 text-indigo-700 dark:text-indigo-300 font-medium rounded-lg transition"
            >
              <span>4 spaces</span>
            </button>
            <button
              onClick={handleMinify}
              className="flex items-center space-x-1 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium rounded-lg transition"
            >
              <Minimize2 className="w-3.5 h-3.5" />
              <span>Minify</span>
            </button>
          </div>

          <div className="flex items-center space-x-3">
            {stats && (
              <span className="text-gray-500 dark:text-gray-400 flex items-center space-x-1.5">
                <CheckCircle className="w-3.5 h-3.5 text-emerald-500" />
                <span>Valid {stats.type} ({stats.topLevelKeys} keys • {stats.byteSize})</span>
              </span>
            )}
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium rounded-lg transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Result'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Dual Panels */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden min-h-[360px]">
          {/* Input */}
          <div className="flex flex-col p-4 bg-gray-50/50 dark:bg-gray-900/50">
            <div className="flex items-center justify-between pb-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              <span>Raw JSON Input</span>
              <span>{jsonText.length} chars</span>
            </div>
            <textarea
              value={jsonText}
              onChange={(e) => setJsonText(e.target.value)}
              placeholder="Paste raw JSON here..."
              className="flex-1 w-full bg-white dark:bg-gray-850 border border-gray-200 dark:border-gray-700 rounded-lg p-3 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 resize-none leading-relaxed"
            />
          </div>

          {/* Formatted Output */}
          <div className="flex flex-col p-4 bg-white dark:bg-gray-800">
            <div className="flex items-center justify-between pb-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
              <span>Formatted / Validated Output</span>
            </div>
            <textarea
              readOnly
              value={formattedText || '// Formatted or minified JSON will appear here'}
              className="flex-1 w-full bg-gray-50 dark:bg-gray-850 border border-gray-200 dark:border-gray-700 rounded-lg p-3 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-hidden resize-none leading-relaxed"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850 text-xs text-gray-500 dark:text-gray-400">
          <span>Client-side parser • Instant local syntax check</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold rounded-lg transition"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
}

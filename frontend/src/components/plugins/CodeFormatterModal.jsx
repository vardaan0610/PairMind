import React, { useState } from 'react';
import { X, Code2, Copy, Check, Sparkles, RefreshCw, AlertCircle } from 'lucide-react';
import { api } from '../../services/api';

export default function CodeFormatterModal({ isOpen, onClose, initialCode = '', initialLanguage = 'python' }) {
  const [code, setCode] = useState(initialCode || `def calculate_stats(scores):\n    total=sum(scores)\n    avg= total / len(scores)\n    return {"total":total,"average":avg}`);
  const [language, setLanguage] = useState(initialLanguage || 'python');
  const [indentSize, setIndentSize] = useState(4);
  const [trimWhitespace, setTrimWhitespace] = useState(true);
  const [ensureNewline, setEnsureNewline] = useState(true);
  const [formattedCode, setFormattedCode] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [copied, setCopied] = useState(false);

  if (!isOpen) return null;

  const handleFormat = async () => {
    setLoading(true);
    setError('');
    try {
      const res = await api.formatCode(code, language, {
        indent_size: indentSize,
        trim_trailing_whitespace: trimWhitespace,
        ensure_newline_at_eof: ensureNewline
      });
      if (res.success) {
        setFormattedCode(res.formatted_code);
      } else {
        setError(res.error || 'Formatting failed.');
      }
    } catch (err) {
      setError(err.message || 'Formatting failed');
    } finally {
      setLoading(false);
    }
  };

  const handleCopy = () => {
    const textToCopy = formattedCode || code;
    navigator.clipboard.writeText(textToCopy);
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
              <Code2 className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Code Formatter & Beautifier
                <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300 font-semibold border border-indigo-200 dark:border-indigo-800">
                  v1.2.0
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Standardize spacing, indentations, and syntax structures</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Configuration Bar */}
        <div className="px-6 py-3 border-b border-gray-100 dark:border-gray-750 bg-white dark:bg-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-4">
            <div className="flex items-center space-x-1.5">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Language:</label>
              <select
                value={language}
                onChange={(e) => setLanguage(e.target.value)}
                className="bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 text-gray-800 dark:text-gray-200 font-medium focus:ring-1 focus:ring-indigo-500"
              >
                <option value="python">Python</option>
                <option value="javascript">JavaScript</option>
                <option value="json">JSON</option>
                <option value="html">HTML</option>
                <option value="css">CSS</option>
                <option value="sql">SQL</option>
              </select>
            </div>

            <div className="flex items-center space-x-1.5">
              <label className="font-semibold text-gray-700 dark:text-gray-300">Indent:</label>
              <select
                value={indentSize}
                onChange={(e) => setIndentSize(Number(e.target.value))}
                className="bg-gray-50 dark:bg-gray-700 border border-gray-300 dark:border-gray-600 rounded-md px-2 py-1 text-gray-800 dark:text-gray-200 font-medium focus:ring-1 focus:ring-indigo-500"
              >
                <option value={2}>2 Spaces</option>
                <option value={4}>4 Spaces</option>
              </select>
            </div>

            <label className="flex items-center space-x-1.5 cursor-pointer text-gray-700 dark:text-gray-300 select-none">
              <input
                type="checkbox"
                checked={trimWhitespace}
                onChange={(e) => setTrimWhitespace(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Trim Whitespace</span>
            </label>

            <label className="flex items-center space-x-1.5 cursor-pointer text-gray-700 dark:text-gray-300 select-none">
              <input
                type="checkbox"
                checked={ensureNewline}
                onChange={(e) => setEnsureNewline(e.target.checked)}
                className="rounded text-indigo-600 focus:ring-indigo-500"
              />
              <span>Ensure EOF Newline</span>
            </label>
          </div>

          <div className="flex items-center space-x-2">
            <button
              onClick={handleFormat}
              disabled={loading}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-medium rounded-lg shadow-xs transition disabled:opacity-50"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>{loading ? 'Formatting...' : 'Format Code'}</span>
            </button>
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 font-medium rounded-lg transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied!' : 'Copy Code'}</span>
            </button>
          </div>
        </div>

        {error && (
          <div className="mx-6 mt-3 p-2.5 rounded-lg bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-xs text-red-600 dark:text-red-400 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Dual Code Panels */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden min-h-[360px]">
          {/* Input Panel */}
          <div className="flex flex-col p-4 bg-gray-50/50 dark:bg-gray-900/50">
            <div className="flex items-center justify-between pb-2 text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wider">
              <span>Input Source Code</span>
              <span>{code.split('\n').length} lines</span>
            </div>
            <textarea
              value={code}
              onChange={(e) => setCode(e.target.value)}
              placeholder="Paste raw unformatted code here..."
              className="flex-1 w-full bg-white dark:bg-gray-850 border border-gray-200 dark:border-gray-700 rounded-lg p-3 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 resize-none"
            />
          </div>

          {/* Formatted Output Panel */}
          <div className="flex flex-col p-4 bg-white dark:bg-gray-800">
            <div className="flex items-center justify-between pb-2 text-xs font-semibold text-indigo-600 dark:text-indigo-400 uppercase tracking-wider">
              <span>Formatted Result</span>
              {formattedCode && <span>{formattedCode.split('\n').length} lines</span>}
            </div>
            <textarea
              readOnly
              value={formattedCode || (loading ? 'Standardizing and aligning indentation...' : '// Formatted output will appear here after clicking "Format Code"')}
              className="flex-1 w-full bg-gray-50 dark:bg-gray-850 border border-gray-200 dark:border-gray-700 rounded-lg p-3 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-hidden resize-none"
            />
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850 text-xs text-gray-500 dark:text-gray-400">
          <span>Safe local sandboxed formatting • No remote code execution</span>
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

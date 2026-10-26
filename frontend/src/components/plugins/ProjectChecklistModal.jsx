import React, { useState } from 'react';
import { X, CheckSquare, Plus, Trash2, CheckCircle2, RotateCcw } from 'lucide-react';

const INITIAL_CHECKLIST = [
  { id: '1', text: 'All 19 backend unit tests passing cleanly (test_app.py)', done: true },
  { id: '2', text: 'Frontend production bundle builds without errors (npm run build)', done: true },
  { id: '3', text: 'Role-based access controls verified (Owner, Editor, Viewer)', done: true },
  { id: '4', text: 'No sensitive GitHub tokens or API keys exposed in responses', done: true },
  { id: '5', text: 'Monaco real-time cursor sync and WebRTC signaling validated', done: true },
  { id: '6', text: 'Documentation README and Architecture documents updated', done: false },
  { id: '7', text: 'System-wide Dark/Light theme switching verified', done: false }
];

export default function ProjectChecklistModal({ isOpen, onClose }) {
  const [items, setItems] = useState(() => {
    try {
      const saved = localStorage.getItem('pairmind_release_checklist');
      return saved ? JSON.parse(saved) : INITIAL_CHECKLIST;
    } catch {
      return INITIAL_CHECKLIST;
    }
  });
  const [newText, setNewText] = useState('');

  if (!isOpen) return null;

  const toggleItem = (id) => {
    const updated = items.map((it) => (it.id === id ? { ...it, done: !it.done } : it));
    setItems(updated);
    localStorage.setItem('pairmind_release_checklist', JSON.stringify(updated));
  };

  const addItem = (e) => {
    e.preventDefault();
    if (!newText.trim()) return;
    const newItem = { id: String(Date.now()), text: newText.trim(), done: false };
    const updated = [...items, newItem];
    setItems(updated);
    setNewText('');
    localStorage.setItem('pairmind_release_checklist', JSON.stringify(updated));
  };

  const deleteItem = (id) => {
    const updated = items.filter((it) => it.id !== id);
    setItems(updated);
    localStorage.setItem('pairmind_release_checklist', JSON.stringify(updated));
  };

  const resetChecklist = () => {
    setItems(INITIAL_CHECKLIST);
    localStorage.setItem('pairmind_release_checklist', JSON.stringify(INITIAL_CHECKLIST));
  };

  const completedCount = items.filter((it) => it.done).length;
  const progressPercent = items.length > 0 ? Math.round((completedCount / items.length) * 100) : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-lg w-full flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-emerald-100 dark:bg-emerald-900/50 text-emerald-600 dark:text-emerald-400">
              <CheckSquare className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Release Readiness Checklist
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
                  {progressPercent}%
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Software QA, testing, and deployment verification</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Progress bar */}
        <div className="px-6 py-4 bg-gray-50/50 dark:bg-gray-850/50 border-b border-gray-100 dark:border-gray-750">
          <div className="flex justify-between items-center text-xs font-semibold mb-2">
            <span className="text-gray-600 dark:text-gray-300">
              {completedCount} of {items.length} requirements met
            </span>
            <span className={progressPercent === 100 ? 'text-emerald-600 font-bold' : 'text-indigo-600'}>
              {progressPercent === 100 ? 'Ready for Deployment 🎉' : 'In Progress'}
            </span>
          </div>
          <div className="w-full h-2.5 bg-gray-200 dark:bg-gray-700 rounded-full overflow-hidden">
            <div
              className={`h-full transition-all duration-500 rounded-full ${
                progressPercent === 100 ? 'bg-emerald-500' : 'bg-indigo-600'
              }`}
              style={{ width: `${progressPercent}%` }}
            />
          </div>
        </div>

        {/* Checklist items */}
        <div className="p-6 max-h-[360px] overflow-y-auto space-y-2.5">
          {items.map((it) => (
            <div
              key={it.id}
              onClick={() => toggleItem(it.id)}
              className={`flex items-start justify-between p-3 rounded-xl border transition cursor-pointer select-none group ${
                it.done
                  ? 'bg-emerald-50/40 dark:bg-emerald-950/20 border-emerald-200/60 dark:border-emerald-800/40'
                  : 'bg-white dark:bg-gray-800 border-gray-200 dark:border-gray-700 hover:border-indigo-300 dark:hover:border-indigo-600'
              }`}
            >
              <div className="flex items-start space-x-3 pr-2">
                <input
                  type="checkbox"
                  checked={it.done}
                  onChange={() => {}}
                  className="mt-0.5 rounded text-indigo-600 focus:ring-indigo-500 cursor-pointer"
                />
                <span
                  className={`text-xs font-medium leading-relaxed ${
                    it.done
                      ? 'line-through text-gray-400 dark:text-gray-500'
                      : 'text-gray-800 dark:text-gray-200'
                  }`}
                >
                  {it.text}
                </span>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  deleteItem(it.id);
                }}
                className="opacity-0 group-hover:opacity-100 p-1 text-gray-400 hover:text-red-500 transition rounded"
              >
                <Trash2 className="w-3.5 h-3.5" />
              </button>
            </div>
          ))}

          {/* Add item form */}
          <form onSubmit={addItem} className="flex items-center space-x-2 pt-2">
            <input
              type="text"
              value={newText}
              onChange={(e) => setNewText(e.target.value)}
              placeholder="Add new release requirement..."
              className="flex-1 px-3 py-2 bg-gray-50 dark:bg-gray-750 border border-gray-200 dark:border-gray-700 rounded-lg text-xs text-gray-900 dark:text-gray-100 placeholder-gray-400 focus:outline-hidden focus:ring-1 focus:ring-indigo-500"
            />
            <button
              type="submit"
              className="px-3 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold rounded-lg transition flex items-center space-x-1"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>Add</span>
            </button>
          </form>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850 text-xs">
          <button
            onClick={resetChecklist}
            className="flex items-center space-x-1 text-gray-500 hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200 transition"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            <span>Reset Defaults</span>
          </button>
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

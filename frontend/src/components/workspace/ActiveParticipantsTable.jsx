import React from 'react';
import { Users, FileCode, Clock, Edit3, Eye, Laptop } from 'lucide-react';

export default function ActiveParticipantsTable({ activeParticipants = [] }) {
  const getActivityBadge = (activity) => {
    switch (activity) {
      case 'Editing':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-400 dark:border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 dark:bg-emerald-400 animate-pulse"></span>
            <span>Editing</span>
          </span>
        );
      case 'Viewing':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-50 text-blue-700 border-blue-200 dark:bg-blue-950/60 dark:text-blue-400 dark:border-blue-800">
            <Eye className="w-3 h-3" />
            <span>Viewing</span>
          </span>
        );
      case 'Browsing':
      case 'Browsing project':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-slate-100 text-slate-700 border-slate-200 dark:bg-slate-800 dark:text-slate-300 dark:border-slate-700">
            <Laptop className="w-3 h-3" />
            <span>Browsing</span>
          </span>
        );
      case 'Idle':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-50 text-amber-700 border-amber-200 dark:bg-amber-950/60 dark:text-amber-400 dark:border-amber-800">
            <Clock className="w-3 h-3" />
            <span>Idle</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-medium bg-gray-100 text-gray-700 dark:bg-gray-800 dark:text-gray-300">
            <span>{activity || 'Online'}</span>
          </span>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-editor-panel text-editor-text select-none overflow-hidden">
      <div className="p-3 border-b border-editor-border bg-editor-sidebar flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-editor-muted">
          <Users className="w-4 h-4 text-blue-500 dark:text-blue-400" />
          <span>Live Participant Tracking</span>
        </div>
        <span className="text-xs px-2 py-0.5 rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-mono border border-blue-200 dark:border-blue-800">
          {activeParticipants.length} Connected
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-editor-border text-editor-muted uppercase text-[10px] tracking-wider">
              <th className="pb-2 pl-2">Participant</th>
              <th className="pb-2">Current File</th>
              <th className="pb-2">Line</th>
              <th className="pb-2">Activity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-editor-border/40 font-mono">
            {activeParticipants.map((p, idx) => (
              <tr key={p.user_id || idx} className="hover:bg-editor-inactiveTab/30 transition">
                <td className="py-2.5 pl-2 font-sans font-medium text-gray-900 dark:text-gray-100">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 rounded-full bg-blue-600 text-white font-bold text-[11px] flex items-center justify-center">
                      {p.name ? p.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <span className="block text-xs truncate max-w-[100px]">{p.name}</span>
                      <span className="block text-[9px] text-gray-500 uppercase font-mono">{p.role}</span>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 text-blue-600 dark:text-blue-400 font-semibold truncate max-w-[110px]" title={p.file}>
                  {p.file || 'main.py'}
                </td>
                <td className="py-2.5 text-gray-700 dark:text-gray-300">
                  L{p.line || 1}
                </td>
                <td className="py-2.5 font-sans">
                  {getActivityBadge(p.activity)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>

        {activeParticipants.length === 0 && (
          <div className="py-12 text-center text-xs text-editor-muted">
            No active participants in room.
          </div>
        )}
      </div>
    </div>
  );
}

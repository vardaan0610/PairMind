import React from 'react';
import { Users, FileCode, Clock, Edit3, Eye, Laptop } from 'lucide-react';

export default function ActiveParticipantsTable({ activeParticipants = [] }) {
  const getActivityBadge = (activity) => {
    switch (activity) {
      case 'Editing':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-950/60 text-emerald-400 border border-emerald-800">
            <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>Editing</span>
          </span>
        );
      case 'Viewing':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-blue-950/60 text-blue-400 border border-blue-800">
            <Eye className="w-3 h-3" />
            <span>Viewing</span>
          </span>
        );
      case 'Browsing':
      case 'Browsing project':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-indigo-950/60 text-indigo-400 border border-indigo-800">
            <Laptop className="w-3 h-3" />
            <span>Browsing</span>
          </span>
        );
      case 'Idle':
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-semibold bg-amber-950/60 text-amber-400 border border-amber-800">
            <Clock className="w-3 h-3" />
            <span>Idle</span>
          </span>
        );
      default:
        return (
          <span className="inline-flex items-center space-x-1 px-2 py-0.5 rounded text-[11px] font-medium bg-gray-800 text-gray-400">
            <span>{activity || 'Online'}</span>
          </span>
        );
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-editor-panel text-gray-200 select-none overflow-hidden">
      <div className="p-3 border-b border-editor-border bg-editor-sidebar flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-gray-400">
          <Users className="w-4 h-4 text-indigo-400" />
          <span>Live Participant Tracking</span>
        </div>
        <span className="text-xs px-2 py-0.5 rounded-full bg-indigo-900/60 text-indigo-300 font-mono border border-indigo-700">
          {activeParticipants.length} Connected
        </span>
      </div>

      <div className="flex-1 overflow-y-auto p-3">
        <table className="w-full text-left border-collapse text-xs">
          <thead>
            <tr className="border-b border-editor-border text-gray-400 uppercase text-[10px] tracking-wider">
              <th className="pb-2 pl-2">Participant</th>
              <th className="pb-2">Current File</th>
              <th className="pb-2">Line</th>
              <th className="pb-2">Activity</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-editor-border/40 font-mono">
            {activeParticipants.map((p, idx) => (
              <tr key={p.user_id || idx} className="hover:bg-editor-inactiveTab/30 transition">
                <td className="py-2.5 pl-2 font-sans font-medium text-gray-200">
                  <div className="flex items-center space-x-2">
                    <div className="w-6 h-6 rounded-full bg-indigo-600/80 text-white font-bold text-[11px] flex items-center justify-center">
                      {p.name ? p.name.charAt(0).toUpperCase() : 'U'}
                    </div>
                    <div>
                      <span className="block text-xs truncate max-w-[100px]">{p.name}</span>
                      <span className="block text-[9px] text-gray-500 uppercase font-mono">{p.role}</span>
                    </div>
                  </div>
                </td>
                <td className="py-2.5 text-indigo-300 font-semibold truncate max-w-[110px]" title={p.file}>
                  {p.file || 'main.py'}
                </td>
                <td className="py-2.5 text-gray-300">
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
          <div className="py-12 text-center text-xs text-gray-500">
            No active participants in room.
          </div>
        )}
      </div>
    </div>
  );
}

import React from 'react';
import { X, ShieldAlert, CheckCircle, ShieldCheck, ArrowRight } from 'lucide-react';

const PERMISSION_DESCRIPTIONS = {
  read_files: {
    title: 'Read Project Files',
    desc: 'Allows the plugin to read source code and file contents inside your active project.'
  },
  write_files: {
    title: 'Modify Project Files',
    desc: 'Allows the plugin to save formatted code or generated files to the project repository.'
  },
  view_tasks: {
    title: 'Access Project Tasks',
    desc: 'Allows the plugin to inspect tasks and checklist progress for software release checks.'
  },
  send_messages: {
    title: 'Collaboration Notifications',
    desc: 'Allows the plugin to trigger local focus alerts or notifications.'
  }
};

export default function PluginPermissionsModal({ isOpen, onClose, plugin, onConfirm }) {
  if (!isOpen || !plugin) return null;

  const permissions = plugin.required_permissions || [];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white">
                Review Plugin Permissions
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Sandboxed local execution contract</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Permissions list */}
        <div className="p-6 space-y-4">
          <div className="text-xs text-gray-600 dark:text-gray-300">
            <strong className="text-gray-900 dark:text-white font-semibold">{plugin.name}</strong> requests the following permissions to operate inside your workspace:
          </div>

          <div className="space-y-2.5">
            {permissions.length === 0 ? (
              <div className="p-3 rounded-xl bg-gray-50 dark:bg-gray-750 text-xs text-gray-500">
                No special permissions required.
              </div>
            ) : (
              permissions.map((perm) => {
                const info = PERMISSION_DESCRIPTIONS[perm] || {
                  title: perm.replace(/_/g, ' ').toUpperCase(),
                  desc: 'Standard local plugin capability'
                };
                return (
                  <div
                    key={perm}
                    className="p-3 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 flex items-start space-x-3"
                  >
                    <CheckCircle className="w-4 h-4 text-emerald-500 mt-0.5 shrink-0" />
                    <div>
                      <h4 className="text-xs font-semibold text-gray-900 dark:text-white">{info.title}</h4>
                      <p className="text-[11px] text-gray-500 dark:text-gray-400 mt-0.5 leading-normal">{info.desc}</p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          <div className="p-3 rounded-xl bg-indigo-50/70 dark:bg-indigo-950/30 border border-indigo-100 dark:border-indigo-900/40 text-[11px] text-indigo-700 dark:text-indigo-300">
            All plugins run strictly within client browser sandboxes and do not transmit code to external third-party services.
          </div>
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-end space-x-2 bg-gray-50 dark:bg-gray-850 text-xs">
          <button
            onClick={onClose}
            className="px-3 py-1.5 text-gray-600 dark:text-gray-300 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg font-medium transition"
          >
            Cancel
          </button>
          <button
            onClick={onConfirm}
            className="px-4 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold rounded-lg shadow-xs transition flex items-center space-x-1.5"
          >
            <span>Grant & Install</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </div>
    </div>
  );
}

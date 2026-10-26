import React, { useState, useEffect } from 'react';
import {
  Users, X, Shield, ShieldCheck, Eye, Code2, Trash2,
  Check, AlertCircle, Save, CheckCircle2, Lock
} from 'lucide-react';
import { api } from '../../services/api';

const ALL_PERMISSION_KEYS = [
  { key: 'read_files', label: 'Read Project Files', desc: 'Allows viewing and browsing files' },
  { key: 'write_files', label: 'Write & Edit Code', desc: 'Allows typing and updating code in editor' },
  { key: 'create_files', label: 'Create New Files', desc: 'Allows adding new files to project' },
  { key: 'rename_files', label: 'Rename Files', desc: 'Allows changing file names and paths' },
  { key: 'delete_files', label: 'Delete Files', desc: 'Allows removing files from project' },
  { key: 'run_code', label: 'Execute Code', desc: 'Allows running programs in terminal' },
  { key: 'use_ai', label: 'Use AI Assistant', desc: 'Allows asking AI explanations and questions' },
  { key: 'send_messages', label: 'Send Chat Messages', desc: 'Allows participating in team chat' },
  { key: 'join_calls', label: 'Join Voice & Video', desc: 'Allows entering WebRTC audio/video call' },
  { key: 'push_to_github', label: 'Push to GitHub', desc: 'Allows pushing commits to GitHub repo' },
  { key: 'manage_participants', label: 'Manage Participants', desc: 'Allows altering roles and permissions' },
  { key: 'view_tasks', label: 'View Tasks & Kanban', desc: 'Allows viewing project Kanban boards and milestones' },
  { key: 'create_tasks', label: 'Create Tasks', desc: 'Allows creating new tasks in Kanban board' },
  { key: 'update_tasks', label: 'Update & Move Tasks', desc: 'Allows moving cards, modifying tasks, adding comments' },
  { key: 'manage_milestones', label: 'Manage Milestones', desc: 'Allows creating, editing, and deleting milestones' },
  { key: 'view_analytics', label: 'View Team Analytics', desc: 'Allows inspecting project metrics and charts' },
  { key: 'view_documents', label: 'View Documentation', desc: 'Allows reading project technical documentation' },
  { key: 'edit_documents', label: 'Edit Documentation', desc: 'Allows authoring, saving, and editing documents' },
  { key: 'generate_documents', label: 'Generate with AI', desc: 'Allows running AI documentation generation' }
];

const ROLE_PRESETS = {
  OWNER: {
    read_files: true, write_files: true, create_files: true, rename_files: true,
    delete_files: true, run_code: true, use_ai: true, send_messages: true,
    join_calls: true, push_to_github: true, manage_participants: true,
    view_tasks: true, create_tasks: true, update_tasks: true, manage_milestones: true,
    view_analytics: true, view_documents: true, edit_documents: true, generate_documents: true
  },
  EDITOR: {
    read_files: true, write_files: true, create_files: true, rename_files: true,
    delete_files: false, run_code: true, use_ai: true, send_messages: true,
    join_calls: true, push_to_github: false, manage_participants: false,
    view_tasks: true, create_tasks: true, update_tasks: true, manage_milestones: true,
    view_analytics: true, view_documents: true, edit_documents: true, generate_documents: true
  },
  VIEWER: {
    read_files: true, write_files: false, create_files: false, rename_files: false,
    delete_files: false, run_code: false, use_ai: true, send_messages: true,
    join_calls: true, push_to_github: false, manage_participants: false,
    view_tasks: true, create_tasks: false, update_tasks: false, manage_milestones: false,
    view_analytics: true, view_documents: true, edit_documents: false, generate_documents: false
  }
};

export default function ManageParticipantsModal({
  isOpen,
  onClose,
  roomCode,
  room,
  projectOwnerId,
  currentUserId,
  activePresence, // map of user_id -> presence object
  onPermissionsUpdated,
  onParticipantRemoved,
  onRoomUpdated
}) {
  const [participants, setParticipants] = useState([]);
  const [selectedMember, setSelectedMember] = useState(null);
  const [editingRole, setEditingRole] = useState('EDITOR');
  const [editingPermissions, setEditingPermissions] = useState({});
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [capacity, setCapacity] = useState(room?.max_participants || 10);

  useEffect(() => {
    if (room?.max_participants) {
      setCapacity(room.max_participants);
    }
  }, [room]);

  const handleCapacityChange = async (newCap) => {
    setCapacity(newCap);
    try {
      const res = await api.updateRoomCapacity(roomCode, newCap);
      if (onRoomUpdated && res.room) {
        onRoomUpdated(res.room);
      }
      setSuccessMsg(`Room capacity updated to ${newCap} participants.`);
    } catch (err) {
      setErrorMsg(err.message || 'Failed to update room capacity.');
    }
  };

  const loadParticipants = async () => {
    setLoading(true);
    try {
      const res = await api.getParticipants(roomCode);
      setParticipants(res.participants || []);
      if (res.participants?.length > 0 && !selectedMember) {
        selectParticipant(res.participants[0]);
      }
    } catch (err) {
      setErrorMsg(err.message || 'Failed to load participants');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (isOpen) {
      setSuccessMsg('');
      setErrorMsg('');
      loadParticipants();
    }
  }, [isOpen]);

  const selectParticipant = (member) => {
    setSelectedMember(member);
    setEditingRole(member.role);
    setEditingPermissions({ ...(member.permissions || ROLE_PRESETS[member.role] || ROLE_PRESETS.VIEWER) });
  };

  const handleRoleChange = (newRole) => {
    setEditingRole(newRole);
    // Apply role template defaults
    if (ROLE_PRESETS[newRole]) {
      setEditingPermissions({ ...ROLE_PRESETS[newRole] });
    }
  };

  const handleTogglePermission = (key) => {
    // Project owner cannot be restricted
    if (selectedMember?.user_id === projectOwnerId) return;
    setEditingPermissions((prev) => ({
      ...prev,
      [key]: !prev[key]
    }));
  };

  const handleSaveChanges = async () => {
    if (!selectedMember) return;
    setSaving(true);
    setErrorMsg('');
    setSuccessMsg('');

    try {
      // 1. Update role if changed
      if (editingRole !== selectedMember.role) {
        await api.updateParticipantRole(roomCode, selectedMember.id, editingRole);
      }

      // 2. Update individual permissions
      const res = await api.updateParticipantPermissions(roomCode, selectedMember.id, editingPermissions);

      setSuccessMsg(`Permissions for ${selectedMember.user_name} updated successfully!`);

      // Notify parent to broadcast via Socket.IO
      if (onPermissionsUpdated) {
        onPermissionsUpdated(selectedMember.user_id, editingRole, editingPermissions);
      }

      // Refresh list
      loadParticipants();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to save changes.');
    } finally {
      setSaving(false);
    }
  };

  const handleRemoveMember = async () => {
    if (!selectedMember) return;
    if (selectedMember.user_id === projectOwnerId) {
      alert('The project owner cannot be removed.');
      return;
    }

    if (!window.confirm(`Are you sure you want to remove ${selectedMember.user_name} from this collaboration room?`)) {
      return;
    }

    setSaving(true);
    try {
      await api.removeParticipant(roomCode, selectedMember.id);
      if (onParticipantRemoved) {
        onParticipantRemoved(selectedMember.user_id);
      }
      setSelectedMember(null);
      loadParticipants();
    } catch (err) {
      setErrorMsg(err.message || 'Failed to remove participant.');
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-4xl w-full border border-gray-200 overflow-hidden flex flex-col max-h-[85vh]">
        {/* Modal Header */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-indigo-600 text-white flex items-center justify-center">
              <Shield className="w-4 h-4" />
            </div>
            <div>
              <h2 className="text-base font-bold text-gray-900">Manage Room Participants & Access Control</h2>
              <p className="text-xs text-gray-500">
                Grant or restrict live permissions across code editing, execution, and collaboration tools
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1 rounded text-gray-400 hover:text-gray-600 hover:bg-gray-100 transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Status Alerts */}
        {successMsg && (
          <div className="px-6 py-2.5 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-800 flex items-center space-x-2">
            <CheckCircle2 className="w-4 h-4 flex-shrink-0" />
            <span>{successMsg}</span>
          </div>
        )}
        {errorMsg && (
          <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{errorMsg}</span>
          </div>
        )}

        {/* Modal Body: Left column list, Right column details */}
        <div className="flex-1 flex overflow-hidden">
          {/* Left: Participants List */}
          <div className="w-72 border-r border-gray-200 overflow-y-auto bg-gray-50/50 p-3 space-y-1.5">
            <span className="text-[11px] font-semibold text-gray-500 uppercase tracking-wider px-2">
              All Members ({participants.length})
            </span>

            {participants.map((m) => {
              const isSelected = selectedMember?.id === m.id;
              const presence = activePresence[m.user_id];
              const isOnline = Boolean(presence);

              return (
                <div
                  key={m.id}
                  onClick={() => selectParticipant(m)}
                  className={`p-2.5 rounded-lg cursor-pointer border transition text-xs ${
                    isSelected
                      ? 'bg-white border-indigo-500 shadow-2xs text-gray-900'
                      : 'border-transparent hover:bg-gray-100 text-gray-700'
                  }`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center space-x-2">
                      <div className="relative">
                        <div className="w-7 h-7 rounded-full bg-indigo-100 text-indigo-700 font-bold flex items-center justify-center text-xs">
                          {m.user_name.charAt(0).toUpperCase()}
                        </div>
                        <span
                          className={`absolute bottom-0 right-0 w-2 h-2 rounded-full border border-white ${
                            isOnline ? 'bg-emerald-500' : 'bg-gray-300'
                          }`}
                        />
                      </div>
                      <span className="font-semibold truncate max-w-[120px]">{m.user_name}</span>
                    </div>

                    <span className={`text-[10px] px-1.5 py-0.2 rounded font-semibold ${
                      m.role === 'OWNER'
                        ? 'bg-amber-100 text-amber-800'
                        : m.role === 'EDITOR'
                        ? 'bg-emerald-100 text-emerald-800'
                        : 'bg-purple-100 text-purple-800'
                    }`}>
                      {m.role}
                    </span>
                  </div>

                  <div className="mt-1 pl-9 text-[11px] text-gray-500 font-mono">
                    {presence ? (
                      <span>{presence.file} &bull; L{presence.line}</span>
                    ) : (
                      <span className="italic">Offline</span>
                    )}
                  </div>
                </div>
              );
            })}

            {/* Room Capacity Card */}
            <div className="mt-4 p-3 rounded-lg bg-indigo-50/70 border border-indigo-100 text-xs">
              <div className="flex items-center justify-between font-semibold text-indigo-950 mb-1">
                <span>Room Capacity</span>
                <span className="font-mono text-indigo-600 bg-white px-2 py-0.5 rounded border border-indigo-200">
                  {participants.length} / {capacity}
                </span>
              </div>
              <p className="text-[11px] text-gray-500 mb-2">
                Active maximum participants for this collaboration room.
              </p>
              {currentUserId === projectOwnerId && (
                <div className="flex items-center space-x-1.5">
                  <label className="text-[11px] text-gray-600 font-medium">Limit:</label>
                  <select
                    value={capacity}
                    onChange={(e) => handleCapacityChange(parseInt(e.target.value))}
                    className="flex-1 bg-white border border-gray-300 rounded px-2 py-1 text-xs text-gray-800 focus:ring-1 focus:ring-indigo-500"
                  >
                    {[2, 3, 4, 5, 6, 8, 10, 15, 20, 25, 50].map((num) => (
                      <option key={num} value={num}>
                        {num === 2 ? '2 (Pair)' : num === 4 ? '4 (Team)' : `${num} Max`}
                      </option>
                    ))}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Right: Selected Member Role & Permission Matrix */}
          <div className="flex-1 overflow-y-auto p-6 bg-white">
            {selectedMember ? (
              <div>
                {/* Header Information */}
                <div className="flex items-start justify-between pb-4 border-b border-gray-200 mb-6">
                  <div>
                    <h3 className="text-lg font-bold text-gray-900 flex items-center space-x-2">
                      <span>{selectedMember.user_name}</span>
                      {selectedMember.user_id === projectOwnerId && (
                        <span className="text-xs bg-amber-100 text-amber-800 px-2 py-0.5 rounded font-semibold">
                          Project Owner
                        </span>
                      )}
                    </h3>
                    <p className="text-xs text-gray-500">{selectedMember.user_email}</p>
                  </div>

                  {selectedMember.user_id !== projectOwnerId && (
                    <button
                      onClick={handleRemoveMember}
                      disabled={saving}
                      className="px-3 py-1.5 rounded-lg border border-red-200 text-red-600 hover:bg-red-50 text-xs font-medium flex items-center space-x-1 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                      <span>Remove from Room</span>
                    </button>
                  )}
                </div>

                {/* Role Selector */}
                <div className="mb-6">
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-2">
                    Participant Role
                  </label>
                  <div className="grid grid-cols-3 gap-3">
                    {['OWNER', 'EDITOR', 'VIEWER'].map((r) => {
                      const isOwnerCard = r === 'OWNER';
                      const isSelected = editingRole === r;
                      const isOwnerUser = selectedMember.user_id === projectOwnerId;

                      return (
                        <div
                          key={r}
                          onClick={() => {
                            if (isOwnerUser && r !== 'OWNER') return;
                            handleRoleChange(r);
                          }}
                          className={`p-3 rounded-lg border text-left cursor-pointer transition ${
                            isSelected
                              ? 'border-indigo-600 bg-indigo-50/40 ring-1 ring-indigo-600'
                              : 'border-gray-200 hover:bg-gray-50'
                          } ${isOwnerUser && r !== 'OWNER' ? 'opacity-40 cursor-not-allowed' : ''}`}
                        >
                          <div className="flex items-center justify-between">
                            <span className="text-xs font-bold text-gray-900">{r}</span>
                            {isSelected && <Check className="w-3.5 h-3.5 text-indigo-600" />}
                          </div>
                          <p className="text-[11px] text-gray-500 mt-1">
                            {r === 'OWNER' && 'Full administrative authority and all permissions.'}
                            {r === 'EDITOR' && 'Can write code, run programs, and collaborate.'}
                            {r === 'VIEWER' && 'Read-only access. Cannot edit or run code.'}
                          </p>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Individual Permission Toggles */}
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Granular Permission Toggles
                    </label>
                    <span className="text-xs text-gray-500">
                      {Object.values(editingPermissions).filter(Boolean).length} of {ALL_PERMISSION_KEYS.length} enabled
                    </span>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                    {ALL_PERMISSION_KEYS.map((p) => {
                      const isAllowed = Boolean(editingPermissions[p.key]);
                      const isOwnerUser = selectedMember.user_id === projectOwnerId;

                      return (
                        <div
                          key={p.key}
                          onClick={() => handleTogglePermission(p.key)}
                          className={`p-2.5 rounded-lg border flex items-center justify-between cursor-pointer transition select-none ${
                            isAllowed
                              ? 'bg-emerald-50/40 border-emerald-200'
                              : 'bg-gray-50/60 border-gray-200'
                          } ${isOwnerUser ? 'cursor-not-allowed opacity-75' : ''}`}
                        >
                          <div>
                            <div className="text-xs font-semibold text-gray-900 flex items-center space-x-1">
                              <span>{p.label}</span>
                              {isOwnerUser && <Lock className="w-3 h-3 text-gray-400" />}
                            </div>
                            <div className="text-[10px] text-gray-500">{p.desc}</div>
                          </div>

                          <div
                            className={`w-9 h-5 flex items-center rounded-full p-0.5 transition ${
                              isAllowed ? 'bg-indigo-600 justify-end' : 'bg-gray-300 justify-start'
                            }`}
                          >
                            <span className="w-4 h-4 rounded-full bg-white shadow-xs" />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>

                {/* Save Changes Button */}
                <div className="mt-8 pt-4 border-t border-gray-200 flex justify-end space-x-3">
                  <button
                    onClick={onClose}
                    className="px-4 py-2 text-xs font-medium text-gray-600 hover:bg-gray-100 rounded-lg"
                  >
                    Close
                  </button>
                  <button
                    onClick={handleSaveChanges}
                    disabled={saving}
                    className="px-5 py-2 text-xs font-medium text-white bg-indigo-600 hover:bg-indigo-700 rounded-lg shadow-2xs flex items-center space-x-1.5 transition disabled:opacity-50"
                  >
                    <Save className="w-3.5 h-3.5" />
                    <span>{saving ? 'Applying...' : 'Save Permissions'}</span>
                  </button>
                </div>
              </div>
            ) : (
              <div className="h-full flex items-center justify-center text-xs text-gray-400">
                Select a participant from the left to configure access control.
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

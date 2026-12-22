import React, { useState } from 'react';
import {
  FileText, FolderPlus, FilePlus, Trash2, Edit2, Check, X,
  Lock, AlertCircle, FileCode, ChevronDown, ChevronRight
} from 'lucide-react';

export default function FileExplorer({
  files,
  activeFile,
  onSelectFile,
  onCreateFile,
  onRenameFile,
  onDeleteFile,
  permissions
}) {
  const [isCreating, setIsCreating] = useState(false);
  const [newFileName, setNewFileName] = useState('');
  const [renamingFile, setRenamingFile] = useState(null);
  const [renameInput, setRenameInput] = useState('');

  const canCreate = permissions?.create_files ?? true;
  const canRename = permissions?.rename_files ?? true;
  const canDelete = permissions?.delete_files ?? false;

  const handleStartCreate = () => {
    if (!canCreate) return;
    setNewFileName('');
    setIsCreating(true);
  };

  const handleConfirmCreate = (e) => {
    e.preventDefault();
    if (!newFileName.trim()) return;
    onCreateFile(newFileName.trim());
    setIsCreating(false);
    setNewFileName('');
  };

  const handleStartRename = (e, file) => {
    e.stopPropagation();
    if (!canRename) return;
    setRenamingFile(file.file_path);
    setRenameInput(file.file_path);
  };

  const handleConfirmRename = (e) => {
    e.preventDefault();
    if (!renameInput.trim() || renameInput.trim() === renamingFile) {
      setRenamingFile(null);
      return;
    }
    onRenameFile(renamingFile, renameInput.trim());
    setRenamingFile(null);
  };

  const handleDelete = (e, filePath) => {
    e.stopPropagation();
    if (!canDelete) return;
    if (window.confirm(`Are you sure you want to delete ${filePath}?`)) {
      onDeleteFile(filePath);
    }
  };

  const getFileIcon = (filePath) => {
    const ext = filePath.split('.').pop().toLowerCase();
    switch (ext) {
      case 'py':
        return <FileCode className="w-4 h-4 text-blue-400" />;
      case 'js':
      case 'jsx':
      case 'ts':
      case 'tsx':
        return <FileCode className="w-4 h-4 text-amber-400" />;
      case 'cpp':
      case 'c':
      case 'h':
        return <FileCode className="w-4 h-4 text-emerald-400" />;
      case 'java':
        return <FileCode className="w-4 h-4 text-purple-400" />;
      case 'md':
        return <FileText className="w-4 h-4 text-gray-400" />;
      default:
        return <FileText className="w-4 h-4 text-gray-400" />;
    }
  };

  return (
    <aside className="w-60 bg-editor-sidebar border-r border-editor-border flex flex-col h-full select-none text-gray-700 dark:text-gray-300">
      {/* Sidebar Header */}
      <div className="h-10 px-3 flex items-center justify-between border-b border-editor-border text-xs font-semibold uppercase tracking-wider text-gray-500 dark:text-gray-400">
        <span className="flex items-center space-x-1.5">
          <span>Files</span>
          <span className="text-[10px] text-gray-400 dark:text-gray-500 font-mono">({files.length})</span>
        </span>

        {/* Create File Button */}
        <div className="flex items-center space-x-1">
          {canCreate ? (
            <button
              onClick={handleStartCreate}
              title="Create new file"
              className="p-1 rounded hover:bg-editor-inactiveTab text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition"
            >
              <FilePlus className="w-3.5 h-3.5" />
            </button>
          ) : (
            <span
              title="You do not have permission to create files"
              className="p-1 text-gray-400 dark:text-gray-600 cursor-not-allowed"
            >
              <Lock className="w-3 h-3" />
            </span>
          )}
        </div>
      </div>

      {/* File List */}
      <div className="flex-1 overflow-y-auto py-2">
        {/* New File Inline Form */}
        {isCreating && (
          <form onSubmit={handleConfirmCreate} className="px-3 py-1.5 flex items-center space-x-1">
            <FileCode className="w-4 h-4 text-blue-500 flex-shrink-0" />
            <input
              type="text"
              autoFocus
              value={newFileName}
              onChange={(e) => setNewFileName(e.target.value)}
              placeholder="filename.ext"
              className="w-full bg-editor-bg border border-blue-500 rounded px-1.5 py-0.5 text-xs text-gray-900 dark:text-white focus:outline-none font-mono"
            />
            <button type="submit" className="p-0.5 text-emerald-500 hover:text-emerald-400">
              <Check className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => setIsCreating(false)}
              className="p-0.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-300"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </form>
        )}

        {files.map((file) => {
          const isActive = activeFile === file.file_path;
          const isRenaming = renamingFile === file.file_path;

          return (
            <div
              key={file.id || file.file_path}
              onClick={() => onSelectFile(file.file_path)}
              className={`group flex items-center justify-between px-3 py-1.5 cursor-pointer text-xs transition ${
                isActive
                  ? 'bg-editor-bg text-gray-900 dark:text-white font-medium border-l-2 border-blue-600'
                  : 'text-gray-700 hover:bg-editor-inactiveTab/50 hover:text-gray-900 dark:text-gray-300 dark:hover:text-gray-100'
              }`}
            >
              {isRenaming ? (
                <form
                  onSubmit={handleConfirmRename}
                  onClick={(e) => e.stopPropagation()}
                  className="flex items-center space-x-1 flex-1 mr-1"
                >
                  <input
                    type="text"
                    autoFocus
                    value={renameInput}
                    onChange={(e) => setRenameInput(e.target.value)}
                    className="w-full bg-editor-bg border border-blue-500 rounded px-1 py-0.5 text-xs text-gray-900 dark:text-white font-mono focus:outline-none"
                  />
                  <button type="submit" className="p-0.5 text-emerald-400">
                    <Check className="w-3 h-3" />
                  </button>
                  <button type="button" onClick={() => setRenamingFile(null)} className="p-0.5 text-gray-400">
                    <X className="w-3 h-3" />
                  </button>
                </form>
              ) : (
                <div className="flex items-center space-x-2 truncate">
                  {getFileIcon(file.file_path)}
                  <span className="truncate font-mono">{file.file_path}</span>
                </div>
              )}

              {/* Action Buttons on Hover */}
              {!isRenaming && (
                <div className="opacity-0 group-hover:opacity-100 flex items-center space-x-1 transition">
                  {canRename && (
                    <button
                      onClick={(e) => handleStartRename(e, file)}
                      title="Rename file"
                      className="p-1 text-gray-400 hover:text-gray-900 dark:hover:text-white rounded hover:bg-editor-border"
                    >
                      <Edit2 className="w-3 h-3" />
                    </button>
                  )}
                  {canDelete && (
                    <button
                      onClick={(e) => handleDelete(e, file.file_path)}
                      title="Delete file"
                      className="p-1 text-gray-400 hover:text-red-400 rounded hover:bg-editor-border"
                    >
                      <Trash2 className="w-3 h-3" />
                    </button>
                  )}
                </div>
              )}
            </div>
          );
        })}

        {files.length === 0 && !isCreating && (
          <div className="p-4 text-center text-xs text-gray-500">
            No files available.
          </div>
        )}
      </div>
    </aside>
  );
}

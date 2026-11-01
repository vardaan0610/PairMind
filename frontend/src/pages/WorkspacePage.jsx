import React, { useState, useEffect, useRef, useCallback } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  Sparkles, MessageSquare, Users, Video, AlertCircle,
  FolderCode, Code2, Lock, ShieldAlert
} from 'lucide-react';

import { api, getStoredUser } from '../services/api';
import { getSocket, disconnectSocket } from '../services/socket';

import WorkspaceHeader from '../components/workspace/WorkspaceHeader';
import FileExplorer from '../components/workspace/FileExplorer';
import EditorArea from '../components/workspace/EditorArea';
import TerminalPanel from '../components/workspace/TerminalPanel';
import ManageParticipantsModal from '../components/workspace/ManageParticipantsModal';
import ActiveParticipantsTable from '../components/workspace/ActiveParticipantsTable';
import ChatPanel from '../components/workspace/ChatPanel';
import AIAssistantPanel from '../components/workspace/AIAssistantPanel';
import VoiceVideoPanel from '../components/workspace/VoiceVideoPanel';
import GitHubPushModal from '../components/workspace/GitHubPushModal';

export default function WorkspacePage() {
  const { roomCode } = useParams();
  const navigate = useNavigate();
  const [currentUser] = useState(() => getStoredUser());
  const currentUserRef = useRef(currentUser);
  useEffect(() => {
    currentUserRef.current = currentUser;
  }, [currentUser]);

  // Project & Room State
  const [project, setProject] = useState(null);
  const [room, setRoom] = useState(null);
  const [files, setFiles] = useState([]);
  const [activeFile, setActiveFile] = useState('main.py');
  const [openTabs, setOpenTabs] = useState(['main.py']);
  const [fileContents, setFileContents] = useState({});

  const activeFileRef = useRef(activeFile);
  useEffect(() => {
    activeFileRef.current = activeFile;
  }, [activeFile]);

  // Role & Permissions
  const [myRole, setMyRole] = useState('EDITOR');
  const [permissions, setPermissions] = useState({});
  const [permissionNotice, setPermissionNotice] = useState('');

  // Derived canWrite flag
  const canWrite = myRole !== 'VIEWER' && (permissions.write_files ?? true);
  const canRunCode = permissions.run_code ?? (myRole !== 'VIEWER');
  const canUseAI = permissions.use_ai ?? true;
  const canSendMessage = permissions.send_messages ?? true;
  const canJoinCall = permissions.join_calls ?? true;

  const canWriteRef = useRef(canWrite);
  useEffect(() => {
    canWriteRef.current = canWrite;
  }, [canWrite]);

  // Real-Time Presence & Cursors
  const [activeParticipants, setActiveParticipants] = useState([]);
  const [remoteCursors, setRemoteCursors] = useState({}); // user_id -> cursorData

  // Terminal & Execution
  const [isRunningCode, setIsRunningCode] = useState(false);
  const [terminalOutput, setTerminalOutput] = useState('');
  const [terminalError, setTerminalError] = useState('');
  const [compilationError, setCompilationError] = useState('');
  const [executionTimeMs, setExecutionTimeMs] = useState(0);
  const [timedOut, setTimedOut] = useState(false);

  // Chat State
  const [chatMessages, setChatMessages] = useState([]);

  // Right Sidebar Active Tab
  const [activeRightTab, setActiveRightTab] = useState('ai'); // 'ai', 'chat', 'presence', 'call'

  // Modals
  const [showManageModal, setShowManageModal] = useState(false);
  const [showGitHubModal, setShowGitHubModal] = useState(false);

  // Saving state
  const [isSaving, setIsSaving] = useState(false);
  const [loading, setLoading] = useState(true);
  const [pageError, setPageError] = useState('');

  const saveTimeoutRef = useRef(null);
  const socketRef = useRef(null);
  const lastCursorEmitRef = useRef({ line: null, col: null, time: 0 });

  // Load project, room and file contents from backend
  const loadWorkspaceData = async () => {
    setLoading(true);
    setPageError('');
    try {
      const roomDetails = await api.getRoomDetails(roomCode);
      setRoom(roomDetails.room);
      setProject(roomDetails.project);

      if (roomDetails.my_membership) {
        setMyRole(roomDetails.my_membership.role);
        setPermissions(roomDetails.my_membership.permissions || {});
      }

      // Load project files
      const projDetails = await api.getProject(roomDetails.project.id);
      const fetchedFiles = projDetails.files || [];
      setFiles(fetchedFiles);

      // Populate file contents dictionary
      const contents = {};
      fetchedFiles.forEach((f) => {
        contents[f.file_path] = f.content || '';
      });
      setFileContents(contents);

      if (fetchedFiles.length > 0) {
        const primary = fetchedFiles[0].file_path;
        setActiveFile(primary);
        setOpenTabs([primary]);
      }

      // Load initial chat history
      try {
        const chatRes = await api.getChatHistory(roomCode);
        setChatMessages(chatRes.messages || []);
      } catch {
        // Chat history failure is non-blocking
      }
    } catch (err) {
      setPageError(err.message || 'Failed to load workspace.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadWorkspaceData();
  }, [roomCode]);

  // Setup Socket.IO connection and event listeners
  useEffect(() => {
    if (!roomCode || loading) return;

    const socket = getSocket();
    socketRef.current = socket;

    // Join room
    socket.emit('join_collaboration_room', {
      room_code: roomCode,
      file: activeFileRef.current || 'main.py'
    });

    // Real-Time Presence Sync
    const handlePresenceSync = ({ participants }) => {
      setActiveParticipants(participants || []);
      if (participants && Array.isArray(participants)) {
        setRemoteCursors((prev) => {
          const next = { ...prev };
          const myId = currentUserRef.current?.id;
          participants.forEach((p) => {
            if (p.user_id && p.user_id !== myId) {
              next[p.user_id] = {
                user_id: p.user_id,
                name: p.name,
                user_name: p.name,
                file_path: p.file || 'main.py',
                line: p.line || 1,
                col: p.col || 1,
                selection: p.selection,
                activity: p.activity || 'Viewing',
                colorIndex: (p.user_id % 8)
              };
            }
          });
          return next;
        });
      }
    };

    // Remote Code Changes
    const handleCodeUpdate = ({ file_path, content, user_id }) => {
      setFileContents((prev) => ({
        ...prev,
        [file_path]: content
      }));
      if (user_id) {
        setActiveParticipants((prev) =>
          prev.map((p) =>
            p.user_id === user_id
              ? { ...p, file: file_path, activity: 'Editing' }
              : p
          )
        );
      }
    };

    // Remote Cursor Updates
    const handleRemoteCursor = (cursorData) => {
      const peerId = cursorData.user_id;
      const myId = currentUserRef.current?.id;
      if (!peerId || peerId === myId) return;
      const peerName = cursorData.name || cursorData.user_name || 'Collaborator';

      setRemoteCursors((prev) => ({
        ...prev,
        [peerId]: {
          ...cursorData,
          name: peerName,
          colorIndex: (peerId % 8)
        }
      }));

      // Synchronize live participants table with remote user's latest line, file, and activity
      setActiveParticipants((prev) =>
        prev.map((p) =>
          p.user_id === peerId
            ? {
                ...p,
                file: cursorData.file_path || p.file,
                line: cursorData.line ?? p.line,
                col: cursorData.col ?? p.col,
                activity: cursorData.activity || p.activity
              }
            : p
        )
      );
    };

    // Participant Left Room
    const handleUserLeft = ({ user_id }) => {
      setRemoteCursors((prev) => {
        const copy = { ...prev };
        delete copy[user_id];
        return copy;
      });
      setActiveParticipants((prev) => prev.filter((p) => p.user_id !== user_id));
    };

    // Real-Time Permission Updates from Owner
    const handlePermissionsUpdated = ({ target_user_id, role, permissions: updatedPerms }) => {
      const myId = currentUserRef.current?.id;
      if (myId && target_user_id === myId) {
        if (role) setMyRole(role);
        if (updatedPerms) setPermissions(updatedPerms);

        const noticeMsg = role === 'VIEWER'
          ? 'Your role has been changed to Viewer (Read-Only access).'
          : 'Your permissions have been updated by the project owner.';

        setPermissionNotice(noticeMsg);
        setTimeout(() => setPermissionNotice(''), 6000);
      }
    };

    // Participant Ejected / Removed
    const handleParticipantEjected = ({ removed_user_id }) => {
      const myId = currentUserRef.current?.id;
      if (myId && removed_user_id === myId) {
        alert('You have been removed from this collaboration room by the owner.');
        navigate('/dashboard');
      }
    };

    // Real-Time Chat Message
    const handleNewChatMessage = (msg) => {
      setChatMessages((prev) => [...prev, msg]);
    };

    // Real-Time File System Updates (created, renamed, deleted)
    const handleFileSystemUpdated = (data) => {
      if (data.action === 'created') {
        setFiles((prev) => {
          if (prev.some((f) => f.file_path === data.file_path)) return prev;
          return [...prev, { file_path: data.file_path, content: data.content || '' }];
        });
        setFileContents((prev) => ({ ...prev, [data.file_path]: data.content || '' }));
      } else if (data.action === 'renamed') {
        setFiles((prev) =>
          prev.map((f) => (f.file_path === data.old_path ? { ...f, file_path: data.new_path } : f))
        );
        setFileContents((prev) => {
          const copy = { ...prev };
          copy[data.new_path] = copy[data.old_path] || '';
          delete copy[data.old_path];
          return copy;
        });
        setOpenTabs((prev) =>
          prev.map((t) => (t === data.old_path ? data.new_path : t))
        );
        setActiveFile((prev) => (prev === data.old_path ? data.new_path : prev));
      } else if (data.action === 'deleted') {
        setFiles((prev) => prev.filter((f) => f.file_path !== data.file_path));
        setOpenTabs((prev) => prev.filter((t) => t !== data.file_path));
        setFileContents((prev) => {
          const copy = { ...prev };
          delete copy[data.file_path];
          return copy;
        });
      }
    };

    socket.on('presence_sync', handlePresenceSync);
    socket.on('code_update', handleCodeUpdate);
    socket.on('remote_cursor_update', handleRemoteCursor);
    socket.on('user_left', handleUserLeft);
    socket.on('permissions_updated', handlePermissionsUpdated);
    socket.on('participant_ejected', handleParticipantEjected);
    socket.on('new_chat_message', handleNewChatMessage);
    socket.on('file_system_updated', handleFileSystemUpdated);

    return () => {
      socket.emit('leave_collaboration_room', { room_code: roomCode });
      socket.off('presence_sync', handlePresenceSync);
      socket.off('code_update', handleCodeUpdate);
      socket.off('remote_cursor_update', handleRemoteCursor);
      socket.off('user_left', handleUserLeft);
      socket.off('permissions_updated', handlePermissionsUpdated);
      socket.off('participant_ejected', handleParticipantEjected);
      socket.off('new_chat_message', handleNewChatMessage);
      socket.off('file_system_updated', handleFileSystemUpdated);
    };
  }, [roomCode, loading]);

  // Editor instance and active selection refs
  const editorInstanceRef = useRef(null);
  const monacoInstanceRef = useRef(null);
  const [editorSelection, setEditorSelection] = useState({
    hasSelection: false,
    selectedText: '',
    range: null,
    startLine: null,
    endLine: null,
    lineCount: 0
  });
  const [isAIPanelExpanded, setIsAIPanelExpanded] = useState(false);

  // Handle local content change in Monaco
  const handleContentChange = useCallback((newContent) => {
    if (!canWrite) return;

    setFileContents((prev) => ({
      ...prev,
      [activeFile]: newContent
    }));

    setIsSaving(true);

    // Broadcast code change to other room participants via Socket.IO
    if (socketRef.current) {
      socketRef.current.emit('code_change', {
        file_path: activeFile,
        content: newContent
      });
    }

    // Debounce save to database/disk
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(async () => {
      try {
        if (project?.id) {
          await api.saveFileContent(project.id, activeFile, newContent);
        }
      } catch (err) {
        console.warn('Auto-save error:', err);
      } finally {
        setIsSaving(false);
      }
    }, 1200);
  }, [activeFile, canWrite, project]);

  // Apply code fix to Monaco Editor with undo support & socket synchronization
  const handleApplyAIFix = useCallback((fixedCode, targetRange = null) => {
    if (!canWrite) {
      alert("You have read-only access and cannot modify code.");
      return false;
    }

    const editor = editorInstanceRef.current;
    if (editor) {
      editor.focus();
      let editRange = targetRange;
      if (!editRange) {
        const model = editor.getModel();
        if (model) {
          editRange = model.getFullModelRange();
        }
      }

      if (editRange) {
        editor.pushUndoStop();
        editor.executeEdits('gemini-assistant', [
          {
            range: editRange,
            text: fixedCode,
            forceMoveMarkers: true
          }
        ]);
        editor.pushUndoStop();
        return true;
      }
    }

    // Fallback if editor instance isn't directly attached
    handleContentChange(fixedCode);
    return true;
  }, [canWrite, handleContentChange]);

  // Handle local cursor movement in Monaco
  const handleCursorChange = useCallback(({ lineNumber, column, selection }) => {
    const now = Date.now();
    const last = lastCursorEmitRef.current;
    const isLineChange = last.line !== lineNumber;

    // Send line change immediately; throttle sub-line column changes to 60ms
    if (isLineChange || (now - last.time > 60)) {
      lastCursorEmitRef.current = { line: lineNumber, col: column, time: now };

      if (socketRef.current) {
        socketRef.current.emit('cursor_move', {
          file_path: activeFileRef.current,
          line: lineNumber,
          col: column,
          selection,
          activity: canWriteRef.current ? 'Editing' : 'Viewing'
        });
      }

      // Keep local user's own line and activity in activeParticipants updated immediately
      const myId = currentUserRef.current?.id;
      if (myId) {
        setActiveParticipants((prev) =>
          prev.map((p) =>
            p.user_id === myId
              ? {
                  ...p,
                  file: activeFileRef.current,
                  line: lineNumber,
                  col: column,
                  activity: canWriteRef.current ? 'Editing' : 'Viewing'
                }
              : p
          )
        );
      }
    }
  }, []);

  // File selection
  const handleSelectFile = useCallback((filePath) => {
    setActiveFile(filePath);
    activeFileRef.current = filePath;
    setOpenTabs((prev) => (prev.includes(filePath) ? prev : [...prev, filePath]));

    // Broadcast cursor to new file
    if (socketRef.current) {
      socketRef.current.emit('cursor_move', {
        file_path: filePath,
        line: 1,
        col: 1,
        activity: 'Viewing'
      });
    }

    const myId = currentUserRef.current?.id;
    if (myId) {
      setActiveParticipants((prev) =>
        prev.map((p) =>
          p.user_id === myId
            ? {
                ...p,
                file: filePath,
                line: 1,
                col: 1,
                activity: 'Viewing'
              }
            : p
        )
      );
    }
  }, []);

  const handleCloseTab = (tabToClose) => {
    const remaining = openTabs.filter((t) => t !== tabToClose);
    if (remaining.length > 0) {
      setOpenTabs(remaining);
      if (activeFile === tabToClose) {
        setActiveFile(remaining[remaining.length - 1]);
      }
    }
  };

  // File Creation
  const handleCreateFile = async (newPath) => {
    try {
      const res = await api.createFile(project.id, newPath);
      setFiles((prev) => [...prev, res.file]);
      setFileContents((prev) => ({ ...prev, [newPath]: '' }));
      handleSelectFile(newPath);

      if (socketRef.current) {
        socketRef.current.emit('file_action', {
          action: 'created',
          file_path: newPath,
          content: ''
        });
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // File Renaming
  const handleRenameFile = async (oldPath, newPath) => {
    try {
      await api.renameFile(project.id, oldPath, newPath);
      setFiles((prev) =>
        prev.map((f) => (f.file_path === oldPath ? { ...f, file_path: newPath } : f))
      );
      setFileContents((prev) => {
        const copy = { ...prev };
        copy[newPath] = copy[oldPath] || '';
        delete copy[oldPath];
        return copy;
      });
      setOpenTabs((prev) =>
        prev.map((t) => (t === oldPath ? newPath : t))
      );
      if (activeFile === oldPath) setActiveFile(newPath);

      if (socketRef.current) {
        socketRef.current.emit('file_action', {
          action: 'renamed',
          old_path: oldPath,
          new_path: newPath
        });
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // File Deletion
  const handleDeleteFile = async (filePath) => {
    try {
      await api.deleteFile(project.id, filePath);
      setFiles((prev) => prev.filter((f) => f.file_path !== filePath));
      handleCloseTab(filePath);
      setFileContents((prev) => {
        const copy = { ...prev };
        delete copy[filePath];
        return copy;
      });

      if (socketRef.current) {
        socketRef.current.emit('file_action', {
          action: 'deleted',
          file_path: filePath
        });
      }
    } catch (err) {
      alert(err.message);
    }
  };

  // Code Execution Runner
  const handleRunProgram = async (stdinInput = '') => {
    if (!canRunCode || isRunningCode) return;
    setIsRunningCode(true);
    setTerminalOutput('');
    setTerminalError('');
    setCompilationError('');
    setTimedOut(false);
    setExecutionTimeMs(0);

    const currentCode = fileContents[activeFile] || '';
    const lang = project?.language || 'python';

    try {
      const res = await api.runCode(project.id, lang, currentCode, stdinInput);
      setTerminalOutput(res.output || '');
      setTerminalError(res.error || '');
      setCompilationError(res.compilation_error || '');
      setExecutionTimeMs(res.execution_time_ms || 0);
      setTimedOut(Boolean(res.timed_out));
    } catch (err) {
      setTerminalError(err.message || 'Execution error.');
    } finally {
      setIsRunningCode(false);
    }
  };

  // Send Chat Message
  const handleSendMessage = (messageText) => {
    if (!socketRef.current || !canSendMessage) return;
    socketRef.current.emit('send_chat_message', {
      message: messageText
    });
  };

  // Broadcast permission update from Owner modal
  const handleOwnerPermissionsUpdated = (targetUserId, newRole, updatedPerms) => {
    if (socketRef.current) {
      socketRef.current.emit('notify_permission_change', {
        target_user_id: targetUserId,
        role: newRole,
        permissions: updatedPerms
      });
    }
  };

  const handleOwnerParticipantRemoved = (removedUserId) => {
    if (socketRef.current) {
      socketRef.current.emit('notify_participant_removed', {
        removed_user_id: removedUserId
      });
    }
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-editor-bg text-white flex items-center justify-center">
        <div className="text-center space-y-3">
          <div className="w-10 h-10 border-2 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto" />
          <p className="text-xs font-mono text-gray-400">Loading PairMind Collaborative Workspace...</p>
        </div>
      </div>
    );
  }

  if (pageError) {
    return (
      <div className="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-4 text-center">
        <AlertCircle className="w-10 h-10 text-red-500 mb-2" />
        <h2 className="text-lg font-bold text-gray-900">Workspace Access Error</h2>
        <p className="text-xs text-gray-600 mt-1 max-w-sm">{pageError}</p>
        <button
          onClick={() => navigate('/dashboard')}
          className="mt-4 px-4 py-2 text-xs font-medium text-white bg-indigo-600 rounded-lg shadow-xs"
        >
          Return to Dashboard
        </button>
      </div>
    );
  }

  // Active presence map for modal lookup
  const presenceMap = {};
  activeParticipants.forEach((p) => {
    presenceMap[p.user_id] = p;
  });

  return (
    <div className="h-screen w-screen flex flex-col bg-editor-bg overflow-hidden">
      {/* Real-time Permission Notice Banner */}
      {permissionNotice && (
        <div className="bg-indigo-600 text-white px-4 py-2 text-xs font-semibold flex items-center justify-between shadow-md z-40 animate-slide-down">
          <div className="flex items-center space-x-2">
            <ShieldAlert className="w-4 h-4" />
            <span>{permissionNotice}</span>
          </div>
          <button onClick={() => setPermissionNotice('')} className="text-indigo-200 hover:text-white">
            &times;
          </button>
        </div>
      )}

      {/* Top Workspace Header */}
      <WorkspaceHeader
        project={project}
        room={room}
        myRole={myRole}
        permissions={permissions}
        isSaving={isSaving}
        activeParticipantsCount={activeParticipants.length}
        onOpenManageParticipants={() => setShowManageModal(true)}
        onOpenGitHubPush={() => setShowGitHubModal(true)}
      />

      {/* Main Workspace 3-Column Layout */}
      <div className="flex-1 flex overflow-hidden">
        {/* Left Column: File Explorer */}
        <FileExplorer
          files={files}
          activeFile={activeFile}
          onSelectFile={handleSelectFile}
          onCreateFile={handleCreateFile}
          onRenameFile={handleRenameFile}
          onDeleteFile={handleDeleteFile}
          permissions={permissions}
        />

        {/* Center Column: Monaco Editor + Terminal Output */}
        <div className="flex-1 flex flex-col overflow-hidden">
          <EditorArea
            openTabs={openTabs}
            activeFile={activeFile}
            fileContents={fileContents}
            onSelectTab={handleSelectFile}
            onCloseTab={handleCloseTab}
            onContentChange={handleContentChange}
            onCursorChange={handleCursorChange}
            onSelectionChange={setEditorSelection}
            onEditorReady={(editor, monaco) => {
              editorInstanceRef.current = editor;
              monacoInstanceRef.current = monaco;
            }}
            remoteCursors={remoteCursors}
            canWrite={canWrite}
            myRole={myRole}
          />

          <TerminalPanel
            onRunCode={handleRunProgram}
            isRunning={isRunningCode}
            output={terminalOutput}
            error={terminalError}
            compilationError={compilationError}
            executionTimeMs={executionTimeMs}
            timedOut={timedOut}
            onClearTerminal={() => {
              setTerminalOutput('');
              setTerminalError('');
              setCompilationError('');
            }}
            canRunCode={canRunCode}
            language={project?.language || 'python'}
            activeFile={activeFile}
            fileContents={fileContents}
          />
        </div>

        {/* Right Column: Tabbed Tools Sidebar (AI, Chat, Presence, Call) */}
        <aside className={`${isAIPanelExpanded && activeRightTab === 'ai' ? 'w-[480px]' : 'w-80'} transition-all duration-150 bg-editor-panel border-l border-editor-border flex flex-col h-full select-none`}>
          {/* Tabs Header */}
          <div className="h-10 bg-editor-sidebar border-b border-editor-border grid grid-cols-4 text-xs font-semibold">
            <button
              onClick={() => setActiveRightTab('ai')}
              className={`flex items-center justify-center space-x-1 transition border-b-2 ${
                activeRightTab === 'ai'
                  ? 'border-blue-500 text-blue-400 bg-editor-bg font-bold'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
              title="Gemini AI Assistant"
            >
              <Sparkles className="w-3.5 h-3.5 text-blue-400" />
              <span className="hidden sm:inline">AI</span>
            </button>

            <button
              onClick={() => setActiveRightTab('chat')}
              className={`flex items-center justify-center space-x-1 transition border-b-2 ${
                activeRightTab === 'chat'
                  ? 'border-indigo-500 text-indigo-400 bg-editor-bg'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
              title="Team Chat"
            >
              <MessageSquare className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Chat</span>
            </button>

            <button
              onClick={() => setActiveRightTab('presence')}
              className={`flex items-center justify-center space-x-1 transition border-b-2 ${
                activeRightTab === 'presence'
                  ? 'border-emerald-500 text-emerald-400 bg-editor-bg'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
              title="Live Cursors & Presence"
            >
              <Users className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Users</span>
            </button>

            <button
              onClick={() => setActiveRightTab('call')}
              className={`flex items-center justify-center space-x-1 transition border-b-2 ${
                activeRightTab === 'call'
                  ? 'border-rose-500 text-rose-400 bg-editor-bg'
                  : 'border-transparent text-gray-400 hover:text-gray-200'
              }`}
              title="Voice & Video Call"
            >
              <Video className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Call</span>
            </button>
          </div>

          {/* Tab Content Panels */}
          <div className="flex-1 overflow-hidden flex flex-col">
            {activeRightTab === 'ai' && (
              <AIAssistantPanel
                projectId={project?.id}
                activeFile={activeFile}
                activeCode={fileContents[activeFile] || ''}
                selectionInfo={editorSelection}
                canUseAI={canUseAI}
                canWrite={canWrite}
                terminalError={compilationError || terminalError}
                onApplyFix={handleApplyAIFix}
                isExpanded={isAIPanelExpanded}
                onToggleExpand={() => setIsAIPanelExpanded(!isAIPanelExpanded)}
              />
            )}

            {activeRightTab === 'chat' && (
              <ChatPanel
                messages={chatMessages}
                onSendMessage={handleSendMessage}
                canSendMessage={canSendMessage}
                currentUserId={currentUser?.id}
              />
            )}

            {activeRightTab === 'presence' && (
              <ActiveParticipantsTable activeParticipants={activeParticipants} />
            )}

            {activeRightTab === 'call' && (
              <VoiceVideoPanel
                roomCode={roomCode}
                canJoinCall={canJoinCall}
                currentUser={currentUser}
              />
            )}
          </div>
        </aside>
      </div>

      {/* Owner Manage Participants Modal */}
      <ManageParticipantsModal
        isOpen={showManageModal}
        onClose={() => setShowManageModal(false)}
        roomCode={roomCode}
        room={room}
        projectOwnerId={project?.owner_id}
        currentUserId={currentUser?.id}
        activePresence={presenceMap}
        onPermissionsUpdated={handleOwnerPermissionsUpdated}
        onParticipantRemoved={handleOwnerParticipantRemoved}
        onRoomUpdated={(updatedRoom) => setRoom(updatedRoom)}
      />

      {/* GitHub Push 5-Step Modal */}
      <GitHubPushModal
        isOpen={showGitHubModal}
        onClose={() => setShowGitHubModal(false)}
        project={project}
        files={files}
      />
    </div>
  );
}

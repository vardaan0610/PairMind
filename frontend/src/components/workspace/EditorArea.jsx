import React, { useRef, useEffect, useState, useMemo } from 'react';
import Editor from '@monaco-editor/react';
import {
  FileCode, X, Eye, Lock, AlertTriangle, ShieldAlert
} from 'lucide-react';
import { useSettings } from '../../context/SettingsContext';

export default function EditorArea({
  openTabs,
  activeFile,
  fileContents,
  onSelectTab,
  onCloseTab,
  onContentChange,
  onCursorChange,
  onSelectionChange,
  onEditorReady,
  remoteCursors, // map of user_id -> { name, file_path, line, col, selection, colorIndex }
  canWrite,
  myRole
}) {
  const { settings, effectiveTheme } = useSettings();
  const editorRef = useRef(null);
  const monacoRef = useRef(null);
  const decorationsRef = useRef([]);

  const currentContent = fileContents[activeFile] ?? '';

  // Determine language for Monaco based on file extension
  const getEditorLanguage = (filePath) => {
    if (!filePath) return 'plaintext';
    const ext = filePath.split('.').pop().toLowerCase();
    switch (ext) {
      case 'py': return 'python';
      case 'js':
      case 'jsx': return 'javascript';
      case 'ts':
      case 'tsx': return 'typescript';
      case 'cpp':
      case 'cc':
      case 'cxx':
      case 'hpp':
      case 'h': return 'cpp';
      case 'c': return 'c';
      case 'java': return 'java';
      case 'sql': return 'sql';
      case 'rs': return 'rust';
      case 'go': return 'go';
      case 'json': return 'json';
      case 'md': return 'markdown';
      case 'html': return 'html';
      case 'css': return 'css';
      default: return 'plaintext';
    }
  };

  const onCursorChangeRef = useRef(onCursorChange);
  const onSelectionChangeRef = useRef(onSelectionChange);

  useEffect(() => {
    onCursorChangeRef.current = onCursorChange;
  }, [onCursorChange]);

  useEffect(() => {
    onSelectionChangeRef.current = onSelectionChange;
  }, [onSelectionChange]);

  const handleEditorDidMount = (editor, monaco) => {
    editorRef.current = editor;
    monacoRef.current = monaco;

    if (onEditorReady) {
      onEditorReady(editor, monaco);
    }

    // Listen to local cursor position changes
    editor.onDidChangeCursorPosition((e) => {
      if (onCursorChangeRef.current) {
        onCursorChangeRef.current({
          lineNumber: e.position.lineNumber,
          column: e.position.column
        });
      }
    });

    // Listen to local selection changes
    editor.onDidChangeCursorSelection((e) => {
      const selection = e.selection;
      const model = editor.getModel();

      if (onCursorChangeRef.current) {
        onCursorChangeRef.current({
          lineNumber: e.selection.positionLineNumber,
          column: e.selection.positionColumn,
          selection: e.selection
        });
      }

      if (onSelectionChangeRef.current && model) {
        if (selection && !selection.isEmpty()) {
          const text = model.getValueInRange(selection);
          onSelectionChangeRef.current({
            hasSelection: Boolean(text && text.trim()),
            selectedText: text,
            range: {
              startLineNumber: selection.startLineNumber,
              startColumn: selection.startColumn,
              endLineNumber: selection.endLineNumber,
              endColumn: selection.endColumn
            },
            startLine: selection.startLineNumber,
            endLine: selection.endLineNumber,
            lineCount: Math.abs(selection.endLineNumber - selection.startLineNumber) + 1
          });
        } else {
          onSelectionChangeRef.current({
            hasSelection: false,
            selectedText: '',
            range: null,
            startLine: null,
            endLine: null,
            lineCount: 0
          });
        }
      }
    });
  };

  // Render Remote Cursors via Monaco deltaDecorations
  useEffect(() => {
    if (!editorRef.current || !monacoRef.current) return;
    const editor = editorRef.current;
    const monaco = monacoRef.current;

    const newDecorations = [];

    // Filter remote cursors for the currently active file
    Object.entries(remoteCursors).forEach(([userId, cursorData]) => {
      if (cursorData.file_path !== activeFile) return;

      const line = Math.max(1, cursorData.line || 1);
      const col = Math.max(1, cursorData.col || 1);
      const colorIdx = cursorData.colorIndex ?? (parseInt(userId, 10) % 8);
      const participantName = cursorData.name || cursorData.user_name || 'Collaborator';

      // 1. Subtle highlight on the entire line the remote user is on
      newDecorations.push({
        range: new monaco.Range(line, 1, line, 1),
        options: {
          isWholeLine: true,
          className: `remote-line-highlight line-p-${colorIdx}`
        }
      });

      // 2. Remote cursor marker and name tag at exact position
      newDecorations.push({
        range: new monaco.Range(line, col, line, col),
        options: {
          className: `remote-cursor cursor-p-${colorIdx}`,
          before: {
            content: `\u25ae ${participantName}`,
            inlineClassName: `remote-cursor-tag tag-p-${colorIdx}`
          },
          hoverMessage: {
            value: `**${participantName}** is on line ${line}`
          }
        }
      });

      // 3. Remote selection highlight if present
      if (cursorData.selection) {
        const sel = cursorData.selection;
        newDecorations.push({
          range: new monaco.Range(
            sel.startLineNumber || line,
            sel.startColumn || col,
            sel.endLineNumber || line,
            sel.endColumn || col
          ),
          options: {
            className: 'remote-selection-highlight'
          }
        });
      }
    });

    decorationsRef.current = editor.deltaDecorations(decorationsRef.current, newDecorations);
  }, [remoteCursors, activeFile]);

  const monacoTheme = effectiveTheme === 'dark' ? 'vs-dark' : 'vs';

  return (
    <div className="flex-1 flex flex-col bg-editor-bg overflow-hidden relative">
      {/* Top File Tabs */}
      <div className="h-9 bg-editor-panel border-b border-editor-border flex items-center overflow-x-auto select-none">
        {openTabs.map((tab) => {
          const isActive = activeFile === tab;
          return (
            <div
              key={tab}
              onClick={() => onSelectTab(tab)}
              className={`h-full px-3 flex items-center space-x-2 text-xs border-r border-editor-border cursor-pointer transition ${
                isActive
                  ? 'bg-editor-bg text-gray-900 dark:text-white font-medium border-t-2 border-t-blue-600'
                  : 'bg-editor-inactiveTab/70 text-gray-500 hover:bg-editor-inactiveTab hover:text-gray-800 dark:text-gray-400 dark:hover:text-gray-200'
              }`}
            >
              <FileCode className="w-3.5 h-3.5 text-blue-600 dark:text-blue-400" />
              <span className="font-mono">{tab}</span>
              {openTabs.length > 1 && (
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onCloseTab(tab);
                  }}
                  className="p-0.5 rounded-xs hover:bg-editor-border hover:text-gray-900 dark:hover:text-white text-gray-400"
                >
                  <X className="w-3 h-3" />
                </button>
              )}
            </div>
          );
        })}
      </div>

      {/* Read-Only Banner when Viewer or write restricted */}
      {!canWrite && (
        <div className="bg-amber-950/70 border-b border-amber-800/80 px-4 py-1.5 flex items-center justify-between text-xs text-amber-200 shadow-xs z-10">
          <div className="flex items-center space-x-2">
            <Lock className="w-3.5 h-3.5 text-amber-400" />
            <span className="font-medium">
              You have read-only access to this project.
            </span>
            <span className="text-amber-300/80 text-[11px] hidden sm:inline">
              (Live code changes from editors will still stream in real time)
            </span>
          </div>
          <span className="px-2 py-0.2 bg-amber-900/60 rounded text-[10px] uppercase font-mono font-bold text-amber-300 border border-amber-700">
            Read-Only
          </span>
        </div>
      )}

      {/* Monaco Editor Container */}
      <div className="flex-1 w-full h-full relative">
        <Editor
          height="100%"
          language={getEditorLanguage(activeFile)}
          value={currentContent}
          theme={monacoTheme}
          onChange={(newVal) => {
            if (canWrite && onContentChange) {
              onContentChange(newVal || '');
            }
          }}
          onMount={handleEditorDidMount}
          options={{
            readOnly: !canWrite,
            fontSize: settings.editor?.font_size || 13,
            fontFamily: settings.editor?.font_family || "'Fira Code', 'Cascadia Code', Consolas, monospace",
            minimap: { enabled: Boolean(settings.editor?.minimap ?? true) },
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: settings.editor?.tab_size || 4,
            insertSpaces: Boolean(settings.editor?.insert_spaces ?? true),
            wordWrap: settings.editor?.word_wrap || 'on',
            lineNumbers: settings.editor?.line_numbers || 'on',
            cursorStyle: settings.editor?.cursor_style || 'line',
            bracketPairColorization: { enabled: Boolean(settings.editor?.bracket_colorization ?? true) },
            renderWhitespace: 'selection',
            cursorBlinking: 'smooth',
            smoothScrolling: true,
            suggestOnTriggerCharacters: true
          }}
        />
      </div>
    </div>
  );
}

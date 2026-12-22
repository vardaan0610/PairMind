import React, { useState, useMemo } from 'react';
import {
  Play, Square, Terminal as TermIcon, Trash2, Clock,
  AlertCircle, CheckCircle2, Lock, ChevronUp, ChevronDown,
  Globe, Layout
} from 'lucide-react';

export default function TerminalPanel({
  onRunCode,
  isRunning,
  output,
  error,
  compilationError,
  executionTimeMs,
  timedOut,
  onClearTerminal,
  canRunCode,
  language,
  activeFile,
  fileContents = {}
}) {
  const [stdin, setStdin] = useState('');
  const [showStdin, setShowStdin] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeView, setActiveView] = useState('console'); // 'console' | 'preview'

  const isWebLanguage = useMemo(() => {
    const l = (language || '').toLowerCase();
    const ext = (activeFile || '').split('.').pop().toLowerCase();
    return l === 'html' || l === 'css' || ext === 'html' || ext === 'css';
  }, [language, activeFile]);

  // Construct combined HTML/CSS/JS preview
  const previewSrcDoc = useMemo(() => {
    let html = fileContents['index.html'] || fileContents[activeFile] || '<h1>Preview</h1>';
    const css = fileContents['styles.css'] || '';
    const js = fileContents['script.js'] || '';

    // If activeFile is a css file, wrap it in a demo canvas
    if (activeFile?.endsWith('.css')) {
      return `<!DOCTYPE html>
<html>
<head>
  <style>${css}</style>
</head>
<body style="font-family: sans-serif; padding: 20px;">
  <h2>CSS Preview Canvas</h2>
  <p>Your styles from <code>${activeFile}</code> are loaded into this document.</p>
</body>
</html>`;
    }

    // Inject CSS if not already linked or to override
    if (css) {
      if (html.includes('</head>')) {
        html = html.replace('</head>', `<style>${css}</style></head>`);
      } else {
        html = `<style>${css}</style>` + html;
      }
    }

    // Inject JS
    if (js) {
      if (html.includes('</body>')) {
        html = html.replace('</body>', `<script>${js}</script></body>`);
      } else {
        html = html + `<script>${js}</script>`;
      }
    }

    return html;
  }, [fileContents, activeFile]);

  const handleRun = () => {
    if (!canRunCode || isRunning) return;
    onRunCode(stdin);
  };

  return (
    <div className={`bg-editor-panel border-t border-editor-border flex flex-col transition-all ${
      isCollapsed ? 'h-9' : activeView === 'preview' ? 'h-80' : 'h-52'
    }`}>
      {/* Terminal Toolbar */}
      <div className="h-9 px-3 bg-editor-sidebar border-b border-editor-border flex items-center justify-between select-none text-xs text-gray-700 dark:text-gray-300">
        <div className="flex items-center space-x-2">
          <button
            onClick={() => setIsCollapsed(!isCollapsed)}
            className="p-1 rounded hover:bg-editor-inactiveTab text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
          >
            {isCollapsed ? <ChevronUp className="w-3.5 h-3.5" /> : <ChevronDown className="w-3.5 h-3.5" />}
          </button>
          
          <div className="flex items-center space-x-1.5 font-semibold uppercase tracking-wider text-gray-600 dark:text-gray-400">
            <TermIcon className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400" />
            <span>Terminal & Output</span>
          </div>

          <span className="text-[11px] px-1.5 py-0.2 rounded font-mono uppercase bg-editor-inactiveTab text-gray-600 dark:text-gray-400 border border-editor-border">
            {language}
          </span>

          {/* Console / Live Preview Toggle for Web projects */}
          {isWebLanguage && (
            <div className="ml-2 flex items-center bg-editor-inactiveTab rounded p-0.5 border border-editor-border">
              <button
                onClick={() => { setActiveView('console'); setIsCollapsed(false); }}
                className={`px-2 py-0.5 rounded text-[10px] font-medium transition ${
                  activeView === 'console'
                    ? 'bg-blue-600 text-white shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                }`}
              >
                Console
              </button>
              <button
                onClick={() => { setActiveView('preview'); setIsCollapsed(false); }}
                className={`px-2 py-0.5 rounded text-[10px] font-medium flex items-center space-x-1 transition ${
                  activeView === 'preview'
                    ? 'bg-emerald-600 text-white shadow-2xs'
                    : 'text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200'
                }`}
              >
                <Globe className="w-3 h-3" />
                <span>Live Web Preview</span>
              </button>
            </div>
          )}
        </div>

        <div className="flex items-center space-x-3">
          {executionTimeMs > 0 && !isRunning && (
            <span className="hidden sm:flex items-center space-x-1 text-[11px] text-gray-500 dark:text-gray-400 font-mono">
              <Clock className="w-3 h-3 text-gray-400 dark:text-gray-500" />
              <span>{executionTimeMs}ms</span>
            </span>
          )}

          {/* Stdin Toggle */}
          {activeView === 'console' && (
            <button
              onClick={() => setShowStdin(!showStdin)}
              className={`px-2 py-0.5 rounded text-[11px] font-mono border transition ${
                showStdin
                  ? 'bg-blue-50 text-blue-700 border-blue-300 dark:bg-blue-950/60 dark:text-blue-300 dark:border-blue-700'
                  : 'bg-editor-inactiveTab text-gray-600 dark:text-gray-400 border-editor-border hover:text-gray-900 dark:hover:text-white'
              }`}
            >
              Input (stdin)
            </button>
          )}

          {/* Clear Console */}
          {activeView === 'console' && (
            <button
              onClick={onClearTerminal}
              title="Clear terminal output"
              className="p-1 rounded hover:bg-editor-inactiveTab text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white transition"
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          )}

          {/* Run Code Button */}
          <button
            onClick={handleRun}
            disabled={!canRunCode || isRunning}
            title={canRunCode ? `Run ${language} program` : 'You do not have permission to run code'}
            className={`flex items-center space-x-1.5 px-3 py-1 rounded text-xs font-semibold shadow-xs transition ${
              canRunCode
                ? 'bg-emerald-600 hover:bg-emerald-500 text-white'
                : 'bg-gray-700 text-gray-400 cursor-not-allowed border border-gray-600'
            }`}
          >
            {isRunning ? (
              <>
                <span className="w-2 h-2 rounded-full bg-white animate-ping"></span>
                <span>Executing...</span>
              </>
            ) : (
              <>
                {canRunCode ? <Play className="w-3.5 h-3.5 fill-current" /> : <Lock className="w-3 h-3" />}
                <span>Run Code</span>
              </>
            )}
          </button>
        </div>
      </div>

      {/* Terminal Body */}
      {!isCollapsed && (
        <div className="flex-1 flex overflow-hidden">
          {activeView === 'preview' ? (
            <div className="flex-1 bg-white p-2 flex flex-col">
              <div className="bg-gray-100 text-gray-600 px-3 py-1 text-[11px] font-mono rounded-t border border-gray-200 flex items-center justify-between">
                <span>PairMind Browser Sandbox &bull; Real-Time Web Render</span>
                <span className="text-[10px] text-emerald-700 font-semibold bg-emerald-50 px-2 py-0.5 rounded border border-emerald-200">
                  Live Sync Active
                </span>
              </div>
              <iframe
                title="Live Web Preview"
                srcDoc={previewSrcDoc}
                className="w-full flex-1 border border-t-0 border-gray-200 rounded-b bg-white"
                sandbox="allow-scripts"
              />
            </div>
          ) : (
            <>
              {/* Stdin Drawer if open */}
              {showStdin && (
                <div className="w-56 bg-editor-sidebar border-r border-editor-border p-2 flex flex-col">
                  <span className="text-[11px] font-semibold text-gray-400 mb-1">Standard Input (stdin):</span>
                  <textarea
                    rows={4}
                    value={stdin}
                    onChange={(e) => setStdin(e.target.value)}
                    placeholder="Enter input for program..."
                    className="flex-1 bg-editor-bg border border-editor-border rounded p-1.5 text-xs text-gray-900 dark:text-white font-mono resize-none focus:outline-none focus:border-blue-500"
                  />
                </div>
              )}

              {/* Console Output */}
              <div className="flex-1 p-3 font-mono text-xs overflow-y-auto text-gray-900 dark:text-gray-100 select-text">
                {isRunning ? (
                  <div className="text-blue-600 dark:text-blue-400 animate-pulse">Running program in subprocess container...</div>
                ) : null}

                {compilationError && (
                  <div className="mb-2 p-2 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 whitespace-pre-wrap">
                    <div className="font-bold flex items-center space-x-1 text-red-600 dark:text-red-400 mb-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Compilation Error:</span>
                    </div>
                    {compilationError}
                  </div>
                )}

                {error && (
                  <div className="mb-2 p-2 rounded bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-800 text-red-700 dark:text-red-300 whitespace-pre-wrap">
                    <div className="font-bold flex items-center space-x-1 text-red-600 dark:text-red-400 mb-1">
                      <AlertCircle className="w-3.5 h-3.5" />
                      <span>Runtime Error:</span>
                    </div>
                    {error}
                  </div>
                )}

                {timedOut && (
                  <div className="mb-2 p-2 rounded bg-amber-50 dark:bg-amber-950/40 border border-amber-200 dark:border-amber-800 text-amber-800 dark:text-amber-300">
                    Program execution exceeded 7-second timeout (stopped to prevent infinite loop).
                  </div>
                )}

                {output ? (
                  <pre className="whitespace-pre-wrap text-emerald-700 dark:text-emerald-300">{output}</pre>
                ) : !isRunning && !error && !compilationError ? (
                  <span className="text-gray-500 italic">
                    Terminal ready. Click "Run Code" to compile and execute program.
                  </span>
                ) : null}
              </div>
            </>
          )}
        </div>
      )}
    </div>
  );
}

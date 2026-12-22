import React, { useState, useEffect } from 'react';
import {
  Sparkles, Bug, Zap, HelpCircle, Copy, Check, Lock,
  RefreshCw, AlertTriangle, CheckCircle2, CornerDownLeft, Eye,
  FileCode, Terminal, Maximize2, Minimize2
} from 'lucide-react';
import { api } from '../../services/api';

export default function AIAssistantPanel({
  projectId,
  activeFile,
  activeCode,
  selectionInfo, // { hasSelection, selectedText, range, startLine, endLine, lineCount }
  canUseAI = true,
  canWrite = true,
  terminalError = '',
  onApplyFix,
  isExpanded = false,
  onToggleExpand
}) {
  // Navigation tabs: 'debug' | 'improve' | 'explain'
  const [activeTab, setActiveTab] = useState('debug');

  // Assistant status
  const [aiStatus, setAiStatus] = useState(null);
  const [statusChecked, setStatusChecked] = useState(false);

  // Debug state
  const [debugErrorMessage, setDebugErrorMessage] = useState('');
  const [debugLoading, setDebugLoading] = useState(false);
  const [debugResult, setDebugResult] = useState(null);
  const [debugError, setDebugError] = useState('');
  const [debugCodeSnapshot, setDebugCodeSnapshot] = useState('');
  const [debugRangeSnapshot, setDebugRangeSnapshot] = useState(null);

  // Improve state
  const [improveFocus, setImproveFocus] = useState('All');
  const [improveLoading, setImproveLoading] = useState(false);
  const [improveResult, setImproveResult] = useState(null);
  const [improveError, setImproveError] = useState('');
  const [improveCodeSnapshot, setImproveCodeSnapshot] = useState('');
  const [improveRangeSnapshot, setImproveRangeSnapshot] = useState(null);

  // Explain state
  const [explainMode, setExplainMode] = useState('detailed'); // 'beginner' | 'detailed' | 'line_by_line'
  const [explainLoading, setExplainLoading] = useState(false);
  const [explainResult, setExplainResult] = useState(null);
  const [explainError, setExplainError] = useState('');
  const [followUpPrompt, setFollowUpPrompt] = useState('');
  const [followUpLoading, setFollowUpLoading] = useState(false);
  const [followUpHistory, setFollowUpHistory] = useState([]);

  // UI state
  const [copiedCodeKey, setCopiedCodeKey] = useState(null);
  const [reviewDiff, setReviewDiff] = useState(false);
  const [applySuccessMessage, setApplySuccessMessage] = useState('');
  const [staleWarning, setStaleWarning] = useState('');

  // Determine language for file
  const detectLanguage = (filePath) => {
    if (!filePath) return 'plaintext';
    const ext = filePath.split('.').pop().toLowerCase();
    switch (ext) {
      case 'py': return 'python';
      case 'js':
      case 'jsx': return 'javascript';
      case 'ts':
      case 'tsx': return 'typescript';
      case 'java': return 'java';
      case 'cpp':
      case 'cc':
      case 'cxx':
      case 'hpp':
      case 'h': return 'cpp';
      case 'c': return 'c';
      case 'html': return 'html';
      case 'css': return 'css';
      case 'json': return 'json';
      case 'sql': return 'sql';
      case 'rs': return 'rust';
      case 'go': return 'go';
      case 'md': return 'markdown';
      default: return 'plaintext';
    }
  };

  const currentLanguage = detectLanguage(activeFile);
  const hasActiveSelection = Boolean(selectionInfo?.hasSelection && selectionInfo?.selectedText?.trim());
  const targetCode = hasActiveSelection ? selectionInfo.selectedText : (activeCode || '');

  // Fetch AI configuration status on mount
  useEffect(() => {
    let isMounted = true;
    api.getAIStatus()
      .then((status) => {
        if (isMounted) {
          setAiStatus(status);
          setStatusChecked(true);
        }
      })
      .catch(() => {
        if (isMounted) {
          setAiStatus({ configured: false, model: 'gemini-3.8-flash' });
          setStatusChecked(true);
        }
      });
    return () => { isMounted = false; };
  }, []);

  // Copy code helper
  const handleCopyCode = (code, key) => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    setCopiedCodeKey(key);
    setTimeout(() => setCopiedCodeKey(null), 2000);
  };

  // Helper to prefill terminal error
  const handlePrefillTerminalError = () => {
    if (terminalError) {
      setDebugErrorMessage(terminalError.trim());
    }
  };

  // ----------------------------------------------------
  // DEBUG ACTION
  // ----------------------------------------------------
  const handleExecuteDebug = async () => {
    if (!canUseAI || debugLoading || !targetCode.trim()) return;
    setDebugLoading(true);
    setDebugError('');
    setApplySuccessMessage('');
    setStaleWarning('');
    setReviewDiff(false);

    const snapshot = targetCode;
    const rangeSnapshot = hasActiveSelection ? selectionInfo.range : null;
    setDebugCodeSnapshot(snapshot);
    setDebugRangeSnapshot(rangeSnapshot);

    try {
      const res = await api.debugCode(projectId, {
        code: snapshot,
        language: currentLanguage,
        errorMessage: debugErrorMessage,
        filePath: activeFile,
        isSelection: hasActiveSelection
      });

      if (!res.success) {
        setDebugError(res.error || 'Debugging request failed.');
      } else {
        setDebugResult(res);
      }
    } catch (err) {
      setDebugError(err.message || 'Failed to query Gemini AI debugger.');
    } finally {
      setDebugLoading(false);
    }
  };

  // ----------------------------------------------------
  // IMPROVE ACTION
  // ----------------------------------------------------
  const handleExecuteImprove = async () => {
    if (!canUseAI || improveLoading || !targetCode.trim()) return;
    setImproveLoading(true);
    setImproveError('');
    setApplySuccessMessage('');
    setStaleWarning('');
    setReviewDiff(false);

    const snapshot = targetCode;
    const rangeSnapshot = hasActiveSelection ? selectionInfo.range : null;
    setImproveCodeSnapshot(snapshot);
    setImproveRangeSnapshot(rangeSnapshot);

    try {
      const res = await api.improveCode(projectId, {
        code: snapshot,
        language: currentLanguage,
        focusArea: improveFocus,
        filePath: activeFile,
        isSelection: hasActiveSelection
      });

      if (!res.success) {
        setImproveError(res.error || 'Improvement request failed.');
      } else {
        setImproveResult(res);
      }
    } catch (err) {
      setImproveError(err.message || 'Failed to query Gemini AI code improvement.');
    } finally {
      setImproveLoading(false);
    }
  };

  // ----------------------------------------------------
  // EXPLAIN ACTION
  // ----------------------------------------------------
  const handleExecuteExplain = async (mode = explainMode) => {
    if (!canUseAI || explainLoading || !targetCode.trim()) return;
    setExplainLoading(true);
    setExplainError('');
    setExplainMode(mode);
    setFollowUpHistory([]);

    try {
      const res = await api.explainCode(projectId, {
        code: targetCode,
        language: currentLanguage,
        mode: mode,
        filePath: activeFile,
        isSelection: hasActiveSelection
      });

      if (!res.success) {
        setExplainError(res.error || 'Explanation request failed.');
      } else {
        setExplainResult(res);
      }
    } catch (err) {
      setExplainError(err.message || 'Failed to query Gemini AI code explainer.');
    } finally {
      setExplainLoading(false);
    }
  };

  // ----------------------------------------------------
  // FOLLOW-UP QUESTION FOR EXPLAIN
  // ----------------------------------------------------
  const handleFollowUpSubmit = async (e) => {
    e.preventDefault();
    if (!followUpPrompt.trim() || followUpLoading) return;

    const question = followUpPrompt.trim();
    setFollowUpLoading(true);
    setFollowUpPrompt('');

    try {
      const res = await api.explainCode(projectId, {
        code: targetCode,
        language: currentLanguage,
        mode: explainMode,
        followUp: question,
        previousExplanation: explainResult,
        filePath: activeFile,
        isSelection: hasActiveSelection
      });

      if (res.success) {
        setFollowUpHistory((prev) => [
          ...prev,
          {
            question,
            answer: res.overview || res.execution_flow || 'Explanation updated.',
            details: res
          }
        ]);
      } else {
        setExplainError(res.error || 'Follow-up query failed.');
      }
    } catch (err) {
      setExplainError(err.message || 'Failed to submit follow-up question.');
    } finally {
      setFollowUpLoading(false);
    }
  };

  // ----------------------------------------------------
  // APPLY FIX TO MONACO EDITOR
  // ----------------------------------------------------
  const handleApplyFixAction = (fixedCode, snapshotCode, rangeSnapshot) => {
    if (!canWrite) {
      alert('Viewers have read-only access and cannot apply code fixes.');
      return;
    }

    if (!fixedCode || !onApplyFix) return;

    // Check for collaborative conflict / stale edits
    const currentSnapshot = rangeSnapshot ? (selectionInfo?.selectedText || '') : (activeCode || '');
    if (snapshotCode && currentSnapshot.trim() !== snapshotCode.trim()) {
      setStaleWarning(
        'Warning: The file has changed since this AI suggestion was generated. Please review your code or re-analyze before applying.'
      );
      return;
    }

    setStaleWarning('');
    const success = onApplyFix(fixedCode, rangeSnapshot);
    if (success) {
      setApplySuccessMessage('Fix successfully applied to editor with undo history preserved!');
      setTimeout(() => setApplySuccessMessage(''), 4000);
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-editor-panel text-editor-text select-none overflow-hidden border-l border-editor-border font-sans">
      {/* Header Bar */}
      <div className="p-2.5 border-b border-editor-border bg-editor-sidebar flex items-center justify-between">
        <div className="flex items-center space-x-2">
          <Sparkles className="w-4 h-4 text-blue-500 dark:text-blue-400 flex-shrink-0" />
          <div className="flex flex-col">
            <div className="flex items-center space-x-2">
              <span className="text-xs font-semibold text-gray-900 dark:text-gray-200 tracking-wide">
                Gemini AI Assistant
              </span>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300 font-mono border border-blue-200 dark:border-blue-800">
                {aiStatus?.model || 'gemini-3.8-flash'}
              </span>
            </div>
          </div>
        </div>

        <div className="flex items-center space-x-1.5">
          {onToggleExpand && (
            <button
              onClick={onToggleExpand}
              className="p-1 rounded text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white hover:bg-editor-border transition"
              title={isExpanded ? 'Collapse panel width' : 'Expand panel width'}
            >
              {isExpanded ? <Minimize2 className="w-3.5 h-3.5" /> : <Maximize2 className="w-3.5 h-3.5" />}
            </button>
          )}
        </div>
      </div>

      {/* Target File & Selection Context Indicator */}
      <div className="px-3 py-1.5 bg-editor-bg border-b border-editor-border flex items-center justify-between text-[11px] text-editor-muted">
        <div className="flex items-center space-x-1.5 truncate">
          <FileCode className="w-3.5 h-3.5 text-blue-500 dark:text-blue-400 flex-shrink-0" />
          <span className="font-mono text-gray-800 dark:text-gray-300 truncate" title={activeFile}>
            {activeFile || 'No file selected'}
          </span>
          <span className="text-gray-400 dark:text-gray-500">({currentLanguage})</span>
        </div>

        <div>
          {hasActiveSelection ? (
            <span className="px-1.5 py-0.5 rounded bg-blue-50 text-blue-700 dark:bg-blue-950/80 dark:text-blue-300 text-[10px] font-mono border border-blue-200 dark:border-blue-800">
              Selection ({selectionInfo.lineCount || 1}L)
            </span>
          ) : (
            <span className="text-[10px] text-editor-muted font-mono">
              Full File
            </span>
          )}
        </div>
      </div>

      {/* Access Guard or Config Notice */}
      {!canUseAI ? (
        <div className="flex-1 p-6 flex flex-col items-center justify-center text-center text-editor-muted">
          <Lock className="w-8 h-8 text-gray-400 dark:text-gray-500 mb-2" />
          <h4 className="text-sm font-semibold text-gray-800 dark:text-gray-300">Access Restricted</h4>
          <p className="text-xs text-gray-500 mt-1 max-w-xs">
            You do not have permission to use the AI Assistant in this room.
          </p>
        </div>
      ) : statusChecked && aiStatus && !aiStatus.configured ? (
        <div className="p-3 m-3 rounded bg-gray-100 dark:bg-gray-900 border border-gray-300 dark:border-gray-700 text-xs space-y-2">
          <div className="flex items-center space-x-1.5 text-amber-600 dark:text-amber-400 font-semibold">
            <AlertTriangle className="w-4 h-4 flex-shrink-0" />
            <span>Gemini API Key Required</span>
          </div>
          <p className="text-gray-700 dark:text-gray-300 text-[11px] leading-relaxed">
            To activate Gemini code intelligence, configure your API key in <code className="px-1 py-0.5 bg-gray-200 dark:bg-black rounded font-mono text-gray-800 dark:text-gray-200">backend/.env</code>:
          </p>
          <div className="bg-gray-900 text-emerald-400 p-2 rounded font-mono text-[11px] border border-gray-800 select-all">
            GEMINI_API_KEY=your_key_here<br />
            GEMINI_MODEL=gemini-3.8-flash
          </div>
          <p className="text-gray-500 dark:text-gray-400 text-[10px]">
            Obtain a free developer key at <a href="https://aistudio.google.com/" target="_blank" rel="noreferrer" className="text-blue-500 dark:text-blue-400 hover:underline">Google AI Studio</a>.
          </p>
        </div>
      ) : null}

      {/* Three Main Tabs */}
      <div className="grid grid-cols-3 border-b border-editor-border bg-editor-sidebar text-xs font-semibold">
        <button
          onClick={() => setActiveTab('debug')}
          className={`py-2 px-1 text-center transition flex items-center justify-center space-x-1 border-b-2 ${
            activeTab === 'debug'
              ? 'border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-editor-bg font-bold'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-editor-inactiveTab/30'
          }`}
        >
          <Bug className="w-3.5 h-3.5" />
          <span>Debug</span>
        </button>

        <button
          onClick={() => setActiveTab('improve')}
          className={`py-2 px-1 text-center transition flex items-center justify-center space-x-1 border-b-2 ${
            activeTab === 'improve'
              ? 'border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-editor-bg font-bold'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-editor-inactiveTab/30'
          }`}
        >
          <Zap className="w-3.5 h-3.5" />
          <span>Improve</span>
        </button>

        <button
          onClick={() => setActiveTab('explain')}
          className={`py-2 px-1 text-center transition flex items-center justify-center space-x-1 border-b-2 ${
            activeTab === 'explain'
              ? 'border-blue-600 dark:border-blue-500 text-blue-600 dark:text-blue-400 bg-editor-bg font-bold'
              : 'border-transparent text-gray-500 dark:text-gray-400 hover:text-gray-900 dark:hover:text-gray-200 hover:bg-editor-inactiveTab/30'
          }`}
        >
          <HelpCircle className="w-3.5 h-3.5" />
          <span>Explain</span>
        </button>
      </div>

      {/* Global Success / Conflict Notification Banners */}
      {applySuccessMessage && (
        <div className="mx-3 mt-2 p-2 rounded bg-emerald-950/80 border border-emerald-800 text-emerald-300 text-xs flex items-center space-x-1.5">
          <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
          <span>{applySuccessMessage}</span>
        </div>
      )}

      {staleWarning && (
        <div className="mx-3 mt-2 p-2 rounded bg-amber-950/90 border border-amber-800 text-amber-200 text-xs flex items-start space-x-1.5">
          <AlertTriangle className="w-3.5 h-3.5 text-amber-400 mt-0.5 flex-shrink-0" />
          <div className="flex-1 text-[11px] leading-tight">
            <span>{staleWarning}</span>
            <div className="mt-1.5 flex items-center space-x-2">
              <button
                onClick={() => setStaleWarning('')}
                className="px-2 py-0.5 rounded bg-amber-900 hover:bg-amber-800 text-white text-[10px]"
              >
                Dismiss
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Tab Panels Container */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {/* ========================================================= */}
        {/* TAB 1: DEBUG CODE                                         */}
        {/* ========================================================= */}
        {activeTab === 'debug' && (
          <div className="space-y-3">
            <div>
              <div className="flex items-center justify-between mb-1">
                <label className="text-[11px] font-medium text-gray-400">
                  Compiler / Terminal Error (Optional)
                </label>
                {terminalError && (
                  <button
                    onClick={handlePrefillTerminalError}
                    className="text-[10px] text-blue-400 hover:underline flex items-center space-x-1"
                  >
                    <Terminal className="w-3 h-3" />
                    <span>Paste Terminal Error</span>
                  </button>
                )}
              </div>
              <textarea
                value={debugErrorMessage}
                onChange={(e) => setDebugErrorMessage(e.target.value)}
                placeholder="Paste compiler error, runtime exception, or stack trace..."
                rows={2}
                className="w-full bg-editor-bg border border-editor-border rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 font-mono focus:outline-none focus:border-blue-500 resize-none"
              />
            </div>

            <button
              onClick={handleExecuteDebug}
              disabled={debugLoading || !targetCode.trim()}
              className="w-full py-2 px-3 rounded bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium text-xs flex items-center justify-center space-x-2 transition disabled:opacity-50 shadow-xs"
            >
              {debugLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Gemini is analyzing bugs...</span>
                </>
              ) : (
                <>
                  <Bug className="w-3.5 h-3.5" />
                  <span>
                    {hasActiveSelection ? 'Debug Selected Code' : 'Debug Current File'}
                  </span>
                </>
              )}
            </button>

            {debugError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-800 text-red-200 text-xs">
                {debugError}
              </div>
            )}

            {debugResult && (
              <div className="space-y-3 pt-2 border-t border-editor-border">
                {/* Bug Summary */}
                <div className="p-2.5 rounded bg-editor-bg border border-editor-border space-y-1">
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                    Bug Analysis
                  </span>
                  <p className="text-xs text-gray-200 font-medium">
                    {debugResult.summary}
                  </p>
                  {debugResult.root_cause && (
                    <p className="text-[11px] text-gray-400 mt-1 leading-relaxed">
                      <strong className="text-gray-300">Root Cause:</strong> {debugResult.root_cause}
                    </p>
                  )}
                  {debugResult.problematic_lines && (
                    <div className="text-[11px] font-mono text-amber-300/90 bg-amber-950/40 p-1.5 rounded border border-amber-900/50 mt-1">
                      Problem: {debugResult.problematic_lines}
                    </div>
                  )}
                </div>

                {/* Specific Issues List */}
                {debugResult.issues && debugResult.issues.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                      Identified Issues
                    </span>
                    {debugResult.issues.map((iss, idx) => (
                      <div key={idx} className="p-2 rounded bg-editor-bg border border-editor-border text-xs space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gray-200">{iss.title}</span>
                          <span className={`text-[9px] uppercase px-1.5 py-0.2 rounded font-mono font-bold ${
                            iss.severity === 'high' ? 'bg-red-950 text-red-300 border border-red-800' :
                            iss.severity === 'medium' ? 'bg-amber-950 text-amber-300 border border-amber-800' :
                            'bg-blue-950 text-blue-300 border border-blue-800'
                          }`}>
                            {iss.severity || 'issue'}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400">{iss.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Suggested Fix Description */}
                {debugResult.suggested_fix && (
                  <div className="p-2 rounded bg-editor-bg border border-editor-border text-xs">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block mb-0.5">
                      Suggested Fix
                    </span>
                    <p className="text-[11px] text-gray-300 leading-relaxed">
                      {debugResult.suggested_fix}
                    </p>
                  </div>
                )}

                {/* Complexity info if relevant */}
                {debugResult.complexity && (debugResult.complexity.time || debugResult.complexity.space) && (
                  <div className="flex items-center space-x-3 text-[11px] font-mono text-gray-400 px-1">
                    {debugResult.complexity.time && <span>Time: <strong className="text-gray-200">{debugResult.complexity.time}</strong></span>}
                    {debugResult.complexity.space && <span>Space: <strong className="text-gray-200">{debugResult.complexity.space}</strong></span>}
                  </div>
                )}

                {/* Corrected Code Block */}
                {debugResult.code && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Corrected Code
                      </span>
                      <button
                        onClick={() => handleCopyCode(debugResult.code, 'debug-code')}
                        className="text-[11px] text-gray-400 hover:text-white flex items-center space-x-1"
                      >
                        {copiedCodeKey === 'debug-code' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="p-2.5 rounded bg-black/80 border border-editor-border font-mono text-xs text-gray-200 overflow-x-auto max-h-56 select-text whitespace-pre leading-relaxed">
                      {debugResult.code}
                    </pre>

                    {/* Action Buttons: Review Changes & Apply Fix */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => setReviewDiff(!reviewDiff)}
                        className="py-1.5 px-2.5 rounded bg-editor-sidebar hover:bg-editor-border border border-editor-border text-xs text-gray-300 flex items-center justify-center space-x-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-gray-400" />
                        <span>{reviewDiff ? 'Hide Diff' : 'Review Changes'}</span>
                      </button>

                      <button
                        onClick={() => handleApplyFixAction(debugResult.code, debugCodeSnapshot, debugRangeSnapshot)}
                        disabled={!canWrite}
                        title={!canWrite ? 'Viewers cannot apply fixes' : 'Apply fix to Monaco editor with undo support'}
                        className="py-1.5 px-2.5 rounded bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium text-xs flex items-center justify-center space-x-1.5 transition disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Apply Fix</span>
                      </button>
                    </div>

                    {reviewDiff && (
                      <div className="p-2 bg-editor-bg border border-editor-border rounded space-y-1.5 text-xs">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                          Before vs After Comparison
                        </span>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                          <div className="p-1.5 rounded bg-red-950/30 border border-red-900/40 text-red-300 overflow-x-auto max-h-40 whitespace-pre">
                            <strong className="block text-red-400 mb-1 border-b border-red-900 pb-0.5">Original</strong>
                            {debugCodeSnapshot || 'Original code'}
                          </div>
                          <div className="p-1.5 rounded bg-emerald-950/30 border border-emerald-900/40 text-emerald-300 overflow-x-auto max-h-40 whitespace-pre">
                            <strong className="block text-emerald-400 mb-1 border-b border-emerald-900 pb-0.5">Corrected</strong>
                            {debugResult.code}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 2: IMPROVE CODE                                       */}
        {/* ========================================================= */}
        {activeTab === 'improve' && (
          <div className="space-y-3">
            <div>
              <label className="text-[11px] font-medium text-gray-400 block mb-1.5">
                Improvement Focus Area
              </label>
              <div className="grid grid-cols-3 gap-1 text-[11px]">
                {['All', 'Performance', 'Readability', 'Maintainability', 'Edge Cases', 'Architecture'].map((focus) => (
                  <button
                    key={focus}
                    onClick={() => setImproveFocus(focus)}
                    className={`py-1 px-1.5 rounded text-center border transition ${
                      improveFocus === focus
                        ? 'bg-blue-600 text-white border-blue-500 font-semibold'
                        : 'bg-editor-sidebar text-gray-400 border-editor-border hover:bg-editor-inactiveTab hover:text-gray-200'
                    }`}
                  >
                    {focus}
                  </button>
                ))}
              </div>
            </div>

            <button
              onClick={handleExecuteImprove}
              disabled={improveLoading || !targetCode.trim()}
              className="w-full py-2 px-3 rounded bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium text-xs flex items-center justify-center space-x-2 transition disabled:opacity-50 shadow-xs"
            >
              {improveLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Gemini is analyzing optimizations...</span>
                </>
              ) : (
                <>
                  <Zap className="w-3.5 h-3.5" />
                  <span>
                    {hasActiveSelection ? 'Improve Selected Code' : 'Improve Current File'}
                  </span>
                </>
              )}
            </button>

            {improveError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-800 text-red-200 text-xs">
                {improveError}
              </div>
            )}

            {improveResult && (
              <div className="space-y-3 pt-2 border-t border-editor-border">
                {/* Summary */}
                <div className="p-2.5 rounded bg-editor-bg border border-editor-border">
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block mb-1">
                    Improvement Summary
                  </span>
                  <p className="text-xs text-gray-200 leading-relaxed font-medium">
                    {improveResult.summary}
                  </p>
                </div>

                {/* Identified Problems */}
                {improveResult.problems && improveResult.problems.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                      Issues & Inefficiencies
                    </span>
                    {improveResult.problems.map((prob, idx) => (
                      <div key={idx} className="p-2 rounded bg-editor-bg border border-editor-border text-xs space-y-0.5">
                        <div className="flex items-center justify-between">
                          <span className="font-semibold text-gray-200">{prob.title}</span>
                          <span className="text-[9px] uppercase px-1.5 py-0.2 rounded font-mono font-bold bg-amber-950 text-amber-300 border border-amber-800">
                            {prob.category || 'optimization'}
                          </span>
                        </div>
                        <p className="text-[11px] text-gray-400">{prob.description}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Recommended Improvements */}
                {improveResult.improvements && improveResult.improvements.length > 0 && (
                  <div className="space-y-1.5">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                      Recommended Solutions
                    </span>
                    {improveResult.improvements.map((imp, idx) => (
                      <div key={idx} className="p-2 rounded bg-editor-bg border border-editor-border text-xs space-y-1">
                        <span className="font-semibold text-gray-200 block">{imp.title}</span>
                        {imp.benefit && (
                          <p className="text-[11px] text-emerald-300/90 leading-tight">
                            <strong>Benefit:</strong> {imp.benefit}
                          </p>
                        )}
                        {imp.details && (
                          <p className="text-[11px] text-gray-400 leading-tight">{imp.details}</p>
                        )}
                      </div>
                    ))}
                  </div>
                )}

                {/* Complexity Comparison */}
                {improveResult.complexity && (
                  <div className="p-2 rounded bg-editor-bg border border-editor-border text-[11px] font-mono grid grid-cols-2 gap-2">
                    <div>
                      <span className="text-gray-500 block text-[10px]">TIME COMPLEXITY</span>
                      <span className="text-gray-300">
                        {improveResult.complexity.time_before || 'O(n)'} <span className="text-blue-400">→</span> <strong className="text-emerald-400">{improveResult.complexity.time_after || 'O(1)'}</strong>
                      </span>
                    </div>
                    <div>
                      <span className="text-gray-500 block text-[10px]">SPACE COMPLEXITY</span>
                      <span className="text-gray-300">
                        {improveResult.complexity.space_before || 'O(1)'} <span className="text-blue-400">→</span> <strong className="text-emerald-400">{improveResult.complexity.space_after || 'O(1)'}</strong>
                      </span>
                    </div>
                  </div>
                )}

                {/* Improved Code Block */}
                {improveResult.code && (
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-[10px] uppercase font-bold text-gray-400 tracking-wider">
                        Improved Code
                      </span>
                      <button
                        onClick={() => handleCopyCode(improveResult.code, 'improve-code')}
                        className="text-[11px] text-gray-400 hover:text-white flex items-center space-x-1"
                      >
                        {copiedCodeKey === 'improve-code' ? (
                          <>
                            <Check className="w-3 h-3 text-emerald-400" />
                            <span className="text-emerald-400">Copied</span>
                          </>
                        ) : (
                          <>
                            <Copy className="w-3 h-3" />
                            <span>Copy</span>
                          </>
                        )}
                      </button>
                    </div>

                    <pre className="p-2.5 rounded bg-black/80 border border-editor-border font-mono text-xs text-gray-200 overflow-x-auto max-h-56 select-text whitespace-pre leading-relaxed">
                      {improveResult.code}
                    </pre>

                    {/* Action Buttons: Review Changes & Apply Fix */}
                    <div className="grid grid-cols-2 gap-2 pt-1">
                      <button
                        onClick={() => setReviewDiff(!reviewDiff)}
                        className="py-1.5 px-2.5 rounded bg-editor-sidebar hover:bg-editor-border border border-editor-border text-xs text-gray-300 flex items-center justify-center space-x-1.5 transition"
                      >
                        <Eye className="w-3.5 h-3.5 text-gray-400" />
                        <span>{reviewDiff ? 'Hide Diff' : 'Review Changes'}</span>
                      </button>

                      <button
                        onClick={() => handleApplyFixAction(improveResult.code, improveCodeSnapshot, improveRangeSnapshot)}
                        disabled={!canWrite}
                        title={!canWrite ? 'Viewers cannot apply fixes' : 'Apply improved code to Monaco editor'}
                        className="py-1.5 px-2.5 rounded bg-emerald-600 hover:bg-emerald-700 active:bg-emerald-800 text-white font-medium text-xs flex items-center justify-center space-x-1.5 transition disabled:opacity-40"
                      >
                        <CheckCircle2 className="w-3.5 h-3.5" />
                        <span>Apply Fix</span>
                      </button>
                    </div>

                    {reviewDiff && (
                      <div className="p-2 bg-editor-bg border border-editor-border rounded space-y-1.5 text-xs">
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-wider block">
                          Before vs After Comparison
                        </span>
                        <div className="grid grid-cols-2 gap-1.5 text-[10px] font-mono">
                          <div className="p-1.5 rounded bg-red-950/30 border border-red-900/40 text-red-300 overflow-x-auto max-h-40 whitespace-pre">
                            <strong className="block text-red-400 mb-1 border-b border-red-900 pb-0.5">Before</strong>
                            {improveCodeSnapshot || 'Current code'}
                          </div>
                          <div className="p-1.5 rounded bg-emerald-950/30 border border-emerald-900/40 text-emerald-300 overflow-x-auto max-h-40 whitespace-pre">
                            <strong className="block text-emerald-400 mb-1 border-b border-emerald-900 pb-0.5">Improved</strong>
                            {improveResult.code}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ========================================================= */}
        {/* TAB 3: EXPLAIN CODE                                       */}
        {/* ========================================================= */}
        {activeTab === 'explain' && (
          <div className="space-y-3">
            {/* Mode Selector */}
            <div>
              <label className="text-[11px] font-medium text-gray-400 block mb-1.5">
                Explanation Mode
              </label>
              <div className="grid grid-cols-3 gap-1 text-xs">
                <button
                  onClick={() => setExplainMode('beginner')}
                  className={`py-1.5 px-2 rounded text-center border transition ${
                    explainMode === 'beginner'
                      ? 'bg-blue-600 text-white border-blue-500 font-semibold'
                      : 'bg-editor-sidebar text-gray-400 border-editor-border hover:bg-editor-inactiveTab hover:text-gray-200'
                  }`}
                >
                  Beginner
                </button>
                <button
                  onClick={() => setExplainMode('detailed')}
                  className={`py-1.5 px-2 rounded text-center border transition ${
                    explainMode === 'detailed'
                      ? 'bg-blue-600 text-white border-blue-500 font-semibold'
                      : 'bg-editor-sidebar text-gray-400 border-editor-border hover:bg-editor-inactiveTab hover:text-gray-200'
                  }`}
                >
                  Detailed
                </button>
                <button
                  onClick={() => setExplainMode('line_by_line')}
                  className={`py-1.5 px-2 rounded text-center border transition ${
                    explainMode === 'line_by_line'
                      ? 'bg-blue-600 text-white border-blue-500 font-semibold'
                      : 'bg-editor-sidebar text-gray-400 border-editor-border hover:bg-editor-inactiveTab hover:text-gray-200'
                  }`}
                >
                  Line by Line
                </button>
              </div>
            </div>

            <button
              onClick={() => handleExecuteExplain(explainMode)}
              disabled={explainLoading || !targetCode.trim()}
              className="w-full py-2 px-3 rounded bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white font-medium text-xs flex items-center justify-center space-x-2 transition disabled:opacity-50 shadow-xs"
            >
              {explainLoading ? (
                <>
                  <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                  <span>Gemini is generating explanation...</span>
                </>
              ) : (
                <>
                  <HelpCircle className="w-3.5 h-3.5" />
                  <span>
                    {hasActiveSelection ? 'Explain Selected Code' : 'Explain Current File'}
                  </span>
                </>
              )}
            </button>

            {explainError && (
              <div className="p-2.5 rounded bg-red-950/60 border border-red-800 text-red-200 text-xs">
                {explainError}
              </div>
            )}

            {explainResult && (
              <div className="space-y-3 pt-2 border-t border-editor-border">
                {/* Overview & Rationale */}
                <div className="p-2.5 rounded bg-editor-bg border border-editor-border space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                    Overview
                  </span>
                  <p className="text-xs text-gray-200 leading-relaxed">
                    {explainResult.overview}
                  </p>
                  {explainResult.rationale && (
                    <p className="text-[11px] text-gray-400 leading-relaxed pt-1 border-t border-editor-border/60">
                      <strong className="text-gray-300">Rationale:</strong> {explainResult.rationale}
                    </p>
                  )}
                </div>

                {/* Execution Flow */}
                {explainResult.execution_flow && (
                  <div className="p-2.5 rounded bg-editor-bg border border-editor-border space-y-1">
                    <span className="text-[10px] uppercase font-bold text-blue-400 tracking-wider block">
                      Execution Flow
                    </span>
                    <p className="text-[11px] text-gray-300 leading-relaxed">
                      {explainResult.execution_flow}
                    </p>
                  </div>
                )}

                {/* Key Components */}
                {explainResult.key_components && explainResult.key_components.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                      Key Variables & Functions
                    </span>
                    <div className="space-y-1">
                      {explainResult.key_components.map((comp, idx) => (
                        <div key={idx} className="p-1.5 rounded bg-editor-bg border border-editor-border text-[11px] flex flex-col">
                          <code className="text-blue-300 font-mono font-semibold">{comp.name}</code>
                          <span className="text-gray-400 text-[10px] mt-0.5">{comp.role}</span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Programming Concepts */}
                {explainResult.programming_concepts && explainResult.programming_concepts.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                      Core Concepts
                    </span>
                    <div className="flex flex-wrap gap-1">
                      {explainResult.programming_concepts.map((concept, idx) => (
                        <span key={idx} className="px-2 py-0.5 rounded bg-editor-sidebar text-gray-300 text-[10px] border border-editor-border font-mono">
                          {concept}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {/* Example Walkthrough */}
                {explainResult.example_walkthrough && (
                  <div className="p-2.5 rounded bg-editor-bg border border-editor-border space-y-1">
                    <span className="text-[10px] uppercase font-bold text-emerald-400 tracking-wider block">
                      Example Walkthrough
                    </span>
                    <p className="text-[11px] text-gray-300 leading-relaxed font-mono whitespace-pre-wrap">
                      {explainResult.example_walkthrough}
                    </p>
                  </div>
                )}

                {/* Line by line breakdown if present */}
                {explainResult.line_by_line && explainResult.line_by_line.length > 0 && (
                  <div className="space-y-1">
                    <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                      Line-By-Line Breakdown
                    </span>
                    <div className="space-y-1 max-h-64 overflow-y-auto">
                      {explainResult.line_by_line.map((lbl, idx) => (
                        <div key={idx} className="p-1.5 rounded bg-editor-bg border border-editor-border text-[11px] space-y-0.5">
                          <div className="flex items-center space-x-1 font-mono text-[10px] text-blue-400">
                            <span>Line {lbl.line_number || idx + 1}:</span>
                            <code className="text-gray-200 truncate">{lbl.code}</code>
                          </div>
                          <p className="text-gray-400 text-[10px] leading-relaxed">{lbl.explanation}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Complexity */}
                {explainResult.complexity && (
                  <div className="flex items-center space-x-4 text-[11px] font-mono text-gray-400 px-1">
                    {explainResult.complexity.time && <span>Time: <strong className="text-gray-200">{explainResult.complexity.time}</strong></span>}
                    {explainResult.complexity.space && <span>Space: <strong className="text-gray-200">{explainResult.complexity.space}</strong></span>}
                  </div>
                )}

                {/* Follow-Up Questions History */}
                {followUpHistory.length > 0 && (
                  <div className="space-y-2 pt-2 border-t border-editor-border">
                    <span className="text-[10px] uppercase font-bold text-blue-400 tracking-wider block">
                      Follow-up Q&A
                    </span>
                    {followUpHistory.map((item, idx) => (
                      <div key={idx} className="p-2 rounded bg-editor-bg border border-editor-border space-y-1 text-xs">
                        <p className="font-semibold text-gray-200">Q: {item.question}</p>
                        <p className="text-[11px] text-gray-400 leading-relaxed whitespace-pre-wrap">{item.answer}</p>
                      </div>
                    ))}
                  </div>
                )}

                {/* Follow-Up Question Input */}
                <form onSubmit={handleFollowUpSubmit} className="pt-2 border-t border-editor-border space-y-1.5">
                  <span className="text-[10px] uppercase font-bold text-gray-500 tracking-wider block">
                    Ask Follow-up Question
                  </span>
                  <div className="flex items-center space-x-1.5">
                    <input
                      type="text"
                      value={followUpPrompt}
                      onChange={(e) => setFollowUpPrompt(e.target.value)}
                      placeholder="e.g. What happens if input is negative?"
                      className="flex-1 bg-editor-bg border border-editor-border rounded px-2.5 py-1.5 text-xs text-white placeholder-gray-500 focus:outline-none focus:border-blue-500"
                    />
                    <button
                      type="submit"
                      disabled={followUpLoading || !followUpPrompt.trim()}
                      className="p-1.5 bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded disabled:opacity-40 transition"
                      title="Send follow-up question"
                    >
                      {followUpLoading ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <CornerDownLeft className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </form>
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}

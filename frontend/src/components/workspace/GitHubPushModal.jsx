import React, { useState, useEffect } from 'react';
import {
  X, CheckCircle2, AlertCircle, ArrowRight, ExternalLink,
  FolderGit2, Plus, RefreshCw, Lock, FileCode, Check
} from 'lucide-react';
import GitHubIcon from '../GitHubIcon';
import { api } from '../../services/api';

export default function GitHubPushModal({
  isOpen,
  onClose,
  project,
  files = []
}) {
  const [step, setStep] = useState(1); // 1: Check Auth, 2: Select/Create Repo, 3: Review Files & Confirm, 4: Success
  const [ghStatus, setGhStatus] = useState({ connected: false, username: '' });
  const [tokenInput, setTokenInput] = useState('');
  const [repos, setRepos] = useState([]);
  const [selectedRepo, setSelectedRepo] = useState('');
  const [createMode, setCreateMode] = useState(false);
  const [newRepoName, setNewRepoName] = useState('');
  const [newRepoDesc, setNewRepoDesc] = useState('');
  const [isPrivate, setIsPrivate] = useState(false);
  const [commitMessage, setCommitMessage] = useState('Pushed from PairMind collaborative workspace');
  const [selectedFiles, setSelectedFiles] = useState({});

  const [loading, setLoading] = useState(true);
  const [pushing, setPushing] = useState(false);
  const [error, setError] = useState('');
  const [pushedResult, setPushedResult] = useState(null);

  useEffect(() => {
    if (isOpen) {
      setError('');
      setStep(1);
      setPushedResult(null);
      // Initialize selected files
      const initial = {};
      files.forEach((f) => { initial[f.file_path] = true; });
      setSelectedFiles(initial);
      checkConnection();
    }
  }, [isOpen, files]);

  const checkConnection = async () => {
    setLoading(true);
    try {
      const status = await api.getGitHubStatus();
      setGhStatus(status);
      if (status.connected) {
        setStep(2);
        loadRepos();
      } else {
        setStep(1);
      }
    } catch {
      setGhStatus({ connected: false });
      setStep(1);
    } finally {
      setLoading(false);
    }
  };

  const loadRepos = async () => {
    setLoading(true);
    try {
      const res = await api.getGitHubRepos();
      setRepos(res.repositories || []);
      if (res.repositories?.length > 0) {
        setSelectedRepo(res.repositories[0].full_name);
      }
    } catch (err) {
      setError(err.message || 'Failed to load GitHub repositories.');
    } finally {
      setLoading(false);
    }
  };

  const handleConnectToken = async (e) => {
    e.preventDefault();
    if (!tokenInput.trim()) return;
    setLoading(true);
    setError('');

    try {
      const res = await api.connectGitHub(tokenInput.trim());
      setGhStatus({ connected: true, username: res.username });
      setTokenInput('');
      setStep(2);
      loadRepos();
    } catch (err) {
      setError(err.message || 'Failed to authenticate with GitHub.');
    } finally {
      setLoading(false);
    }
  };

  const handleCreateRepo = async (e) => {
    e.preventDefault();
    if (!newRepoName.trim()) return;
    setLoading(true);
    setError('');

    try {
      const res = await api.createGitHubRepo(newRepoName.trim(), newRepoDesc.trim(), isPrivate);
      if (res.success && res.repo) {
        setSelectedRepo(res.repo.full_name);
        setCreateMode(false);
        setStep(3);
      }
    } catch (err) {
      setError(err.message || 'Failed to create repository on GitHub.');
    } finally {
      setLoading(false);
    }
  };

  const handleExecutePush = async () => {
    if (!selectedRepo) {
      setError('Please select a repository.');
      return;
    }

    const filesToPush = files.filter((f) => selectedFiles[f.file_path]);
    if (filesToPush.length === 0) {
      setError('At least one file must be selected to push.');
      return;
    }

    setPushing(true);
    setError('');

    try {
      const res = await api.pushToGitHub(
        project.id,
        selectedRepo,
        commitMessage.trim() || 'Pushed from PairMind'
      );
      setPushedResult(res);
      setStep(4);
    } catch (err) {
      setError(err.message || 'Push failed. Please check repository permissions.');
    } finally {
      setPushing(false);
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/60 backdrop-blur-xs flex items-center justify-center p-4">
      <div className="bg-white rounded-xl shadow-2xl max-w-lg w-full border border-gray-200 overflow-hidden flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 bg-gray-50 border-b border-gray-200 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="w-8 h-8 rounded-lg bg-gray-900 text-white flex items-center justify-center">
              <GitHubIcon className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900">Push to GitHub</h3>
              <p className="text-xs text-gray-500">
                Direct GitHub REST API integration &bull; Step {step} of 4
              </p>
            </div>
          </div>
          <button onClick={onClose} className="p-1 rounded text-gray-400 hover:text-gray-600">
            <X className="w-5 h-5" />
          </button>
        </div>

        {error && (
          <div className="px-6 py-2.5 bg-red-50 border-b border-red-200 text-xs text-red-800 flex items-center space-x-2">
            <AlertCircle className="w-4 h-4 flex-shrink-0" />
            <span>{error}</span>
          </div>
        )}

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto max-h-[70vh]">
          {/* STEP 1: Connect GitHub Account */}
          {step === 1 && (
            <div>
              <h4 className="text-sm font-bold text-gray-900 mb-2">1. Connect Your GitHub Account</h4>
              <p className="text-xs text-gray-600 mb-4 leading-relaxed">
                Provide a GitHub Personal Access Token with <code>repo</code> scope to allow PairMind to push commits directly to your repositories.
              </p>

              <form onSubmit={handleConnectToken} className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                    Personal Access Token
                  </label>
                  <input
                    type="password"
                    required
                    value={tokenInput}
                    onChange={(e) => setTokenInput(e.target.value)}
                    placeholder="ghp_xxxxxxxxxxxxxxxxxxxxxxxxxxxx"
                    className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                  />
                </div>

                <div className="p-3 rounded-lg bg-gray-50 border border-gray-200 text-[11px] text-gray-600 space-y-1">
                  <span className="font-semibold text-gray-800">Required Token Permissions:</span>
                  <p>&bull; <strong>repo</strong> (Full control of private and public repositories)</p>
                </div>

                <button
                  type="submit"
                  disabled={loading}
                  className="w-full py-2 px-4 rounded-lg bg-gray-900 hover:bg-black text-white text-xs font-semibold shadow-xs transition disabled:opacity-50"
                >
                  {loading ? 'Verifying Token...' : 'Connect & Continue &rarr;'}
                </button>
              </form>
            </div>
          )}

          {/* STEP 2: Select or Create Repository */}
          {step === 2 && (
            <div>
              <div className="flex items-center justify-between mb-4">
                <h4 className="text-sm font-bold text-gray-900">2. Select Destination Repository</h4>
                <span className="text-xs text-emerald-600 font-semibold flex items-center space-x-1">
                  <CheckCircle2 className="w-3.5 h-3.5" />
                  <span>@{ghStatus.username}</span>
                </span>
              </div>

              {!createMode ? (
                <div className="space-y-4">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                      Choose Existing Repository
                    </label>
                    <select
                      value={selectedRepo}
                      onChange={(e) => setSelectedRepo(e.target.value)}
                      className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 bg-white focus:outline-none focus:ring-2 focus:ring-indigo-500 font-mono"
                    >
                      {repos.map((r) => (
                        <option key={r.full_name} value={r.full_name}>
                          {r.full_name} ({r.private ? 'Private' : 'Public'})
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="pt-2 flex items-center justify-between">
                    <button
                      type="button"
                      onClick={() => {
                        setCreateMode(true);
                        setNewRepoName(project?.name?.toLowerCase().replace(/\s+/g, '-') || 'pairmind-project');
                      }}
                      className="text-xs text-indigo-600 font-semibold hover:underline flex items-center space-x-1"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Create New GitHub Repository Instead</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => setStep(3)}
                      disabled={!selectedRepo}
                      className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-black text-white text-xs font-semibold transition"
                    >
                      Next: Review Files &rarr;
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleCreateRepo} className="space-y-3">
                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      New Repository Name
                    </label>
                    <input
                      type="text"
                      required
                      value={newRepoName}
                      onChange={(e) => setNewRepoName(e.target.value)}
                      placeholder="e.g. collaborative-editor-system"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs font-mono text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div>
                    <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider">
                      Description (Optional)
                    </label>
                    <input
                      type="text"
                      value={newRepoDesc}
                      onChange={(e) => setNewRepoDesc(e.target.value)}
                      placeholder="Repository for collaborative project"
                      className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                    />
                  </div>

                  <div className="flex items-center space-x-2 pt-1">
                    <input
                      type="checkbox"
                      id="isPrivate"
                      checked={isPrivate}
                      onChange={(e) => setIsPrivate(e.target.checked)}
                      className="rounded text-indigo-600 focus:ring-indigo-500"
                    />
                    <label htmlFor="isPrivate" className="text-xs text-gray-700">
                      Private Repository
                    </label>
                  </div>

                  <div className="pt-3 flex justify-between items-center">
                    <button
                      type="button"
                      onClick={() => setCreateMode(false)}
                      className="text-xs text-gray-500 hover:text-gray-700"
                    >
                      Back to existing repos
                    </button>
                    <button
                      type="submit"
                      disabled={loading}
                      className="px-4 py-2 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold transition"
                    >
                      {loading ? 'Creating Repo...' : 'Create & Proceed'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}

          {/* STEP 3: Review Files & Confirm Commit */}
          {step === 3 && (
            <div className="space-y-4">
              <div>
                <h4 className="text-sm font-bold text-gray-900">3. Review Project Files & Commit Details</h4>
                <p className="text-xs text-gray-500 mt-0.5">
                  Target Repository: <strong className="text-gray-800 font-mono">{selectedRepo}</strong>
                </p>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1.5">
                  Files to Include ({Object.values(selectedFiles).filter(Boolean).length} of {files.length})
                </label>
                <div className="max-h-36 overflow-y-auto border border-gray-200 rounded-lg p-2 space-y-1 bg-gray-50">
                  {files.map((f) => (
                    <label key={f.file_path} className="flex items-center space-x-2 text-xs text-gray-800 cursor-pointer select-none">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedFiles[f.file_path])}
                        onChange={() => setSelectedFiles((prev) => ({ ...prev, [f.file_path]: !prev[f.file_path] }))}
                        className="rounded text-indigo-600"
                      />
                      <span className="font-mono">{f.file_path}</span>
                    </label>
                  ))}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase tracking-wider mb-1">
                  Commit Message
                </label>
                <input
                  type="text"
                  value={commitMessage}
                  onChange={(e) => setCommitMessage(e.target.value)}
                  placeholder="Commit message..."
                  className="w-full px-3 py-2 border border-gray-300 rounded-lg text-xs text-gray-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
                />
              </div>

              <div className="pt-2 flex justify-between items-center">
                <button
                  type="button"
                  onClick={() => setStep(2)}
                  className="text-xs text-gray-500 hover:text-gray-700"
                >
                  &larr; Back to Repo Selection
                </button>
                <button
                  type="button"
                  onClick={handleExecutePush}
                  disabled={pushing}
                  className="px-5 py-2.5 rounded-lg bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-semibold shadow-xs flex items-center space-x-2 transition disabled:opacity-50"
                >
                  {pushing ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>Pushing to GitHub...</span>
                    </>
                  ) : (
                    <>
                      <span>Confirm & Push Code</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </>
                  )}
                </button>
              </div>
            </div>
          )}

          {/* STEP 4: Success Screen */}
          {step === 4 && pushedResult && (
            <div className="text-center py-6 space-y-4">
              <div className="w-12 h-12 rounded-full bg-emerald-100 text-emerald-600 mx-auto flex items-center justify-center">
                <CheckCircle2 className="w-7 h-7" />
              </div>
              <div>
                <h4 className="text-base font-bold text-gray-900">Project Pushed Successfully!</h4>
                <p className="text-xs text-gray-500 mt-1">
                  {pushedResult.files_pushed_count} files committed to branch <code>{pushedResult.branch}</code>
                </p>
              </div>

              <div className="p-3 bg-gray-50 rounded-lg border border-gray-200 font-mono text-xs text-gray-700 break-all">
                {pushedResult.repo_url}
              </div>

              <div className="pt-3 flex justify-center space-x-3">
                <a
                  href={pushedResult.repo_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="px-4 py-2 rounded-lg bg-gray-900 hover:bg-black text-white text-xs font-semibold flex items-center space-x-1.5 shadow-xs transition"
                >
                  <span>Open on GitHub</span>
                  <ExternalLink className="w-3.5 h-3.5" />
                </a>
                <button
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg border border-gray-300 text-xs font-medium text-gray-700 hover:bg-gray-50"
                >
                  Done
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

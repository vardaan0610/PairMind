import React, { useState, useMemo } from 'react';
import { X, FileText, Copy, Check, Eye, Code, BookOpen, Sparkles } from 'lucide-react';

const INITIAL_MD = `# PairMind Project Documentation

Welcome to **PairMind**, a real-time collaborative coding and software engineering platform designed for distributed developer teams.

## Key Features
- **Monaco Code Editor**: Multi-cursor editing with sub-50ms synchronization
- **WebRTC Peer-to-Peer**: High definition audio & video conferencing
- **Agile Project Management**: Interactive Kanban boards with milestone tracking
- **Team Velocity Analytics**: Real-time progress charts and distribution metrics

> [!NOTE]
> All plugin extensions run locally in a secure, sandboxed client-side environment.

### Project Release Checklist
- [x] Backend unit tests passing (19/19 OK)
- [x] Dynamic theme engine and accessibility controls
- [ ] Final production build audit

\`\`\`javascript
// Sample algorithm
function calculateVelocity(completedStoryPoints, days) {
  return completedStoryPoints / Math.max(1, days);
}
\`\`\`
`;

export default function MarkdownPreviewModal({ isOpen, onClose }) {
  const [markdown, setMarkdown] = useState(INITIAL_MD);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState('split'); // 'split', 'write', 'preview'

  if (!isOpen) return null;

  // Simple, safe client-side markdown to HTML converter without heavy external dependencies
  const renderedHtml = useMemo(() => {
    let raw = markdown;

    // Headers
    raw = raw.replace(/^### (.*$)/gim, '<h3 class="text-lg font-bold mt-4 mb-2 text-gray-900 dark:text-gray-100">$1</h3>');
    raw = raw.replace(/^## (.*$)/gim, '<h2 class="text-xl font-bold mt-5 mb-2.5 text-gray-900 dark:text-gray-100 border-b pb-1 dark:border-gray-700">$1</h2>');
    raw = raw.replace(/^# (.*$)/gim, '<h1 class="text-2xl font-black mt-2 mb-3 text-indigo-600 dark:text-indigo-400">$1</h1>');

    // GitHub-style alerts
    raw = raw.replace(/> \[!NOTE\]\n> (.*$)/gim, '<div class="my-3 p-3 rounded-lg border-l-4 border-blue-500 bg-blue-50 dark:bg-blue-950/40 text-blue-800 dark:text-blue-300 text-xs"><strong>NOTE:</strong> $1</div>');
    raw = raw.replace(/> \[!WARNING\]\n> (.*$)/gim, '<div class="my-3 p-3 rounded-lg border-l-4 border-amber-500 bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 text-xs"><strong>WARNING:</strong> $1</div>');
    raw = raw.replace(/> \[!TIP\]\n> (.*$)/gim, '<div class="my-3 p-3 rounded-lg border-l-4 border-emerald-500 bg-emerald-50 dark:bg-emerald-950/40 text-emerald-800 dark:text-emerald-300 text-xs"><strong>TIP:</strong> $1</div>');

    // Code blocks
    raw = raw.replace(/```([a-z]*)\n([\s\S]*?)```/gim, '<pre class="my-3 p-3 rounded-lg bg-gray-900 text-gray-100 font-mono text-xs overflow-x-auto"><code>$2</code></pre>');

    // Inline code
    raw = raw.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-gray-100 dark:bg-gray-800 text-indigo-600 dark:text-indigo-400 font-mono text-xs font-semibold">$1</code>');

    // Bold & Italics
    raw = raw.replace(/\*\*([^*]+)\*\*/g, '<strong class="font-bold text-gray-900 dark:text-white">$1</strong>');
    raw = raw.replace(/\*([^*]+)\*/g, '<em class="italic">$1</em>');

    // Checklists
    raw = raw.replace(/^- \[x\] (.*$)/gim, '<div class="flex items-center space-x-2 my-1 text-xs text-gray-800 dark:text-gray-200"><span class="w-4 h-4 rounded bg-indigo-600 text-white flex items-center justify-center text-[10px]">✓</span><span class="line-through text-gray-400 dark:text-gray-500">$1</span></div>');
    raw = raw.replace(/^- \[ \] (.*$)/gim, '<div class="flex items-center space-x-2 my-1 text-xs text-gray-800 dark:text-gray-200"><span class="w-4 h-4 rounded border border-gray-400 inline-block"></span><span>$1</span></div>');

    // Unordered lists
    raw = raw.replace(/^- (.*$)/gim, '<li class="ml-4 list-disc text-xs my-1 text-gray-700 dark:text-gray-300">$1</li>');

    // Paragraphs
    raw = raw.replace(/\n\n/g, '<br class="my-2"/>');

    return raw;
  }, [markdown]);

  const stats = useMemo(() => {
    const words = markdown.trim().split(/\s+/).filter(Boolean).length;
    const chars = markdown.length;
    const readingTime = Math.ceil(words / 200);
    return { words, chars, readingTime };
  }, [markdown]);

  const insertSnippet = (snippet) => {
    setMarkdown((prev) => prev + '\n\n' + snippet);
  };

  const handleCopy = () => {
    navigator.clipboard.writeText(markdown);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-5xl w-full max-h-[90vh] flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-indigo-100 dark:bg-indigo-900/50 text-indigo-600 dark:text-indigo-400">
              <FileText className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Markdown Live Preview
                <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300 font-semibold border border-emerald-200 dark:border-emerald-800">
                  Active
                </span>
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Live documentation scratchpad, formatting toolkit, and HTML renderer</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Toolbar */}
        <div className="px-6 py-2.5 border-b border-gray-100 dark:border-gray-750 bg-white dark:bg-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs">
          <div className="flex items-center space-x-2">
            <div className="flex bg-gray-100 dark:bg-gray-700 p-0.5 rounded-lg">
              <button
                onClick={() => setActiveTab('split')}
                className={`px-3 py-1 rounded-md font-medium transition ${activeTab === 'split' ? 'bg-white dark:bg-gray-800 text-indigo-600 dark:text-indigo-400 shadow-xs' : 'text-gray-600 dark:text-gray-300'}`}
              >
                Split View
              </button>
              <button
                onClick={() => setActiveTab('write')}
                className={`px-3 py-1 rounded-md font-medium transition ${activeTab === 'write' ? 'bg-white dark:bg-gray-800 text-indigo-600 dark:text-indigo-400 shadow-xs' : 'text-gray-600 dark:text-gray-300'}`}
              >
                Editor
              </button>
              <button
                onClick={() => setActiveTab('preview')}
                className={`px-3 py-1 rounded-md font-medium transition ${activeTab === 'preview' ? 'bg-white dark:bg-gray-800 text-indigo-600 dark:text-indigo-400 shadow-xs' : 'text-gray-600 dark:text-gray-300'}`}
              >
                Preview
              </button>
            </div>

            <div className="h-4 w-px bg-gray-200 dark:bg-gray-700 mx-1 hidden sm:block"></div>

            <div className="hidden sm:flex items-center space-x-1">
              <button
                onClick={() => insertSnippet('| Column 1 | Column 2 |\n| :--- | :--- |\n| Value A | Value B |')}
                className="px-2 py-1 bg-gray-50 hover:bg-gray-100 dark:bg-gray-700/50 dark:hover:bg-gray-700 rounded text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 text-xs font-medium"
              >
                + Table
              </button>
              <button
                onClick={() => insertSnippet('> [!TIP]\n> Your helpful tip goes here.')}
                className="px-2 py-1 bg-gray-50 hover:bg-gray-100 dark:bg-gray-700/50 dark:hover:bg-gray-700 rounded text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 text-xs font-medium"
              >
                + Alert Callout
              </button>
              <button
                onClick={() => insertSnippet('- [ ] Pending item\n- [x] Completed item')}
                className="px-2 py-1 bg-gray-50 hover:bg-gray-100 dark:bg-gray-700/50 dark:hover:bg-gray-700 rounded text-gray-700 dark:text-gray-300 border border-gray-200 dark:border-gray-600 text-xs font-medium"
              >
                + Checklist
              </button>
            </div>
          </div>

          <div className="flex items-center space-x-4">
            <span className="text-gray-500 dark:text-gray-400">
              {stats.words} words • {stats.chars} chars • ~{stats.readingTime} min read
            </span>
            <button
              onClick={handleCopy}
              className="flex items-center space-x-1.5 px-3 py-1.5 bg-indigo-50 hover:bg-indigo-100 dark:bg-indigo-950/50 dark:hover:bg-indigo-900/60 text-indigo-700 dark:text-indigo-300 font-semibold rounded-lg transition"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-500" /> : <Copy className="w-3.5 h-3.5" />}
              <span>{copied ? 'Copied' : 'Copy Markdown'}</span>
            </button>
          </div>
        </div>

        {/* Content Pane */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 divide-y md:divide-y-0 md:divide-x divide-gray-200 dark:divide-gray-700 overflow-hidden min-h-[380px]">
          {/* Editor */}
          {(activeTab === 'split' || activeTab === 'write') && (
            <div className={`flex flex-col p-4 bg-gray-50/50 dark:bg-gray-900/50 ${activeTab === 'write' ? 'col-span-2' : ''}`}>
              <textarea
                value={markdown}
                onChange={(e) => setMarkdown(e.target.value)}
                placeholder="Write markdown here..."
                className="flex-1 w-full bg-white dark:bg-gray-850 border border-gray-200 dark:border-gray-700 rounded-lg p-3 font-mono text-xs text-gray-900 dark:text-gray-100 focus:outline-hidden focus:ring-1 focus:ring-indigo-500 resize-none leading-relaxed"
              />
            </div>
          )}

          {/* Preview */}
          {(activeTab === 'split' || activeTab === 'preview') && (
            <div className={`flex flex-col p-6 bg-white dark:bg-gray-800 overflow-y-auto ${activeTab === 'preview' ? 'col-span-2' : ''}`}>
              <div
                className="prose dark:prose-invert max-w-none text-xs leading-relaxed text-gray-800 dark:text-gray-200"
                dangerouslySetInnerHTML={{ __html: renderedHtml }}
              />
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 py-3 border-t border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850 text-xs text-gray-500 dark:text-gray-400">
          <span>Real-time local markdown renderer with GFM alerts support</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 bg-gray-200 hover:bg-gray-300 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-800 dark:text-gray-200 font-semibold rounded-lg transition"
          >
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

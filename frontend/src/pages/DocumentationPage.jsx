import React, { useState, useEffect } from 'react';
import { useParams, useNavigate, Link } from 'react-router-dom';
import {
  BookOpen, Sparkles, FileText, Download, Save, Plus,
  Trash2, Search, ArrowLeft, Eye, Edit3, Columns, Check,
  AlertCircle, CheckCircle2, Code2, Copy, FileCode, ExternalLink,
  Kanban, BarChart2
} from 'lucide-react';
import Navbar from '../components/Navbar';
import { api, getStoredUser } from '../services/api';

const DOCUMENT_TEMPLATES = [
  {
    type: 'README',
    label: 'README.md',
    desc: 'Project overview, setup instructions, feature list, and team credits.',
    defaultContent: `# Project Title

A collaborative software engineering project developed with PairMind.

## Overview
Briefly describe your application, its core objectives, and why it was built.

## Key Features
- **Real-Time Collaboration**: Multi-cursor editing and presence tracking.
- **Role-Based Access Control**: Granular permissions for owners, editors, and viewers.
- **Terminal Execution**: In-browser code runner across multiple programming languages.
- **Integrated Project Management**: Kanban boards, milestone roadmaps, and analytics.

## Getting Started

### Prerequisites
- Runtime environment (Node.js, Python, or GCC)
- Modern web browser

### Installation
\`\`\`bash
git clone <repository-url>
cd <project-folder>
\`\`\`

## Project Team
- Vardaan Arora
- Soumya Sinha
- Shreya Kumari
- Syed Saif

## License
MIT License
`
  },
  {
    type: 'Architecture',
    label: 'Architecture & Design',
    desc: 'System architecture, components, data flows, and layer diagrams.',
    defaultContent: `# System Architecture Document

## 1. Executive Architecture Summary
High-level overview of the architectural design, architectural patterns, and separation of concerns.

## 2. Technology Stack
- **Frontend**: React, Tailwind CSS, Monaco Editor, Lucide Icons, Socket.IO Client.
- **Backend**: Python Flask, Flask-SocketIO, SQLAlchemy ORM, SQLite database.
- **Execution Engine**: Sandboxed subprocess runner with timeout enforcement.
- **Version Control**: GitHub REST API integration.

## 3. High-Level Diagram
\`\`\`
+-------------------+       WebSocket / REST       +--------------------+
|  Browser Clients  | <==========================> |   Flask Backend    |
| (React Workspace) |                              | (SocketIO + REST)  |
+-------------------+                              +--------------------+
                                                             |
                                                             v
                                                   +--------------------+
                                                   |  SQLite Database   |
                                                   |   (pairmind.db)    |
                                                   +--------------------+
\`\`\`

## 4. Security & Access Control
All routes verify JWT tokens and evaluate granular permission claims.
`
  },
  {
    type: 'API',
    label: 'API Reference',
    desc: 'REST API endpoints, query parameters, request schemas, and error responses.',
    defaultContent: `# API Reference Specification

## Base URL
\`\`\`
http://localhost:5000/api
\`\`\`

## Authentication
All protected routes require an HTTP Bearer token in the request header:
\`\`\`
Authorization: Bearer <JWT_TOKEN>
\`\`\`

## Endpoints

### 1. Get Project Details
- **Route**: \`GET /projects/:projectId\`
- **Access**: Authorized Members
- **Response**:
\`\`\`json
{
  "project": { "id": 1, "name": "Demo", "language": "python" },
  "room": { "room_code": "PM-ABC123" }
}
\`\`\`

### 2. Run Code
- **Route**: \`POST /code/run\`
- **Payload**:
\`\`\`json
{
  "project_id": 1,
  "language": "python",
  "code": "print('Hello PairMind')"
}
\`\`\`
`
  },
  {
    type: 'Installation',
    label: 'Installation & Setup Guide',
    desc: 'Step-by-step developer onboarding and deployment guide.',
    defaultContent: `# Installation and Environment Setup Guide

## Prerequisites
Ensure the following tools are installed on your machine:
- Node.js (v18 or newer)
- Python 3.10+
- Git

## Step 1: Clone Repository
\`\`\`bash
git clone https://github.com/your-org/project.git
cd project
\`\`\`

## Step 2: Configure Environment
Copy the sample environment file:
\`\`\`bash
cp backend/.env.example backend/.env
\`\`\`

## Step 3: Launch Local Services
1. **Backend**:
\`\`\`bash
cd backend
python -m pip install -r requirements.txt
python app.py
\`\`\`

2. **Frontend**:
\`\`\`bash
cd frontend
npm install
npm run dev
\`\`\`
`
  },
  {
    type: 'Module',
    label: 'Module Specifications',
    desc: 'Detailed breakdown of functional modules, inputs, outputs, and contracts.',
    defaultContent: `# Module Specifications

## Module 1: Collaboration & Synchronization
- **Purpose**: Real-time multi-cursor propagation and delta synchronization.
- **Inputs**: User cursor coordinates, file selection changes, text inserts/deletions.
- **Outputs**: Broadcast events to active room participants.

## Module 2: Sandboxed Terminal Runner
- **Purpose**: Execute user programs securely with strict memory and time limits.
- **Inputs**: Source code string, target language identifier, optional stdin.
- **Outputs**: Standard output, standard error, exit code, and execution duration.
`
  },
  {
    type: 'User Manual',
    label: 'User Manual',
    desc: 'End-user guide explaining how to navigate and collaborate.',
    defaultContent: `# PairMind User Manual

## Welcome to PairMind
PairMind provides an all-in-one collaborative development experience.

### 1. Joining a Workspace
Enter the unique 6-character room code provided by the project owner to join the live session.

### 2. Editing Code
All active collaborators see each other's live cursors and file selections in real time.

### 3. Running Code
Click the "Run Code" button in the top toolbar to execute your current program and view the terminal output.

### 4. Managing Tasks
Navigate to the Project Management tab to track progress on the interactive Kanban board.
`
  }
];

export default function DocumentationPage() {
  const { projectId } = useParams();
  const navigate = useNavigate();
  const currentUser = getStoredUser();

  const [project, setProject] = useState(null);
  const [room, setRoom] = useState(null);
  const [documents, setDocuments] = useState([]);
  const [projectFiles, setProjectFiles] = useState([]);
  const [participants, setParticipants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // Editor State
  const [activeDoc, setActiveDoc] = useState(null);
  const [title, setTitle] = useState('README.md');
  const [docType, setDocType] = useState('README');
  const [content, setContent] = useState(DOCUMENT_TEMPLATES[0].defaultContent);
  const [viewMode, setViewMode] = useState('split'); // 'edit' | 'preview' | 'split'
  const [saving, setSaving] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState('');
  const [searchDocTerm, setSearchDocTerm] = useState('');

  // AI Generator Modal
  const [showAiModal, setShowAiModal] = useState(false);
  const [aiDocType, setAiDocType] = useState('README');
  const [aiSelectedFiles, setAiSelectedFiles] = useState([]);
  const [aiCustomPrompt, setAiCustomPrompt] = useState('');
  const [aiGenerating, setAiGenerating] = useState(false);

  // Load project docs and files
  const loadDocsData = async () => {
    setLoading(true);
    setError('');
    try {
      const projDetails = await api.getProject(projectId);
      setProject(projDetails.project);
      setRoom(projDetails.room);

      const [docsRes, filesRes, membersRes] = await Promise.all([
        api.getDocuments(projectId),
        api.getProjectFiles(projectId).catch(() => ({ files: [] })),
        projDetails.room ? api.getParticipants(projDetails.room.room_code).catch(() => ({ members: [] })) : Promise.resolve({ members: [] })
      ]);

      const fetchedDocs = docsRes.documents || [];
      setDocuments(fetchedDocs);
      setProjectFiles(filesRes.files || []);
      setParticipants(membersRes.members || []);

      if (fetchedDocs.length > 0) {
        // Load first document
        const firstDocDetails = await api.getDocument(fetchedDocs[0].id);
        setActiveDoc(firstDocDetails);
        setTitle(firstDocDetails.title);
        setDocType(firstDocDetails.document_type || 'README');
        setContent(firstDocDetails.content || '');
      } else {
        // Create initial README template doc in memory
        setTitle(`${projDetails.project.name} README.md`);
        setContent(DOCUMENT_TEMPLATES[0].defaultContent);
      }
    } catch (err) {
      setError(err.message || 'Failed to load project documentation.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadDocsData();
  }, [projectId]);

  // Permissions
  const isOwner = project && currentUser && project.owner_id === currentUser.id;
  const memberRecord = participants.find(p => p.user_id === currentUser?.id);
  const userRole = isOwner ? 'OWNER' : (memberRecord?.role || 'VIEWER');
  const userPerms = memberRecord?.permissions || {};
  const canEditDocs = isOwner || userRole === 'EDITOR' || userPerms.edit_documents;
  const canGenerateDocs = isOwner || userRole === 'EDITOR' || userPerms.generate_documents;
  const canSaveToFiles = isOwner || userRole === 'EDITOR' || userPerms.create_files;

  // Switch to a different document
  const handleSelectDoc = async (docId) => {
    try {
      const details = await api.getDocument(docId);
      setActiveDoc(details);
      setTitle(details.title);
      setDocType(details.document_type || 'README');
      setContent(details.content || '');
      setSaveSuccessMsg('');
    } catch (err) {
      alert(`Failed to load document: ${err.message}`);
    }
  };

  // Create new blank or templated document
  const handleCreateNewDoc = (template = null) => {
    setActiveDoc(null);
    setSaveSuccessMsg('');
    if (template) {
      setTitle(`${template.label}`);
      setDocType(template.type);
      setContent(template.defaultContent);
    } else {
      setTitle('Untitled Document.md');
      setDocType('Custom');
      setContent('# Untitled Document\n\nStart writing documentation here...\n');
    }
  };

  // Save or Update Document in Database
  const handleSaveDocument = async () => {
    if (!title.trim() || !canEditDocs) return;
    setSaving(true);
    setSaveSuccessMsg('');
    try {
      if (activeDoc) {
        // Update existing document
        const updated = await api.updateDocument(activeDoc.id, {
          title: title.trim(),
          document_type: docType,
          content: content
        });
        setActiveDoc(updated);
        setDocuments(prev => prev.map(d => d.id === updated.id ? updated : d));
        setSaveSuccessMsg('Document saved successfully.');
      } else {
        // Create new document
        const created = await api.createDocument(projectId, {
          title: title.trim(),
          document_type: docType,
          content: content
        });
        setActiveDoc(created);
        setDocuments(prev => [created, ...prev]);
        setSaveSuccessMsg('Document created and saved.');
      }
      setTimeout(() => setSaveSuccessMsg(''), 3000);
    } catch (err) {
      alert(`Failed to save document: ${err.message}`);
    } finally {
      setSaving(false);
    }
  };

  // Delete Document
  const handleDeleteDocument = async () => {
    if (!activeDoc || !canEditDocs) return;
    if (!window.confirm(`Are you sure you want to delete "${activeDoc.title}"?`)) return;
    try {
      await api.deleteDocument(activeDoc.id);
      const remaining = documents.filter(d => d.id !== activeDoc.id);
      setDocuments(remaining);
      if (remaining.length > 0) {
        handleSelectDoc(remaining[0].id);
      } else {
        handleCreateNewDoc(DOCUMENT_TEMPLATES[0]);
      }
    } catch (err) {
      alert(`Failed to delete document: ${err.message}`);
    }
  };

  // Export / Download as .md file
  const handleDownloadMarkdown = () => {
    const filename = title.endsWith('.md') ? title : `${title}.md`;
    const blob = new Blob([content], { type: 'text/markdown;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    link.click();
    URL.revokeObjectURL(url);
  };

  // Save directly to project files tree
  const handleSaveToProjectFile = async () => {
    if (!canSaveToFiles) {
      alert('You do not have permission to create or modify project files.');
      return;
    }
    try {
      // If doc is not saved in DB yet, save it first
      let currentDocId = activeDoc?.id;
      if (!currentDocId) {
        const created = await api.createDocument(projectId, {
          title: title.trim(),
          document_type: docType,
          content: content
        });
        setActiveDoc(created);
        setDocuments(prev => [created, ...prev]);
        currentDocId = created.id;
      } else {
        await api.updateDocument(currentDocId, {
          title: title.trim(),
          document_type: docType,
          content: content
        });
      }

      // Propose filename
      let proposedPath = title.trim();
      if (docType === 'README' && !proposedPath.toLowerCase().includes('readme')) {
        proposedPath = 'README.md';
      } else if (!proposedPath.endsWith('.md')) {
        proposedPath += '.md';
      }

      const res = await api.saveDocumentToProject(currentDocId, proposedPath);
      alert(res.message || 'Saved to project workspace!');
      // Reload project files
      const filesRes = await api.getProjectFiles(projectId);
      setProjectFiles(filesRes.files || []);
    } catch (err) {
      alert(`Failed to save to project files: ${err.message}`);
    }
  };

  // AI Assisted Document Generation
  const handleGenerateWithAI = async () => {
    if (!canGenerateDocs) return;
    setAiGenerating(true);
    try {
      const res = await api.generateDocument(
        projectId,
        aiDocType,
        aiSelectedFiles,
        aiCustomPrompt.trim()
      );

      if (res.document) {
        setContent(res.document);
        setTitle(`${project?.name || 'Project'} ${aiDocType}.md`);
        setDocType(aiDocType);
        setShowAiModal(false);
        setSaveSuccessMsg(
          res.is_ai_generated
            ? 'Documentation generated by AI Assistant! Review and edit below.'
            : 'Scaffold generated from project source files! Review and edit below.'
        );
        setTimeout(() => setSaveSuccessMsg(''), 4000);
      }
    } catch (err) {
      alert(`AI generation failed: ${err.message}`);
    } finally {
      setAiGenerating(false);
    }
  };

  // Filtered documents list
  const filteredDocs = documents.filter(d =>
    d.title.toLowerCase().includes(searchDocTerm.toLowerCase())
  );

  // Markdown Render Parser (supports headers, code blocks, bold, lists, alerts)
  const renderMarkdown = (rawText) => {
    if (!rawText) return <p className="text-gray-400 italic">No content to preview.</p>;

    const lines = rawText.split('\n');
    const elements = [];
    let inCodeBlock = false;
    let codeContent = [];
    let codeLang = '';

    lines.forEach((line, index) => {
      // Code block toggles
      if (line.trim().startsWith('```')) {
        if (inCodeBlock) {
          inCodeBlock = false;
          elements.push(
            <pre key={`code-${index}`} className="my-3 p-3.5 bg-slate-900 text-slate-100 rounded-lg text-xs font-mono overflow-x-auto border border-slate-800">
              <code>{codeContent.join('\n')}</code>
            </pre>
          );
          codeContent = [];
        } else {
          inCodeBlock = true;
          codeLang = line.trim().replace('```', '');
        }
        return;
      }

      if (inCodeBlock) {
        codeContent.push(line);
        return;
      }

      // Blockquotes / Alerts
      if (line.startsWith('>')) {
        const clean = line.replace(/^>\s?/, '');
        elements.push(
          <blockquote key={index} className="border-l-4 border-indigo-500 bg-indigo-50/50 pl-3 py-1 my-2 text-xs text-indigo-900 italic">
            {clean}
          </blockquote>
        );
        return;
      }

      // Headers
      if (line.startsWith('# ')) {
        elements.push(<h1 key={index} className="text-xl font-bold text-gray-900 mt-5 mb-2 pb-1 border-b border-gray-200">{line.slice(2)}</h1>);
      } else if (line.startsWith('## ')) {
        elements.push(<h2 key={index} className="text-base font-bold text-gray-800 mt-4 mb-2 pb-1 border-b border-gray-100">{line.slice(3)}</h2>);
      } else if (line.startsWith('### ')) {
        elements.push(<h3 key={index} className="text-sm font-bold text-gray-800 mt-3 mb-1">{line.slice(4)}</h3>);
      } else if (line.startsWith('- ') || line.startsWith('* ')) {
        // Bullet list
        elements.push(
          <li key={index} className="text-xs text-gray-700 ml-4 list-disc my-0.5">
            {line.slice(2)}
          </li>
        );
      } else if (/^\d+\.\s/.test(line)) {
        // Numbered list
        elements.push(
          <li key={index} className="text-xs text-gray-700 ml-4 list-decimal my-0.5">
            {line.replace(/^\d+\.\s/, '')}
          </li>
        );
      } else if (line.trim() === '') {
        elements.push(<div key={index} className="h-2" />);
      } else {
        // Standard text paragraph
        elements.push(
          <p key={index} className="text-xs text-gray-700 leading-relaxed my-1">
            {line}
          </p>
        );
      }
    });

    return <div className="space-y-0.5">{elements}</div>;
  };

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <Navbar />

      {/* Subheader */}
      <div className="bg-white border-b border-gray-200">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3.5 flex flex-col md:flex-row md:items-center justify-between gap-3">
          <div className="flex items-center space-x-3">
            <Link
              to="/dashboard"
              className="p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-700 transition"
              title="Back to Dashboard"
            >
              <ArrowLeft className="w-5 h-5" />
            </Link>
            <div>
              <div className="flex items-center space-x-2">
                <h1 className="text-lg font-bold text-gray-900 tracking-tight">
                  {project?.name || 'Project'} — Documentation Generator
                </h1>
                <span className="text-xs px-2 py-0.5 rounded-full font-mono font-semibold bg-purple-50 text-purple-700 border border-purple-200">
                  Markdown Docs
                </span>
              </div>
              <p className="text-xs text-gray-500">
                Author technical documentation, apply architecture templates, or generate with AI.
              </p>
            </div>
          </div>

          {/* Top Actions */}
          <div className="flex flex-wrap items-center gap-2">
            {canGenerateDocs && (
              <button
                onClick={() => {
                  setAiSelectedFiles(projectFiles.map(f => f.file_path));
                  setShowAiModal(true);
                }}
                className="inline-flex items-center space-x-1.5 px-3 py-1.5 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition"
              >
                <Sparkles className="w-3.5 h-3.5" />
                <span>Generate with AI</span>
              </button>
            )}

            {canEditDocs && (
              <button
                onClick={handleSaveDocument}
                disabled={saving}
                className="inline-flex items-center space-x-1 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-700 text-white rounded-lg text-xs font-semibold shadow-2xs transition disabled:opacity-50"
              >
                <Save className="w-3.5 h-3.5" />
                <span>{saving ? 'Saving...' : 'Save Document'}</span>
              </button>
            )}

            {canSaveToFiles && (
              <button
                onClick={handleSaveToProjectFile}
                className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-2xs transition"
                title="Save as a live file in Monaco file explorer"
              >
                <FileCode className="w-3.5 h-3.5 text-indigo-600" />
                <span>Save to Workspace Files</span>
              </button>
            )}

            <button
              onClick={handleDownloadMarkdown}
              className="inline-flex items-center space-x-1 px-3 py-1.5 bg-white border border-gray-300 hover:bg-gray-50 text-gray-700 rounded-lg text-xs font-semibold shadow-2xs transition"
              title="Download as .md file"
            >
              <Download className="w-3.5 h-3.5 text-gray-600" />
              <span>Export .md</span>
            </button>

            {room && (
              <button
                onClick={() => navigate(`/workspace/${room.room_code}`)}
                className="inline-flex items-center space-x-1 px-3 py-1.5 text-xs font-semibold text-gray-700 bg-white border border-gray-200 rounded-lg hover:bg-gray-50 transition shadow-2xs"
              >
                <Code2 className="w-3.5 h-3.5 text-indigo-600" />
                <span>Code</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="flex-1 max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-6 flex flex-col md:flex-row gap-6">
        {/* Left Sidebar: Document List & Templates */}
        <aside className="w-full md:w-64 flex-shrink-0 space-y-5">
          {/* Document list card */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs">
            <div className="flex items-center justify-between mb-3">
              <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider">Documents</h3>
              {canEditDocs && (
                <button
                  onClick={() => handleCreateNewDoc(DOCUMENT_TEMPLATES[0])}
                  className="p-1 rounded text-indigo-600 hover:bg-indigo-50"
                  title="New document"
                >
                  <Plus className="w-4 h-4" />
                </button>
              )}
            </div>

            {/* Document search */}
            <div className="relative mb-3">
              <Search className="w-3.5 h-3.5 text-gray-400 absolute left-2.5 top-2" />
              <input
                type="text"
                placeholder="Filter documents..."
                value={searchDocTerm}
                onChange={(e) => setSearchDocTerm(e.target.value)}
                className="w-full pl-8 pr-2 py-1 text-xs border border-gray-200 rounded-lg bg-gray-50 focus:outline-none focus:bg-white"
              />
            </div>

            {/* List */}
            <div className="space-y-1 max-h-56 overflow-y-auto">
              {filteredDocs.length === 0 ? (
                <p className="text-[11px] text-gray-400 py-3 text-center italic">No saved documents</p>
              ) : (
                filteredDocs.map((doc) => {
                  const isSelected = activeDoc?.id === doc.id;
                  return (
                    <button
                      key={doc.id}
                      onClick={() => handleSelectDoc(doc.id)}
                      className={`w-full text-left p-2 rounded-lg text-xs font-medium flex items-center justify-between transition ${
                        isSelected
                          ? 'bg-indigo-50 text-indigo-700 font-semibold border border-indigo-200'
                          : 'text-gray-700 hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center space-x-2 truncate">
                        <FileText className="w-3.5 h-3.5 flex-shrink-0 text-gray-400" />
                        <span className="truncate">{doc.title}</span>
                      </div>
                      <span className="text-[9px] uppercase px-1 py-0.2 rounded bg-gray-100 text-gray-500 font-mono">
                        {doc.document_type || 'DOC'}
                      </span>
                    </button>
                  );
                })
              )}
            </div>
          </div>

          {/* Quick Templates Picker */}
          <div className="bg-white rounded-xl border border-gray-200 p-4 shadow-2xs">
            <h3 className="text-xs font-bold text-gray-900 uppercase tracking-wider mb-2">
              Doc Templates
            </h3>
            <p className="text-[11px] text-gray-500 mb-3">
              Apply a standard structure to your document:
            </p>

            <div className="space-y-1.5">
              {DOCUMENT_TEMPLATES.map((tmpl) => (
                <button
                  key={tmpl.type}
                  onClick={() => {
                    if (window.confirm(`Load the "${tmpl.label}" template? Unsaved changes in your current view will be replaced.`)) {
                      handleCreateNewDoc(tmpl);
                    }
                  }}
                  className="w-full text-left p-2 rounded-lg text-xs hover:bg-purple-50 hover:text-purple-700 transition border border-transparent hover:border-purple-200"
                >
                  <span className="font-semibold block">{tmpl.label}</span>
                  <span className="text-[10px] text-gray-400 block truncate">{tmpl.desc}</span>
                </button>
              ))}
            </div>
          </div>
        </aside>

        {/* Main Document Workspace */}
        <div className="flex-1 bg-white rounded-xl border border-gray-200 shadow-2xs flex flex-col min-h-[650px]">
          {/* Editor Header Bar */}
          <div className="p-3.5 border-b border-gray-200 flex flex-wrap items-center justify-between gap-3 bg-gray-50/50 rounded-t-xl">
            <div className="flex items-center space-x-3 flex-1 min-w-[220px]">
              <input
                type="text"
                disabled={!canEditDocs}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="Document Title (e.g. README.md)"
                className="text-sm font-bold text-gray-900 px-2 py-1 bg-transparent border-b border-transparent hover:border-gray-300 focus:border-indigo-500 focus:outline-none w-full max-w-sm"
              />

              <select
                disabled={!canEditDocs}
                value={docType}
                onChange={(e) => setDocType(e.target.value)}
                className="text-xs font-semibold bg-white border border-gray-300 rounded px-2 py-1 text-gray-700"
              >
                <option value="README">README</option>
                <option value="Architecture">Architecture</option>
                <option value="API">API Reference</option>
                <option value="Installation">Installation</option>
                <option value="Module">Module Specs</option>
                <option value="Design">Design Doc</option>
                <option value="User Manual">User Manual</option>
                <option value="Custom">Custom</option>
              </select>
            </div>

            {/* View Mode Toggle: Edit | Preview | Split */}
            <div className="flex items-center space-x-1 bg-gray-200/70 p-0.5 rounded-lg border border-gray-300/60">
              <button
                onClick={() => setViewMode('edit')}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold transition ${
                  viewMode === 'edit'
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Edit3 className="w-3.5 h-3.5" />
                <span>Edit</span>
              </button>

              <button
                onClick={() => setViewMode('split')}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold transition ${
                  viewMode === 'split'
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Columns className="w-3.5 h-3.5" />
                <span>Split</span>
              </button>

              <button
                onClick={() => setViewMode('preview')}
                className={`flex items-center space-x-1 px-2.5 py-1 rounded text-xs font-semibold transition ${
                  viewMode === 'preview'
                    ? 'bg-white text-indigo-600 shadow-2xs'
                    : 'text-gray-600 hover:text-gray-900'
                }`}
              >
                <Eye className="w-3.5 h-3.5" />
                <span>Preview</span>
              </button>
            </div>

            {activeDoc && canEditDocs && (
              <button
                onClick={handleDeleteDocument}
                className="p-1.5 text-gray-400 hover:text-red-600 rounded hover:bg-gray-100"
                title="Delete document"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Notification banner */}
          {saveSuccessMsg && (
            <div className="px-4 py-2 bg-emerald-50 border-b border-emerald-200 text-xs text-emerald-700 flex items-center space-x-2">
              <CheckCircle2 className="w-3.5 h-3.5 flex-shrink-0" />
              <span>{saveSuccessMsg}</span>
            </div>
          )}

          {/* Editor & Preview Body */}
          <div className="flex-1 flex overflow-hidden">
            {/* Markdown Textarea */}
            {(viewMode === 'edit' || viewMode === 'split') && (
              <div
                className={`flex-1 flex flex-col ${
                  viewMode === 'split' ? 'border-r border-gray-200' : ''
                }`}
              >
                <textarea
                  disabled={!canEditDocs}
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Write documentation using Markdown (# Header, ```code, - list)..."
                  className="w-full flex-1 p-4 font-mono text-xs text-gray-900 bg-white resize-none focus:outline-none leading-relaxed"
                />
              </div>
            )}

            {/* Live Markdown Render Preview */}
            {(viewMode === 'preview' || viewMode === 'split') && (
              <div className="flex-1 p-6 overflow-y-auto bg-gray-50/30">
                <div className="max-w-prose">
                  {renderMarkdown(content)}
                </div>
              </div>
            )}
          </div>
        </div>
      </div>

      {/* AI DOCUMENT GENERATION MODAL */}
      {showAiModal && (
        <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white rounded-xl shadow-xl max-w-lg w-full p-6 border border-gray-200 max-h-[90vh] overflow-y-auto">
            <div className="flex items-center justify-between mb-4">
              <div className="flex items-center space-x-2">
                <div className="w-7 h-7 rounded-lg bg-purple-100 text-purple-600 flex items-center justify-center">
                  <Sparkles className="w-4 h-4" />
                </div>
                <h3 className="text-base font-bold text-gray-900">Generate Documentation with AI</h3>
              </div>
              <button onClick={() => setShowAiModal(false)} className="text-gray-400 hover:text-gray-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            <p className="text-xs text-gray-500 mb-4">
              PairMind reads your project source files to generate comprehensive, accurate technical documentation returned directly into your editor for review and editing.
            </p>

            <div className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                  Documentation Type
                </label>
                <select
                  value={aiDocType}
                  onChange={(e) => setAiDocType(e.target.value)}
                  className="w-full text-xs font-medium border border-gray-300 rounded-lg p-2 bg-white"
                >
                  <option value="README">README.md (Complete Project Guide)</option>
                  <option value="Architecture">System Architecture & Design</option>
                  <option value="API">API Reference Specification</option>
                  <option value="Installation">Installation & Setup Guide</option>
                  <option value="Module">Module Specifications</option>
                  <option value="User Manual">User Manual & Getting Started</option>
                </select>
              </div>

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label className="block text-xs font-semibold text-gray-700 uppercase">
                    Select Source Files to Analyze
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      if (aiSelectedFiles.length === projectFiles.length) {
                        setAiSelectedFiles([]);
                      } else {
                        setAiSelectedFiles(projectFiles.map(f => f.file_path));
                      }
                    }}
                    className="text-[11px] text-indigo-600 hover:text-indigo-700 font-semibold"
                  >
                    {aiSelectedFiles.length === projectFiles.length ? 'Deselect All' : 'Select All'}
                  </button>
                </div>

                <div className="max-h-36 overflow-y-auto border border-gray-200 rounded-lg p-2 bg-gray-50 space-y-1">
                  {projectFiles.length === 0 ? (
                    <p className="text-[11px] text-gray-400 italic">No project files available.</p>
                  ) : (
                    projectFiles.map((f) => {
                      const isChecked = aiSelectedFiles.includes(f.file_path);
                      return (
                        <label key={f.id} className="flex items-center space-x-2 text-xs text-gray-700 cursor-pointer">
                          <input
                            type="checkbox"
                            checked={isChecked}
                            onChange={(e) => {
                              if (e.target.checked) {
                                setAiSelectedFiles([...aiSelectedFiles, f.file_path]);
                              } else {
                                setAiSelectedFiles(aiSelectedFiles.filter(p => p !== f.file_path));
                              }
                            }}
                            className="rounded text-purple-600 focus:ring-purple-500"
                          />
                          <span className="font-mono text-[11px] truncate">{f.file_path}</span>
                        </label>
                      );
                    })
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-gray-700 uppercase mb-1">
                  Custom Instructions (Optional)
                </label>
                <textarea
                  rows={2}
                  placeholder="e.g. Highlight the database models, error recovery patterns, or deployment steps..."
                  value={aiCustomPrompt}
                  onChange={(e) => setAiCustomPrompt(e.target.value)}
                  className="w-full text-xs text-gray-900 border border-gray-300 rounded-lg p-2 focus:outline-none focus:ring-2 focus:ring-purple-500"
                />
              </div>

              <div className="pt-3 border-t border-gray-100 flex items-center justify-end space-x-2">
                <button
                  type="button"
                  onClick={() => setShowAiModal(false)}
                  className="px-3.5 py-2 text-xs font-semibold text-gray-700 hover:bg-gray-100 rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleGenerateWithAI}
                  disabled={aiGenerating}
                  className="px-4 py-2 text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-700 hover:to-indigo-700 rounded-lg transition disabled:opacity-50 flex items-center space-x-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>{aiGenerating ? 'Generating Documentation...' : 'Generate Document'}</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

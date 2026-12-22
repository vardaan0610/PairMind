import React from 'react';
import { Link } from 'react-router-dom';
import {
  Code2, Users, Shield, Terminal, Sparkles, Video,
  ArrowRight, CheckCircle2, Laptop
} from 'lucide-react';
import GitHubIcon from '../components/GitHubIcon';
import Navbar from '../components/Navbar';

export default function LandingPage() {
  const teamMembers = [
    { name: 'Vardaan Arora', role: 'Project Lead & Real-Time Synchronization', focus: 'Socket.IO, Presence Engine' },
    { name: 'Soumya Sinha', role: 'Frontend & Monaco Integration', focus: 'React, Monaco Editor, Remote Cursors' },
    { name: 'Shreya Kumari', role: 'Backend & Security Architecture', focus: 'Flask, SQLite, RBAC Engine' },
    { name: 'Syed Saif', role: 'WebRTC, Code Runner & AI Integration', focus: 'P2P Audio/Video, Subprocesses, AI' }
  ];

  const features = [
    {
      icon: <Users className="w-6 h-6 text-blue-600 dark:text-blue-400" />,
      title: 'Real-Time Collaborative Editing',
      desc: 'Collaborate simultaneously in Monaco Editor with live content synchronization and zero lag.'
    },
    {
      icon: <Laptop className="w-6 h-6 text-blue-600 dark:text-blue-400" />,
      title: 'Live Cursor & Line Tracking',
      desc: 'Track exact cursor positions, line numbers, and activity states for all active room participants.'
    },
    {
      icon: <Shield className="w-6 h-6 text-emerald-600 dark:text-emerald-400" />,
      title: 'Granular Role-Based Access Control',
      desc: 'Owner-controlled permissions for Owner, Editor, and Viewer with 11 customizable toggles enforced on backend.'
    },
    {
      icon: <Terminal className="w-6 h-6 text-amber-600 dark:text-amber-400" />,
      title: 'Multi-Language Code Runner',
      desc: 'Execute Python, JavaScript, C++, and Java programs with output capture and timeout protections.'
    },
    {
      icon: <Sparkles className="w-6 h-6 text-blue-600 dark:text-blue-400" />,
      title: 'Integrated AI Assistant',
      desc: 'Instant code explanations, bug identification, and optimization recommendations on demand.'
    },
    {
      icon: <Video className="w-6 h-6 text-rose-600 dark:text-rose-400" />,
      title: 'WebRTC Voice & Video Calls',
      desc: 'Built-in peer-to-peer audio and video communication directly inside the coding workspace.'
    },
    {
      icon: <GitHubIcon className="w-6 h-6 text-gray-800 dark:text-gray-200" />,
      title: 'Direct GitHub Integration',
      desc: 'Review files, select or create repositories, and push project commits via GitHub REST API.'
    }
  ];

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-gray-950 text-gray-900 dark:text-gray-100 flex flex-col transition-colors duration-150">
      <Navbar />

      {/* Hero Section */}
      <section className="pt-16 pb-20 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto text-center">
        <div className="inline-flex items-center space-x-2 px-3 py-1.5 rounded-full bg-blue-50 dark:bg-blue-950/60 border border-blue-200 dark:border-blue-800 text-blue-700 dark:text-blue-300 text-xs font-semibold mb-6">
          <Code2 className="w-4 h-4" />
          <span>Real-Time Collaborative Developer Environment</span>
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-extrabold text-gray-900 dark:text-white tracking-tight max-w-4xl mx-auto leading-tight">
          Collaborative Coding Platform with Real-Time Presence & Access Control
        </h1>

        <p className="mt-6 text-lg sm:text-xl text-gray-600 dark:text-gray-400 max-w-2xl mx-auto leading-relaxed">
          <strong className="text-gray-900 dark:text-white">PairMind</strong> enables multiple developers to work together on code in real time with remote cursor tracking, granular permissions, multi-language execution, WebRTC communication, and GitHub push.
        </p>

        <div className="mt-8 flex flex-col sm:flex-row items-center justify-center gap-4">
          <Link
            to="/register"
            className="w-full sm:w-auto px-6 py-3.5 rounded-lg bg-blue-600 text-white font-medium hover:bg-blue-700 shadow-sm transition flex items-center justify-center space-x-2"
          >
            <span>Start Collaborating</span>
            <ArrowRight className="w-4 h-4" />
          </Link>

          <Link
            to="/login"
            className="w-full sm:w-auto px-6 py-3.5 rounded-lg bg-white dark:bg-gray-800 border border-gray-300 dark:border-gray-700 text-gray-700 dark:text-gray-200 font-medium hover:bg-gray-50 dark:hover:bg-gray-750 transition shadow-sm"
          >
            Sign In with Demo Account
          </Link>
        </div>

        {/* Workspace Preview Card */}
        <div className="mt-14 max-w-5xl mx-auto rounded-xl border border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 p-3 shadow-xl">
          <div className="bg-editor-bg rounded-lg overflow-hidden border border-editor-border text-left">
            <div className="bg-editor-sidebar px-4 py-2.5 flex items-center justify-between border-b border-editor-border">
              <div className="flex items-center space-x-2">
                <span className="w-3 h-3 rounded-full bg-red-500"></span>
                <span className="w-3 h-3 rounded-full bg-yellow-500"></span>
                <span className="w-3 h-3 rounded-full bg-green-500"></span>
                <span className="ml-3 text-xs font-mono text-gray-300">PairMind Collaborative Workspace — main.py</span>
              </div>
              <div className="flex items-center space-x-3 text-xs text-gray-400 font-mono">
                <span className="flex items-center"><span className="w-2 h-2 rounded-full bg-green-400 mr-1.5 animate-pulse"></span>3 Active</span>
                <span className="px-2 py-0.5 rounded bg-blue-900/60 text-blue-300 border border-blue-700">Room: PM-DEMO</span>
              </div>
            </div>
            <div className="p-5 font-mono text-sm leading-relaxed text-gray-300 space-y-2">
              <div className="flex"><span className="w-8 text-gray-600 select-none">1</span><span className="text-sky-400">def</span> <span className="text-yellow-300">collaborative_demo</span>(team):</div>
              <div className="flex"><span className="w-8 text-gray-600 select-none">2</span><span className="text-gray-500 pl-4"># Real-time synchronization active across all participants</span></div>
              <div className="flex items-center"><span className="w-8 text-gray-600 select-none">3</span><span className="pl-4 text-cyan-300">print</span>(f<span className="text-green-300">"PairMind running with &#123;len(team)&#125; engineers"</span>)</div>
              <div className="flex items-center bg-blue-950/40 -mx-5 px-5 py-0.5 border-l-2 border-blue-500">
                <span className="w-8 text-blue-400 select-none font-bold">4</span>
                <span className="pl-4 text-gray-200">Vardaan: Editing line 4</span>
                <span className="ml-3 px-2 py-0.5 text-[10px] bg-blue-600 text-white rounded font-sans font-semibold">Vardaan — main.py</span>
              </div>
              <div className="flex items-center bg-emerald-950/30 -mx-5 px-5 py-0.5 border-l-2 border-emerald-500">
                <span className="w-8 text-emerald-400 select-none font-bold">5</span>
                <span className="pl-4 text-gray-200">Soumya: Viewing line 5</span>
                <span className="ml-3 px-2 py-0.5 text-[10px] bg-emerald-600 text-white rounded font-sans font-semibold">Soumya — main.py</span>
              </div>
              <div className="flex"><span className="w-8 text-gray-600 select-none">6</span><span className="pl-4 text-sky-400">return</span> <span className="text-blue-300">True</span></div>
            </div>
          </div>
        </div>
      </section>

      {/* Feature Grid */}
      <section className="py-16 bg-white dark:bg-gray-900 border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-3xl mx-auto mb-12">
            <h2 className="text-3xl font-bold text-gray-900 dark:text-white">Key Architectural Features</h2>
            <p className="mt-3 text-gray-600 dark:text-gray-400 text-base">
              Designed and built from the ground up prioritizing working features, simple architecture, and reliable real-time coordination.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {features.map((feat, idx) => (
              <div key={idx} className="p-6 rounded-xl border border-gray-200 dark:border-gray-800 bg-gray-50/50 dark:bg-gray-850/50 hover:bg-white dark:hover:bg-gray-800 hover:shadow-sm transition">
                <div className="w-12 h-12 rounded-lg bg-white dark:bg-gray-800 border border-gray-200 dark:border-gray-700 flex items-center justify-center mb-4 shadow-2xs">
                  {feat.icon}
                </div>
                <h3 className="text-lg font-semibold text-gray-900 dark:text-white">{feat.title}</h3>
                <p className="mt-2 text-sm text-gray-600 dark:text-gray-400 leading-relaxed">{feat.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Contributors Section */}
      <section className="py-16 bg-gray-50 dark:bg-gray-950 border-t border-gray-200 dark:border-gray-800">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <span className="text-xs font-semibold text-blue-600 dark:text-blue-400 uppercase tracking-wider">Engineering</span>
            <h2 className="text-2xl font-bold text-gray-900 dark:text-white mt-1">Core Contributors</h2>
            <p className="text-sm text-gray-600 dark:text-gray-400 mt-2">Platform architecture, real-time synchronization, and workspace tooling</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
            {teamMembers.map((member, i) => (
              <div key={i} className="bg-white dark:bg-gray-900 p-5 rounded-xl border border-gray-200 dark:border-gray-800 text-center shadow-2xs">
                <div className="w-12 h-12 mx-auto rounded-full bg-blue-50 dark:bg-blue-950/60 text-blue-700 dark:text-blue-300 font-bold text-base flex items-center justify-center mb-3 border border-blue-200 dark:border-blue-800">
                  {member.name.charAt(0)}
                </div>
                <h4 className="font-semibold text-gray-900 dark:text-white text-base">{member.name}</h4>
                <p className="text-xs font-medium text-blue-600 dark:text-blue-400 mt-1">{member.role}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400 mt-2 border-t border-gray-100 dark:border-gray-800 pt-2">{member.focus}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="mt-auto border-t border-gray-200 dark:border-gray-800 bg-white dark:bg-gray-900 py-6">
        <div className="max-w-7xl mx-auto px-4 text-center text-xs text-gray-500 dark:text-gray-400">
          PairMind — Real-Time Collaborative Coding Platform. Built with React, Vite, Monaco Editor, Flask, Socket.IO & SQLite.
        </div>
      </footer>
    </div>
  );
}

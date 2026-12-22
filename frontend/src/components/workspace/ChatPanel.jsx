import React, { useState, useEffect, useRef } from 'react';
import { MessageSquare, Send, Lock, User } from 'lucide-react';

export default function ChatPanel({
  messages = [],
  onSendMessage,
  canSendMessage,
  currentUserId
}) {
  const [inputText, setInputText] = useState('');
  const messagesEndRef = useRef(null);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  useEffect(() => {
    scrollToBottom();
  }, [messages]);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!inputText.trim() || !canSendMessage) return;
    onSendMessage(inputText.trim());
    setInputText('');
  };

  const formatTime = (isoString) => {
    if (!isoString) return '';
    try {
      const d = new Date(isoString);
      return d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    } catch {
      return '';
    }
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-editor-panel text-editor-text select-none overflow-hidden">
      {/* Header */}
      <div className="p-3 border-b border-editor-border bg-editor-sidebar flex items-center justify-between">
        <div className="flex items-center space-x-2 text-xs font-semibold uppercase tracking-wider text-editor-muted">
          <MessageSquare className="w-4 h-4 text-blue-500 dark:text-blue-400" />
          <span>Team Discussion</span>
        </div>
        <span className="text-[11px] text-editor-muted font-mono">{messages.length} messages</span>
      </div>

      {/* Messages List */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3">
        {messages.map((m, idx) => {
          const isSystem = m.sender_name === 'System' || !m.user_id;
          const isMe = m.user_id === currentUserId;

          if (isSystem) {
            return (
              <div key={m.id || idx} className="text-center my-1.5">
                <span className="inline-block px-2.5 py-0.5 rounded-full bg-editor-inactiveTab/60 text-gray-500 dark:text-gray-400 text-[10px] font-mono">
                  {m.message}
                </span>
              </div>
            );
          }

          return (
            <div
              key={m.id || idx}
              className={`flex flex-col ${isMe ? 'items-end' : 'items-start'}`}
            >
              <div className="flex items-center space-x-1.5 mb-0.5 text-[10px] text-gray-500 dark:text-gray-400">
                <span className="font-semibold text-gray-800 dark:text-gray-200">{m.sender_name || 'Participant'}</span>
                <span>&bull;</span>
                <span>{formatTime(m.created_at)}</span>
              </div>
              <div
                className={`max-w-[85%] px-3 py-1.5 rounded-lg text-xs leading-relaxed break-words ${
                  isMe
                    ? 'bg-blue-600 text-white rounded-br-xs'
                    : 'bg-editor-inactiveTab text-gray-800 dark:text-gray-100 rounded-bl-xs border border-editor-border'
                }`}
              >
                {m.message}
              </div>
            </div>
          );
        })}
        <div ref={messagesEndRef} />
      </div>

      {/* Message Input */}
      <div className="p-2 border-t border-editor-border bg-editor-sidebar">
        {canSendMessage ? (
          <form onSubmit={handleSubmit} className="flex items-center space-x-1.5">
            <input
              type="text"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder="Send message to room..."
              className="flex-1 bg-editor-bg border border-editor-border rounded px-3 py-1.5 text-xs text-gray-900 dark:text-white placeholder-gray-400 dark:placeholder-gray-500 focus:outline-none focus:border-blue-500"
            />
            <button
              type="submit"
              disabled={!inputText.trim()}
              className="p-1.5 bg-blue-600 hover:bg-blue-700 text-white rounded disabled:opacity-40 transition shadow-xs"
            >
              <Send className="w-3.5 h-3.5" />
            </button>
          </form>
        ) : (
          <div className="p-2 rounded bg-editor-bg text-center text-xs text-editor-muted flex items-center justify-center space-x-1">
            <Lock className="w-3 h-3" />
            <span>Chat is restricted by project owner</span>
          </div>
        )}
      </div>
    </div>
  );
}

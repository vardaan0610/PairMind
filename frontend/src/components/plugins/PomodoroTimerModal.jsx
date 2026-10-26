import React, { useState, useEffect, useRef } from 'react';
import { X, Clock, Play, Pause, RotateCcw, SkipForward, Volume2, VolumeX, Flame } from 'lucide-react';

export default function PomodoroTimerModal({ isOpen, onClose }) {
  const [mode, setMode] = useState('work'); // 'work', 'short_break', 'long_break'
  const [workDuration, setWorkDuration] = useState(25);
  const [shortBreak, setShortBreak] = useState(5);
  const [longBreak, setLongBreak] = useState(15);
  const [timeLeft, setTimeLeft] = useState(25 * 60);
  const [isRunning, setIsRunning] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [completedSessions, setCompletedSessions] = useState(0);

  const timerRef = useRef(null);

  // Play synthesized web audio chime when interval completes
  const playChime = () => {
    if (!soundEnabled) return;
    try {
      const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const osc = audioCtx.createOscillator();
      const gain = audioCtx.createGain();
      osc.type = 'sine';
      osc.frequency.setValueAtTime(587.33, audioCtx.currentTime); // D5
      osc.frequency.exponentialRampToValueAtTime(880, audioCtx.currentTime + 0.3); // A5
      gain.gain.setValueAtTime(0.3, audioCtx.currentTime);
      gain.gain.exponentialRampToValueAtTime(0.01, audioCtx.currentTime + 0.6);
      osc.connect(gain);
      gain.connect(audioCtx.destination);
      osc.start();
      osc.stop(audioCtx.currentTime + 0.6);
    } catch {
      // Audio not permitted without user gesture or unsupported
    }
  };

  // Switch mode
  const switchMode = (newMode) => {
    setIsRunning(false);
    setMode(newMode);
    if (newMode === 'work') setTimeLeft(workDuration * 60);
    else if (newMode === 'short_break') setTimeLeft(shortBreak * 60);
    else if (newMode === 'long_break') setTimeLeft(longBreak * 60);
  };

  useEffect(() => {
    if (isRunning) {
      timerRef.current = setInterval(() => {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            setIsRunning(false);
            playChime();
            if (mode === 'work') {
              setCompletedSessions((c) => c + 1);
              switchMode('short_break');
            } else {
              switchMode('work');
            }
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    } else {
      clearInterval(timerRef.current);
    }
    return () => clearInterval(timerRef.current);
  }, [isRunning, mode, workDuration, shortBreak, longBreak]);

  if (!isOpen) return null;

  const totalDuration = (mode === 'work' ? workDuration : mode === 'short_break' ? shortBreak : longBreak) * 60;
  const progressPercent = Math.min(100, Math.max(0, ((totalDuration - timeLeft) / totalDuration) * 100));

  const minutes = Math.floor(timeLeft / 60);
  const seconds = timeLeft % 60;
  const formattedTime = `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-xs p-4">
      <div className="bg-white dark:bg-gray-800 rounded-2xl max-w-md w-full flex flex-col shadow-2xl border border-gray-200 dark:border-gray-700 overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-gray-200 dark:border-gray-700 flex items-center justify-between bg-gray-50 dark:bg-gray-850">
          <div className="flex items-center space-x-3">
            <div className="p-2 rounded-lg bg-rose-100 dark:bg-rose-900/50 text-rose-600 dark:text-rose-400">
              <Clock className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-gray-900 dark:text-white flex items-center gap-2">
                Pomodoro Focus Timer
              </h3>
              <p className="text-xs text-gray-500 dark:text-gray-400">Stay in the flow state with structured work blocks</p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-gray-400 hover:text-gray-600 dark:hover:text-gray-200 hover:bg-gray-100 dark:hover:bg-gray-700 rounded-lg transition"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Selector */}
        <div className="p-6 flex flex-col items-center">
          <div className="flex bg-gray-100 dark:bg-gray-700 p-1 rounded-xl mb-6 text-xs font-semibold">
            <button
              onClick={() => switchMode('work')}
              className={`px-4 py-1.5 rounded-lg transition ${mode === 'work' ? 'bg-white dark:bg-gray-850 text-rose-600 dark:text-rose-400 shadow-xs' : 'text-gray-600 dark:text-gray-300'}`}
            >
              Focus (25m)
            </button>
            <button
              onClick={() => switchMode('short_break')}
              className={`px-4 py-1.5 rounded-lg transition ${mode === 'short_break' ? 'bg-white dark:bg-gray-850 text-emerald-600 dark:text-emerald-400 shadow-xs' : 'text-gray-600 dark:text-gray-300'}`}
            >
              Short Break (5m)
            </button>
            <button
              onClick={() => switchMode('long_break')}
              className={`px-4 py-1.5 rounded-lg transition ${mode === 'long_break' ? 'bg-white dark:bg-gray-850 text-indigo-600 dark:text-indigo-400 shadow-xs' : 'text-gray-600 dark:text-gray-300'}`}
            >
              Long Break (15m)
            </button>
          </div>

          {/* Circular Countdown Display */}
          <div className="relative w-48 h-48 flex items-center justify-center mb-6">
            <svg className="w-full h-full transform -rotate-90" viewBox="0 0 100 100">
              <circle
                cx="50"
                cy="50"
                r="44"
                className="stroke-gray-100 dark:stroke-gray-700"
                strokeWidth="7"
                fill="transparent"
              />
              <circle
                cx="50"
                cy="50"
                r="44"
                className={`transition-all duration-1000 ${
                  mode === 'work' ? 'stroke-rose-500' : mode === 'short_break' ? 'stroke-emerald-500' : 'stroke-indigo-500'
                }`}
                strokeWidth="7"
                strokeDasharray={276.46}
                strokeDashoffset={276.46 * (1 - progressPercent / 100)}
                strokeLinecap="round"
                fill="transparent"
              />
            </svg>
            <div className="absolute flex flex-col items-center">
              <span className="text-4xl font-mono font-black text-gray-900 dark:text-white tracking-tight">
                {formattedTime}
              </span>
              <span className="text-xs uppercase font-bold tracking-widest text-gray-400 dark:text-gray-500 mt-1">
                {mode.replace('_', ' ')}
              </span>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center space-x-3 mb-6">
            <button
              onClick={() => {
                setIsRunning(false);
                switchMode(mode);
              }}
              title="Reset Timer"
              className="p-3 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-full transition"
            >
              <RotateCcw className="w-5 h-5" />
            </button>

            <button
              onClick={() => setIsRunning(!isRunning)}
              className={`px-8 py-3.5 rounded-full font-bold text-white shadow-lg transition flex items-center space-x-2 ${
                mode === 'work'
                  ? 'bg-rose-600 hover:bg-rose-700 shadow-rose-500/25'
                  : mode === 'short_break'
                  ? 'bg-emerald-600 hover:bg-emerald-700 shadow-emerald-500/25'
                  : 'bg-indigo-600 hover:bg-indigo-700 shadow-indigo-500/25'
              }`}
            >
              {isRunning ? <Pause className="w-5 h-5" /> : <Play className="w-5 h-5" />}
              <span>{isRunning ? 'Pause' : 'Start Focus'}</span>
            </button>

            <button
              onClick={() => {
                setIsRunning(false);
                if (mode === 'work') switchMode('short_break');
                else switchMode('work');
              }}
              title="Skip Interval"
              className="p-3 bg-gray-100 hover:bg-gray-200 dark:bg-gray-700 dark:hover:bg-gray-600 text-gray-700 dark:text-gray-200 rounded-full transition"
            >
              <SkipForward className="w-5 h-5" />
            </button>
          </div>

          {/* Sound & Streak Banner */}
          <div className="w-full flex items-center justify-between p-3 rounded-xl bg-gray-50 dark:bg-gray-750 border border-gray-100 dark:border-gray-700 text-xs">
            <div className="flex items-center space-x-2 text-amber-600 dark:text-amber-400 font-semibold">
              <Flame className="w-4 h-4" />
              <span>{completedSessions} Pomodoro session{completedSessions === 1 ? '' : 's'} done</span>
            </div>

            <button
              onClick={() => setSoundEnabled(!soundEnabled)}
              className="flex items-center space-x-1.5 text-gray-500 dark:text-gray-400 hover:text-gray-800 dark:hover:text-gray-200 transition"
            >
              {soundEnabled ? <Volume2 className="w-4 h-4 text-indigo-600" /> : <VolumeX className="w-4 h-4" />}
              <span>{soundEnabled ? 'Chime ON' : 'Muted'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}

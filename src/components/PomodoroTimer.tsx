import { useState, useEffect, useRef, useCallback } from 'react'
import { Play, Pause, RotateCcw, Settings, Coffee } from 'lucide-react'

type Phase = 'work' | 'break'

interface Settings {
  workMinutes: number
  breakMinutes: number
}

const DEFAULT_SETTINGS: Settings = {
  workMinutes: 25,
  breakMinutes: 5,
}

export default function PomodoroTimer() {
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS)
  const [draft, setDraft] = useState<Settings>(DEFAULT_SETTINGS)
  const [phase, setPhase] = useState<Phase>('work')
  const [secondsLeft, setSecondsLeft] = useState(DEFAULT_SETTINGS.workMinutes * 60)
  const [running, setRunning] = useState(false)
  const [session, setSession] = useState(0)
  const [showSettings, setShowSettings] = useState(false)
  const intervalRef = useRef<ReturnType<typeof setInterval> | null>(null)

  const totalSeconds = phase === 'work' ? settings.workMinutes * 60 : settings.breakMinutes * 60
  const progress = 1 - secondsLeft / totalSeconds
  const mins = Math.floor(secondsLeft / 60).toString().padStart(2, '0')
  const secs = (secondsLeft % 60).toString().padStart(2, '0')

  const nextPhase = useCallback(() => {
    setRunning(false)
    if (phase === 'work') {
      setPhase('break')
      setSecondsLeft(settings.breakMinutes * 60)
      setSession(s => s + 1)
    } else {
      setPhase('work')
      setSecondsLeft(settings.workMinutes * 60)
    }
  }, [phase, settings])

  useEffect(() => {
    if (running) {
      intervalRef.current = setInterval(() => {
        setSecondsLeft(s => {
          if (s <= 1) { nextPhase(); return 0 }
          return s - 1
        })
      }, 1000)
    } else {
      if (intervalRef.current) clearInterval(intervalRef.current)
    }
    return () => { if (intervalRef.current) clearInterval(intervalRef.current) }
  }, [running, nextPhase])

  function reset() {
    setRunning(false)
    setPhase('work')
    setSecondsLeft(settings.workMinutes * 60)
  }

  function applySettings() {
    setSettings(draft)
    setRunning(false)
    setPhase('work')
    setSecondsLeft(draft.workMinutes * 60)
    setShowSettings(false)
  }

  const circumference = 2 * Math.PI * 54
  const strokeDashoffset = circumference * (1 - progress)

  return (
    <div className="max-w-sm mx-auto">
      <div className="mb-6 flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Pomodoro Timer</h3>
        <button
          onClick={() => { setDraft(settings); setShowSettings(!showSettings) }}
          className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
        >
          <Settings className="w-4 h-4" />
        </button>
      </div>

      {showSettings && (
        <div className="bg-white border border-gray-200 rounded-2xl p-5 mb-5 shadow-sm">
          <h4 className="text-sm font-medium text-gray-700 mb-4">Timer Settings</h4>
          <div className="space-y-4">
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Work Duration (minutes)</label>
              <input
                type="number"
                value={draft.workMinutes}
                onChange={e => setDraft(d => ({ ...d, workMinutes: Math.max(1, parseInt(e.target.value) || 1) }))}
                min="1"
                max="120"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-gray-600 mb-1">Break Duration (minutes)</label>
              <input
                type="number"
                value={draft.breakMinutes}
                onChange={e => setDraft(d => ({ ...d, breakMinutes: Math.max(1, parseInt(e.target.value) || 1) }))}
                min="1"
                max="60"
                className="w-full px-3 py-2 border border-gray-300 rounded-lg text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
          </div>
          <div className="flex gap-2 mt-4">
            <button onClick={() => setShowSettings(false)} className="flex-1 py-2 text-sm border border-gray-200 rounded-xl text-gray-600 hover:bg-gray-50 transition-colors">
              Cancel
            </button>
            <button onClick={applySettings} className="flex-1 py-2 text-sm bg-primary-600 text-white rounded-xl hover:bg-primary-700 transition-colors font-medium">
              Apply
            </button>
          </div>
        </div>
      )}

      {/* Phase indicator */}
      <div className="flex justify-center gap-2 mb-6">
        <button
          onClick={() => { if (!running) { setPhase('work'); setSecondsLeft(settings.workMinutes * 60) } }}
          className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors ${
            phase === 'work' ? 'bg-primary-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          Work
        </button>
        <button
          onClick={() => { if (!running) { setPhase('break'); setSecondsLeft(settings.breakMinutes * 60) } }}
          className={`px-4 py-1.5 rounded-full text-xs font-medium transition-colors flex items-center gap-1.5 ${
            phase === 'break' ? 'bg-secondary-600 text-white' : 'bg-gray-100 text-gray-500 hover:bg-gray-200'
          }`}
        >
          <Coffee className="w-3 h-3" />
          Break
        </button>
      </div>

      {/* Circular timer */}
      <div className="flex justify-center mb-6">
        <div className="relative">
          <svg width="140" height="140" className="-rotate-90">
            <circle cx="70" cy="70" r="54" fill="none" stroke="#e5e7eb" strokeWidth="8" />
            <circle
              cx="70" cy="70" r="54"
              fill="none"
              stroke={phase === 'work' ? '#2563eb' : '#16a34a'}
              strokeWidth="8"
              strokeLinecap="round"
              strokeDasharray={circumference}
              strokeDashoffset={strokeDashoffset}
              className="transition-all duration-1000"
            />
          </svg>
          <div className="absolute inset-0 flex flex-col items-center justify-center">
            <span className="text-3xl font-bold text-gray-900 tabular-nums">{mins}:{secs}</span>
            <span className="text-xs text-gray-400 mt-0.5 capitalize">{phase}</span>
          </div>
        </div>
      </div>

      {/* Controls */}
      <div className="flex justify-center gap-3">
        <button
          onClick={reset}
          className="p-3 bg-gray-100 hover:bg-gray-200 rounded-2xl transition-colors text-gray-600"
        >
          <RotateCcw className="w-5 h-5" />
        </button>
        <button
          onClick={() => setRunning(r => !r)}
          className={`flex items-center gap-2 px-8 py-3 rounded-2xl font-medium text-sm transition-colors ${
            phase === 'work'
              ? 'bg-primary-600 hover:bg-primary-700 text-white'
              : 'bg-secondary-600 hover:bg-secondary-700 text-white'
          }`}
        >
          {running ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
          {running ? 'Pause' : 'Start'}
        </button>
      </div>

      {session > 0 && (
        <p className="text-center text-xs text-gray-400 mt-4">
          {session} session{session !== 1 ? 's' : ''} completed today
        </p>
      )}
    </div>
  )
}

import { useState, useRef } from 'react'
import { Upload, FileText, Clock, Loader2, Sparkles } from 'lucide-react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

interface UploadSectionProps {
  onProcessed: (lectureId: string, processedId: string) => void
}

export default function UploadSection({ onProcessed }: UploadSectionProps) {
  const { user } = useAuth()
  const [title, setTitle] = useState('')
  const [content, setContent] = useState('')
  const [expectedMinutes, setExpectedMinutes] = useState('')
  const [uploading, setUploading] = useState(false)
  const [dragOver, setDragOver] = useState(false)
  const [error, setError] = useState('')
  const fileRef = useRef<HTMLInputElement>(null)

  async function handleFile(file: File) {
    const text = await file.text()
    setContent(text)
    if (!title) setTitle(file.name.replace(/\.[^/.]+$/, ''))
  }

  function onDrop(e: React.DragEvent) {
    e.preventDefault()
    setDragOver(false)
    const file = e.dataTransfer.files[0]
    if (file) handleFile(file)
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault()
    if (!content.trim()) { setError('Please enter or upload lecture content.'); return }
    if (!user) return
    setError('')
    setUploading(true)

    try {
      // Save lecture
      const { data: lecture, error: lectureErr } = await supabase
        .from('lectures')
        .insert({
          user_id: user.id,
          title: title.trim() || 'Untitled Lecture',
          content: content.trim(),
          expected_duration_minutes: expectedMinutes ? parseInt(expectedMinutes) : null,
        })
        .select()
        .single()

      if (lectureErr) throw lectureErr

      // Create processed_lectures record with pending status
      const { data: processed, error: procErr } = await supabase
        .from('processed_lectures')
        .insert({
          lecture_id: lecture.id,
          user_id: user.id,
          status: 'processing',
        })
        .select()
        .single()

      if (procErr) throw procErr

      // Call edge function
      const response = await fetch(
        `${import.meta.env.VITE_SUPABASE_URL}/functions/v1/process-lecture`,
        {
          method: 'POST',
          headers: {
            'Authorization': `Bearer ${import.meta.env.VITE_SUPABASE_ANON_KEY}`,
            'Content-Type': 'application/json',
          },
          body: JSON.stringify({ lectureId: lecture.id, processedId: processed.id }),
        }
      )

      if (!response.ok) {
        const errText = await response.text()
        throw new Error(errText || 'Processing failed')
      }

      onProcessed(lecture.id, processed.id)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'An error occurred')
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h2 className="text-2xl font-bold text-gray-900">Upload Lecture</h2>
        <p className="text-gray-500 text-sm mt-1">Paste your lecture text or upload a file to generate study materials</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Title */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1">Lecture Title</label>
          <input
            type="text"
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder="e.g. Introduction to Organic Chemistry"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
          />
        </div>

        {/* Expected time */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1.5">
            <Clock className="w-4 h-4 text-gray-400" />
            Expected Time to Finish (minutes)
          </label>
          <input
            type="number"
            value={expectedMinutes}
            onChange={e => setExpectedMinutes(e.target.value)}
            placeholder="e.g. 45"
            min="1"
            max="600"
            className="w-full px-4 py-2.5 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition"
          />
          <p className="text-xs text-gray-400 mt-1">Optional — helps plan your Pomodoro sessions</p>
        </div>

        {/* File drop zone */}
        <div
          onDragOver={e => { e.preventDefault(); setDragOver(true) }}
          onDragLeave={() => setDragOver(false)}
          onDrop={onDrop}
          onClick={() => fileRef.current?.click()}
          className={`border-2 border-dashed rounded-xl p-6 text-center cursor-pointer transition-colors ${
            dragOver ? 'border-primary-400 bg-primary-50' : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50'
          }`}
        >
          <input
            ref={fileRef}
            type="file"
            accept=".txt,.md,.pdf"
            className="hidden"
            onChange={e => e.target.files?.[0] && handleFile(e.target.files[0])}
          />
          <Upload className="w-8 h-8 text-gray-400 mx-auto mb-2" />
          <p className="text-sm font-medium text-gray-600">Drop a file or click to browse</p>
          <p className="text-xs text-gray-400 mt-1">.txt, .md, .pdf supported</p>
        </div>

        {/* Text area */}
        <div>
          <label className="block text-sm font-medium text-gray-700 mb-1 flex items-center gap-1.5">
            <FileText className="w-4 h-4 text-gray-400" />
            Lecture Content
          </label>
          <textarea
            value={content}
            onChange={e => setContent(e.target.value)}
            placeholder="Paste your lecture notes, slides text, or any study material here..."
            rows={10}
            className="w-full px-4 py-3 border border-gray-300 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500 focus:border-transparent transition resize-none font-mono"
          />
          {content && (
            <p className="text-xs text-gray-400 mt-1">{content.length.toLocaleString()} characters</p>
          )}
        </div>

        {error && (
          <div className="bg-red-50 border border-red-200 rounded-xl px-4 py-3 text-sm text-red-600">
            {error}
          </div>
        )}

        <button
          type="submit"
          disabled={uploading || !content.trim()}
          className="w-full flex items-center justify-center gap-2 bg-primary-600 hover:bg-primary-700 disabled:opacity-60 text-white font-medium py-3 rounded-xl transition-colors"
        >
          {uploading ? (
            <><Loader2 className="w-4 h-4 animate-spin" /> Processing...</>
          ) : (
            <><Sparkles className="w-4 h-4" /> Generate Study Materials</>
          )}
        </button>
      </form>
    </div>
  )
}

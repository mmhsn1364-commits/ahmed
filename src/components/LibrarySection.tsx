import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { Loader2, RefreshCw, BookOpen, Trash2, Clock, ChevronRight } from 'lucide-react'
import { useAuth } from '../contexts/AuthContext'

interface LibraryItem {
  id: string
  user_id: string
  lecture_id: string
  title: string
  created_at: string
  lecture: { expected_duration_minutes: number | null }
  processed: { id: string; status: string } | null
}

interface LibrarySectionProps {
  onOpen: (lectureId: string, processedId: string) => void
  refreshKey?: number
}

export default function LibrarySection({ onOpen, refreshKey = 0 }: LibrarySectionProps) {
  const { user } = useAuth()
  const [items, setItems] = useState<LibraryItem[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')

  const fetchLibrary = useCallback(async () => {
    if (!user) return
    setLoading(true)
    setError('')
    try {
      const { data, error: fetchErr } = await supabase
        .from('library_items')
        .select(`
          id,
          user_id,
          lecture_id,
          title,
          created_at,
          lecture:lectures(expected_duration_minutes),
          processed:processed_lectures(id, status)
        `)
        .eq('user_id', user.id)
        .order('created_at', { ascending: false })

      if (fetchErr) throw fetchErr

      // processed_lectures is 1:many via lecture_id but we want the latest one
      const normalized = (data ?? []).map((item: Record<string, unknown>) => {
        const processedRaw = item.processed
        let processed: { id: string; status: string } | null = null
        if (Array.isArray(processedRaw) && processedRaw.length > 0) {
          processed = processedRaw[0] as { id: string; status: string }
        } else if (processedRaw && typeof processedRaw === 'object' && 'id' in (processedRaw as object)) {
          processed = processedRaw as { id: string; status: string }
        }
        const lectureRaw = item.lecture
        const lecture = Array.isArray(lectureRaw) ? lectureRaw[0] : lectureRaw
        return { ...item, processed, lecture } as LibraryItem
      })

      setItems(normalized)
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load library')
    } finally {
      setLoading(false)
    }
  }, [user])

  useEffect(() => {
    fetchLibrary()
  }, [fetchLibrary, refreshKey])

  async function deleteItem(id: string) {
    const { error } = await supabase.from('library_items').delete().eq('id', id)
    if (!error) setItems(prev => prev.filter(i => i.id !== id))
  }

  if (loading) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <Loader2 className="w-8 h-8 animate-spin text-primary-400 mb-3" />
        <p className="text-sm">Loading your library...</p>
      </div>
    )
  }

  if (error) {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm font-medium text-gray-700 mb-1">Could not load library</p>
        <p className="text-xs text-gray-400 mb-4">{error}</p>
        <button
          onClick={fetchLibrary}
          className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    )
  }

  if (items.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center py-20 text-center">
        <div className="w-16 h-16 bg-gray-100 rounded-2xl flex items-center justify-center mb-4">
          <BookOpen className="w-8 h-8 text-gray-300" />
        </div>
        <p className="text-sm font-medium text-gray-600">Your library is empty</p>
        <p className="text-xs text-gray-400 mt-1">Process a lecture and it will appear here automatically</p>
      </div>
    )
  }

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">My Library</h3>
        <span className="text-xs text-gray-400">{items.length} lecture{items.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="space-y-3">
        {items.map(item => (
          <div
            key={item.id}
            className="bg-white border border-gray-200 rounded-2xl p-4 hover:border-primary-300 transition-colors group"
          >
            <div className="flex items-start justify-between gap-3">
              <div className="flex-1 min-w-0">
                <h4 className="font-medium text-gray-900 text-sm truncate">{item.title}</h4>
                <div className="flex items-center gap-3 mt-1.5">
                  <span className="text-xs text-gray-400">
                    {new Date(item.created_at).toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}
                  </span>
                  {item.lecture?.expected_duration_minutes && (
                    <span className="flex items-center gap-1 text-xs text-amber-600">
                      <Clock className="w-3 h-3" />
                      {item.lecture.expected_duration_minutes} min
                    </span>
                  )}
                  {item.processed && (
                    <span className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                      item.processed.status === 'done'
                        ? 'bg-green-100 text-green-700'
                        : item.processed.status === 'error'
                        ? 'bg-red-100 text-red-700'
                        : 'bg-amber-100 text-amber-700'
                    }`}>
                      {item.processed.status === 'done' ? 'Ready' : item.processed.status === 'error' ? 'Error' : 'Processing'}
                    </span>
                  )}
                </div>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <button
                  onClick={() => deleteItem(item.id)}
                  className="p-1.5 text-gray-300 hover:text-red-400 transition-colors opacity-0 group-hover:opacity-100"
                  title="Remove from library"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
                {item.processed && item.processed.status === 'done' && (
                  <button
                    onClick={() => onOpen(item.lecture_id, item.processed!.id)}
                    className="flex items-center gap-1.5 text-xs font-medium text-primary-600 hover:text-primary-700 bg-primary-50 hover:bg-primary-100 px-3 py-1.5 rounded-lg transition-colors"
                  >
                    Open <ChevronRight className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

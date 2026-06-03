import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { Loader2, RefreshCw } from 'lucide-react'

interface SummaryProps {
  processedId: string
}

export default function SummarySection({ processedId }: SummaryProps) {
  const [summary, setSummary] = useState('')
  const [status, setStatus] = useState<'loading' | 'processing' | 'done' | 'error'>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  const poll = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('processed_lectures')
        .select('status, summary, error_message')
        .eq('id', processedId)
        .maybeSingle()
      if (error) throw error
      if (!data) { setStatus('error'); setErrorMsg('Record not found'); return }
      if (data.status === 'done') { setSummary(data.summary || ''); setStatus('done') }
      else if (data.status === 'error') { setStatus('error'); setErrorMsg(data.error_message || 'Processing failed') }
      else setStatus('processing')
    } catch (err) {
      setStatus('error')
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load')
    }
  }, [processedId])

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    let cancelled = false
    async function start() {
      await poll()
      interval = setInterval(async () => {
        if (cancelled) return
        const { data } = await supabase.from('processed_lectures').select('status').eq('id', processedId).maybeSingle()
        if (data?.status === 'done' || data?.status === 'error') {
          clearInterval(interval)
          if (!cancelled) await poll()
        }
      }, 3000)
    }
    start()
    return () => { cancelled = true; clearInterval(interval) }
  }, [processedId, poll])

  if (status === 'loading' || status === 'processing') {
    return (
      <div className="flex flex-col items-center justify-center py-12 text-gray-400">
        <Loader2 className="w-7 h-7 animate-spin text-primary-400 mb-3" />
        <p className="text-sm">{status === 'loading' ? 'Loading summary...' : 'Generating summary...'}</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-center py-12 text-center">
        <p className="text-sm text-gray-600 mb-3">{errorMsg}</p>
        <button onClick={poll} className="flex items-center gap-2 text-sm text-primary-600 font-medium">
          <RefreshCw className="w-4 h-4" /> Retry
        </button>
      </div>
    )
  }

  return (
    <div>
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Summary</h3>
      <div className="prose prose-sm max-w-none">
        {summary.split('\n').filter(p => p.trim()).map((para, i) => (
          <p key={i} className="text-gray-700 leading-relaxed mb-3">{para}</p>
        ))}
      </div>
    </div>
  )
}

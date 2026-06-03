import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { Loader2, RefreshCw, Languages, AlignLeft } from 'lucide-react'

interface ExplanationProps {
  processedId: string
}

type Status = 'loading' | 'processing' | 'done' | 'error'

export default function ExplanationSection({ processedId }: ExplanationProps) {
  const [explanationEn, setExplanationEn] = useState('')
  const [explanationAr, setExplanationAr] = useState('')
  const [status, setStatus] = useState<Status>('loading')
  const [errorMsg, setErrorMsg] = useState('')

  const poll = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('processed_lectures')
        .select('status, explanation_en, explanation_ar, error_message')
        .eq('id', processedId)
        .maybeSingle()

      if (error) throw error
      if (!data) { setStatus('error'); setErrorMsg('Record not found'); return }

      if (data.status === 'done') {
        setExplanationEn(data.explanation_en || '')
        setExplanationAr(data.explanation_ar || '')
        setStatus('done')
      } else if (data.status === 'error') {
        setStatus('error')
        setErrorMsg(data.error_message || 'Processing failed')
      } else {
        setStatus('processing')
      }
    } catch (err) {
      setStatus('error')
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load explanation')
    }
  }, [processedId])

  useEffect(() => {
    let interval: ReturnType<typeof setInterval>
    let cancelled = false

    async function start() {
      await poll()
      interval = setInterval(async () => {
        if (cancelled) return
        const { data } = await supabase
          .from('processed_lectures')
          .select('status')
          .eq('id', processedId)
          .maybeSingle()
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
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <Loader2 className="w-8 h-8 animate-spin text-primary-400 mb-3" />
        <p className="text-sm font-medium text-gray-600">
          {status === 'loading' ? 'Loading explanation...' : 'Generating explanation...'}
        </p>
        {status === 'processing' && (
          <p className="text-xs text-gray-400 mt-1">This usually takes 15–30 seconds</p>
        )}
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <p className="text-sm font-medium text-gray-700 mb-1">Failed to load explanation</p>
        <p className="text-xs text-gray-400 mb-4">{errorMsg}</p>
        <button onClick={poll} className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium">
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    )
  }

  if (!explanationEn && !explanationAr) {
    return (
      <div className="text-center py-16 text-gray-400 text-sm">
        No explanation was generated for this lecture.
      </div>
    )
  }

  // Split into paragraphs / sections for display
  const enParagraphs = explanationEn.split('\n').filter(p => p.trim())
  const arParagraphs = explanationAr.split('\n').filter(p => p.trim())

  return (
    <div className="space-y-6">
      <h3 className="text-lg font-semibold text-gray-900">Explanation</h3>

      <div className="space-y-4">
        {enParagraphs.map((para, idx) => (
          <div key={idx} className="rounded-2xl border border-gray-200 overflow-hidden shadow-sm">
            {/* English */}
            <div className="px-5 py-4 bg-white">
              <div className="flex items-center gap-2 mb-2">
                <AlignLeft className="w-4 h-4 text-primary-500" />
                <span className="text-xs font-medium text-primary-600 uppercase tracking-wide">English</span>
              </div>
              <p className="text-sm text-gray-800 leading-relaxed">{para}</p>
            </div>

            {/* Arabic translation directly below */}
            {arParagraphs[idx] && (
              <div className="px-5 py-4 bg-secondary-50 border-t border-gray-100">
                <div className="flex items-center justify-end gap-2 mb-2">
                  <span className="text-xs font-medium text-secondary-600 uppercase tracking-wide">العربية</span>
                  <Languages className="w-4 h-4 text-secondary-500" />
                </div>
                <p className="arabic-text text-sm text-gray-800">{arParagraphs[idx]}</p>
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  )
}

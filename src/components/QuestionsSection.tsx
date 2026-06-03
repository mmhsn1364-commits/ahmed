import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { CheckCircle, XCircle, ChevronDown, ChevronUp, Loader2, RefreshCw } from 'lucide-react'

interface Question {
  question: string
  options: string[]
  correct_answer: number
  explanation: string
}

interface QuestionsProps {
  processedId: string
}

type Status = 'loading' | 'processing' | 'done' | 'error'

export default function QuestionsSection({ processedId }: QuestionsProps) {
  const [questions, setQuestions] = useState<Question[]>([])
  const [status, setStatus] = useState<Status>('loading')
  const [errorMsg, setErrorMsg] = useState('')
  const [selected, setSelected] = useState<Record<number, number>>({})
  const [revealed, setRevealed] = useState<Record<number, boolean>>({})
  const [expandedExplanations, setExpandedExplanations] = useState<Record<number, boolean>>({})

  const poll = useCallback(async () => {
    try {
      const { data, error } = await supabase
        .from('processed_lectures')
        .select('status, questions, error_message')
        .eq('id', processedId)
        .maybeSingle()

      if (error) throw error
      if (!data) { setStatus('error'); setErrorMsg('Record not found'); return }

      const dbStatus = data.status as string

      if (dbStatus === 'done') {
        // Safely parse questions from JSONB
        let parsed: Question[] = []
        const raw = data.questions
        if (Array.isArray(raw)) {
          parsed = raw as Question[]
        } else if (typeof raw === 'string') {
          try { parsed = JSON.parse(raw) } catch { parsed = [] }
        }
        setQuestions(parsed)
        setStatus('done')
      } else if (dbStatus === 'error') {
        setStatus('error')
        setErrorMsg(data.error_message || 'Processing failed')
      } else {
        setStatus('processing')
      }
    } catch (err) {
      setStatus('error')
      setErrorMsg(err instanceof Error ? err.message : 'Failed to load questions')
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
          await poll()
        }
      }, 3000)
    }

    start()
    return () => { cancelled = true; clearInterval(interval) }
  }, [processedId, poll])

  function selectAnswer(qIdx: number, optIdx: number) {
    if (revealed[qIdx]) return
    setSelected(prev => ({ ...prev, [qIdx]: optIdx }))
  }

  function revealAnswer(qIdx: number) {
    setRevealed(prev => ({ ...prev, [qIdx]: true }))
  }

  function toggleExplanation(qIdx: number) {
    setExpandedExplanations(prev => ({ ...prev, [qIdx]: !prev[qIdx] }))
  }

  if (status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <Loader2 className="w-8 h-8 animate-spin mb-3" />
        <p className="text-sm">Loading questions...</p>
      </div>
    )
  }

  if (status === 'processing') {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-gray-400">
        <div className="relative mb-4">
          <Loader2 className="w-10 h-10 animate-spin text-primary-400" />
        </div>
        <p className="text-sm font-medium text-gray-600">Still preparing questions...</p>
        <p className="text-xs text-gray-400 mt-1">This usually takes 15–30 seconds</p>
      </div>
    )
  }

  if (status === 'error') {
    return (
      <div className="flex flex-col items-center justify-center py-16 text-center">
        <XCircle className="w-10 h-10 text-red-400 mb-3" />
        <p className="text-sm font-medium text-gray-700">Failed to load questions</p>
        <p className="text-xs text-gray-400 mt-1 mb-4">{errorMsg}</p>
        <button
          onClick={poll}
          className="flex items-center gap-2 text-sm text-primary-600 hover:text-primary-700 font-medium"
        >
          <RefreshCw className="w-4 h-4" /> Try Again
        </button>
      </div>
    )
  }

  if (questions.length === 0) {
    return (
      <div className="text-center py-16 text-gray-400">
        <p className="text-sm">No questions were generated for this lecture.</p>
      </div>
    )
  }

  const answered = Object.keys(revealed).length
  const correct = Object.entries(revealed)
    .filter(([i, isRevealed]) => isRevealed && selected[Number(i)] === questions[Number(i)]?.correct_answer)
    .length

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between">
        <h3 className="text-lg font-semibold text-gray-900">Quiz Questions</h3>
        {answered > 0 && (
          <span className="text-sm text-gray-500">
            {correct}/{answered} correct
          </span>
        )}
      </div>

      {questions.map((q, qIdx) => {
        const isRevealed = revealed[qIdx]
        const sel = selected[qIdx]
        const isCorrect = sel === q.correct_answer

        return (
          <div key={qIdx} className="bg-white border border-gray-200 rounded-2xl p-5 shadow-sm">
            <p className="font-medium text-gray-900 mb-4 leading-relaxed">
              <span className="text-primary-600 font-semibold mr-2">Q{qIdx + 1}.</span>
              {q.question}
            </p>

            <div className="space-y-2 mb-4">
              {q.options.map((opt, optIdx) => {
                let btnClass = 'w-full text-left px-4 py-2.5 rounded-xl border text-sm transition-all '
                if (!isRevealed) {
                  btnClass += sel === optIdx
                    ? 'border-primary-400 bg-primary-50 text-primary-800 font-medium'
                    : 'border-gray-200 hover:border-primary-300 hover:bg-gray-50 text-gray-700'
                } else {
                  if (optIdx === q.correct_answer) {
                    btnClass += 'border-green-400 bg-green-50 text-green-800 font-medium'
                  } else if (optIdx === sel && sel !== q.correct_answer) {
                    btnClass += 'border-red-300 bg-red-50 text-red-700'
                  } else {
                    btnClass += 'border-gray-100 text-gray-400'
                  }
                }

                return (
                  <button key={optIdx} onClick={() => selectAnswer(qIdx, optIdx)} className={btnClass}>
                    <span className="font-medium mr-2">{String.fromCharCode(65 + optIdx)}.</span>
                    {opt}
                    {isRevealed && optIdx === q.correct_answer && (
                      <CheckCircle className="inline-block w-4 h-4 text-green-500 ml-2" />
                    )}
                    {isRevealed && optIdx === sel && sel !== q.correct_answer && (
                      <XCircle className="inline-block w-4 h-4 text-red-400 ml-2" />
                    )}
                  </button>
                )
              })}
            </div>

            {!isRevealed ? (
              <button
                onClick={() => revealAnswer(qIdx)}
                disabled={sel === undefined}
                className="text-sm text-primary-600 hover:text-primary-700 font-medium disabled:opacity-40 disabled:cursor-not-allowed"
              >
                Check Answer
              </button>
            ) : (
              <div>
                <div className={`flex items-center gap-1.5 text-sm font-medium mb-2 ${isCorrect ? 'text-green-600' : 'text-red-600'}`}>
                  {isCorrect ? <CheckCircle className="w-4 h-4" /> : <XCircle className="w-4 h-4" />}
                  {isCorrect ? 'Correct!' : 'Incorrect'}
                </div>
                {q.explanation && (
                  <div>
                    <button
                      onClick={() => toggleExplanation(qIdx)}
                      className="flex items-center gap-1 text-xs text-gray-500 hover:text-gray-700 transition-colors"
                    >
                      {expandedExplanations[qIdx] ? <ChevronUp className="w-3 h-3" /> : <ChevronDown className="w-3 h-3" />}
                      {expandedExplanations[qIdx] ? 'Hide' : 'Show'} explanation
                    </button>
                    {expandedExplanations[qIdx] && (
                      <p className="mt-2 text-sm text-gray-600 bg-gray-50 rounded-xl px-4 py-3 leading-relaxed">
                        {q.explanation}
                      </p>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

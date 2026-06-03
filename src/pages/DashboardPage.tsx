import { useState } from 'react'
import { useAuth } from '../contexts/AuthContext'
import { supabase } from '../lib/supabase'
import UploadSection from '../components/UploadSection'
import QuestionsSection from '../components/QuestionsSection'
import ExplanationSection from '../components/ExplanationSection'
import LibrarySection from '../components/LibrarySection'
import PomodoroTimer from '../components/PomodoroTimer'
import SummarySection from '../components/SummarySection'
import { BookOpen, Upload, Library, Timer, FileText, LogOut, HelpCircle, ShieldCheck, Languages, BookMarked } from 'lucide-react'

type Tab = 'upload' | 'library' | 'pomodoro'
type StudyTab = 'summary' | 'explanation' | 'questions'

interface ActiveStudy {
  lectureId: string
  processedId: string
  title?: string
}

export default function DashboardPage() {
  const { user, profile, signOut } = useAuth()
  const [tab, setTab] = useState<Tab>('upload')
  const [study, setStudy] = useState<ActiveStudy | null>(null)
  const [studyTab, setStudyTab] = useState<StudyTab>('summary')
  const [libraryRefresh, setLibraryRefresh] = useState(0)

  async function handleProcessed(lectureId: string, processedId: string) {
    // Auto-save to library
    const { data: lecture } = await supabase.from('lectures').select('title').eq('id', lectureId).maybeSingle()
    await supabase.from('library_items').upsert({
      user_id: user!.id,
      lecture_id: lectureId,
      title: lecture?.title || 'Untitled Lecture',
    }, { onConflict: 'user_id,lecture_id' })

    setStudy({ lectureId, processedId, title: lecture?.title })
    setStudyTab('summary')
    setLibraryRefresh(r => r + 1)
  }

  function openFromLibrary(lectureId: string, processedId: string) {
    setStudy({ lectureId, processedId })
    setStudyTab('summary')
    setTab('upload')
  }

  const navItems = [
    { id: 'upload' as Tab, label: 'Lecture', icon: Upload },
    { id: 'library' as Tab, label: 'Library', icon: Library },
    { id: 'pomodoro' as Tab, label: 'Timer', icon: Timer },
  ]

  const studyTabs = [
    { id: 'summary' as StudyTab, label: 'Summary', icon: FileText },
    { id: 'explanation' as StudyTab, label: 'Explanation', icon: Languages },
    { id: 'questions' as StudyTab, label: 'Questions', icon: HelpCircle },
  ]

  return (
    <div className="min-h-screen bg-gray-50 flex">
      {/* Sidebar */}
      <aside className="w-56 bg-white border-r border-gray-100 flex flex-col py-6 px-3 shrink-0">
        <div className="flex items-center gap-2.5 px-3 mb-8">
          <div className="w-8 h-8 bg-primary-600 rounded-xl flex items-center justify-center">
            <BookOpen className="w-4 h-4 text-white" />
          </div>
          <span className="font-semibold text-gray-900">LectureAI</span>
        </div>

        <nav className="flex-1 space-y-1">
          {navItems.map(item => (
            <button
              key={item.id}
              onClick={() => setTab(item.id)}
              className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium transition-colors ${
                tab === item.id
                  ? 'bg-primary-50 text-primary-700'
                  : 'text-gray-500 hover:text-gray-800 hover:bg-gray-50'
              }`}
            >
              <item.icon className="w-4 h-4" />
              {item.label}
            </button>
          ))}
        </nav>

        <div className="pt-4 border-t border-gray-100 space-y-1">
          {profile?.is_admin && (
            <a
              href="/admin"
              className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium text-amber-600 hover:bg-amber-50 transition-colors"
            >
              <ShieldCheck className="w-4 h-4" />
              Admin Panel
            </a>
          )}
          <div className="px-3 py-2">
            <p className="text-xs text-gray-400 truncate">{user?.email}</p>
            {profile?.is_guest && (
              <span className="text-xs text-amber-600 bg-amber-50 px-1.5 py-0.5 rounded mt-1 inline-block">Guest</span>
            )}
          </div>
          <button
            onClick={signOut}
            className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm text-gray-500 hover:text-red-600 hover:bg-red-50 transition-colors"
          >
            <LogOut className="w-4 h-4" />
            Sign Out
          </button>
        </div>
      </aside>

      {/* Main content */}
      <main className="flex-1 overflow-auto">
        <div className="max-w-3xl mx-auto px-6 py-8">
          {tab === 'upload' && (
            <div className="space-y-8">
              <UploadSection onProcessed={handleProcessed} />

              {study && (
                <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
                  <div className="border-b border-gray-100 px-6 py-4 flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      <BookMarked className="w-4 h-4 text-primary-500" />
                      <h3 className="font-semibold text-gray-900 text-sm truncate">{study.title || 'Study Materials'}</h3>
                    </div>
                  </div>

                  <div className="flex border-b border-gray-100 px-6 pt-1">
                    {studyTabs.map(st => (
                      <button
                        key={st.id}
                        onClick={() => setStudyTab(st.id)}
                        className={`flex items-center gap-1.5 px-4 py-3 text-xs font-medium border-b-2 transition-colors mr-1 ${
                          studyTab === st.id
                            ? 'border-primary-600 text-primary-700'
                            : 'border-transparent text-gray-500 hover:text-gray-700'
                        }`}
                      >
                        <st.icon className="w-3.5 h-3.5" />
                        {st.label}
                      </button>
                    ))}
                  </div>

                  <div className="p-6">
                    {studyTab === 'summary' && <SummarySection processedId={study.processedId} />}
                    {studyTab === 'explanation' && <ExplanationSection processedId={study.processedId} />}
                    {studyTab === 'questions' && <QuestionsSection processedId={study.processedId} />}
                  </div>
                </div>
              )}
            </div>
          )}

          {tab === 'library' && (
            <LibrarySection onOpen={openFromLibrary} refreshKey={libraryRefresh} />
          )}

          {tab === 'pomodoro' && (
            <div className="bg-white rounded-2xl border border-gray-200 shadow-sm p-8">
              <PomodoroTimer />
            </div>
          )}
        </div>
      </main>
    </div>
  )
}

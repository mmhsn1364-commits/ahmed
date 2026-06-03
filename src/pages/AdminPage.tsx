import { useState, useEffect, useCallback } from 'react'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import {
  ShieldCheck, Users, Search, Lock, Unlock, ArrowLeft,
  Loader2, RefreshCw, UserCheck, UserX, Crown
} from 'lucide-react'

interface Profile {
  id: string
  email: string
  is_admin: boolean
  is_blocked: boolean
  is_guest: boolean
  created_at: string
}

export default function AdminPage() {
  const { signOut } = useAuth()
  const [profiles, setProfiles] = useState<Profile[]>([])
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState('')
  const [search, setSearch] = useState('')
  const [actionLoading, setActionLoading] = useState<string | null>(null)

  const fetchUsers = useCallback(async () => {
    setLoading(true)
    setError('')
    try {
      const { data, error: fetchErr } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false })
      if (fetchErr) throw fetchErr
      setProfiles(data as Profile[])
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to load users')
    } finally {
      setLoading(false)
    }
  }, [])

  useEffect(() => { fetchUsers() }, [fetchUsers])

  async function toggleBlocked(profile: Profile) {
    setActionLoading(profile.id)
    const { error } = await supabase
      .from('profiles')
      .update({ is_blocked: !profile.is_blocked })
      .eq('id', profile.id)
    if (!error) {
      setProfiles(prev => prev.map(p => p.id === profile.id ? { ...p, is_blocked: !p.is_blocked } : p))
    }
    setActionLoading(null)
  }

  async function toggleAdmin(profile: Profile) {
    setActionLoading(profile.id + '_admin')
    const { error } = await supabase
      .from('profiles')
      .update({ is_admin: !profile.is_admin })
      .eq('id', profile.id)
    if (!error) {
      setProfiles(prev => prev.map(p => p.id === profile.id ? { ...p, is_admin: !p.is_admin } : p))
    }
    setActionLoading(null)
  }

  const filtered = profiles.filter(p =>
    p.email.toLowerCase().includes(search.toLowerCase())
  )

  const stats = {
    total: profiles.length,
    active: profiles.filter(p => !p.is_blocked).length,
    blocked: profiles.filter(p => p.is_blocked).length,
    guests: profiles.filter(p => p.is_guest).length,
    admins: profiles.filter(p => p.is_admin).length,
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <header className="bg-white border-b border-gray-100 sticky top-0 z-10">
        <div className="max-w-6xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <a href="/" className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors">
              <ArrowLeft className="w-4 h-4" />
            </a>
            <div className="flex items-center gap-2">
              <div className="w-8 h-8 bg-amber-500 rounded-xl flex items-center justify-center">
                <ShieldCheck className="w-4 h-4 text-white" />
              </div>
              <div>
                <h1 className="font-semibold text-gray-900 text-sm">Admin Dashboard</h1>
                <p className="text-xs text-gray-400">User management</p>
              </div>
            </div>
          </div>
          <button
            onClick={signOut}
            className="text-sm text-gray-500 hover:text-red-600 transition-colors"
          >
            Sign Out
          </button>
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 py-8">
        {/* Stats */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 mb-8">
          {[
            { label: 'Total Users', value: stats.total, icon: Users, color: 'bg-primary-50 text-primary-700' },
            { label: 'Active', value: stats.active, icon: UserCheck, color: 'bg-green-50 text-green-700' },
            { label: 'Blocked', value: stats.blocked, icon: UserX, color: 'bg-red-50 text-red-700' },
            { label: 'Guests', value: stats.guests, icon: Users, color: 'bg-amber-50 text-amber-700' },
            { label: 'Admins', value: stats.admins, icon: Crown, color: 'bg-orange-50 text-orange-700' },
          ].map(stat => (
            <div key={stat.label} className="bg-white rounded-2xl border border-gray-200 p-4">
              <div className={`w-8 h-8 rounded-xl flex items-center justify-center mb-2 ${stat.color}`}>
                <stat.icon className="w-4 h-4" />
              </div>
              <p className="text-2xl font-bold text-gray-900">{stat.value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{stat.label}</p>
            </div>
          ))}
        </div>

        {/* User table */}
        <div className="bg-white rounded-2xl border border-gray-200 shadow-sm overflow-hidden">
          <div className="px-6 py-4 border-b border-gray-100 flex items-center gap-3">
            <div className="relative flex-1 max-w-xs">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-400" />
              <input
                type="text"
                value={search}
                onChange={e => setSearch(e.target.value)}
                placeholder="Search users..."
                className="w-full pl-9 pr-4 py-2 border border-gray-200 rounded-xl text-sm focus:outline-none focus:ring-2 focus:ring-primary-500"
              />
            </div>
            <button
              onClick={fetchUsers}
              className="p-2 text-gray-400 hover:text-gray-600 hover:bg-gray-100 rounded-xl transition-colors"
            >
              <RefreshCw className="w-4 h-4" />
            </button>
          </div>

          {loading ? (
            <div className="flex items-center justify-center py-16">
              <Loader2 className="w-7 h-7 animate-spin text-primary-400" />
            </div>
          ) : error ? (
            <div className="flex flex-col items-center py-16 text-center">
              <p className="text-sm text-gray-600 mb-3">{error}</p>
              <button onClick={fetchUsers} className="flex items-center gap-2 text-sm text-primary-600 font-medium">
                <RefreshCw className="w-4 h-4" /> Retry
              </button>
            </div>
          ) : filtered.length === 0 ? (
            <div className="flex items-center justify-center py-16 text-gray-400 text-sm">
              No users found
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead>
                  <tr className="border-b border-gray-100 bg-gray-50">
                    <th className="text-left px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">User</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Joined</th>
                    <th className="text-left px-4 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                    <th className="text-right px-6 py-3 text-xs font-medium text-gray-500 uppercase tracking-wide">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filtered.map(profile => (
                    <tr key={profile.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-3">
                          <div className="w-8 h-8 bg-gray-100 rounded-xl flex items-center justify-center text-xs font-semibold text-gray-500 shrink-0">
                            {profile.email[0].toUpperCase()}
                          </div>
                          <div>
                            <p className="font-medium text-gray-900 text-sm">{profile.email}</p>
                            <p className="text-xs text-gray-400 font-mono">{profile.id.slice(0, 8)}...</p>
                          </div>
                        </div>
                      </td>
                      <td className="px-4 py-4 text-gray-500 text-xs">
                        {new Date(profile.created_at).toLocaleDateString('en-US', {
                          month: 'short', day: 'numeric', year: 'numeric'
                        })}
                      </td>
                      <td className="px-4 py-4">
                        <div className="flex flex-wrap gap-1.5">
                          {profile.is_admin && (
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-orange-100 text-orange-700 rounded-full font-medium">
                              <Crown className="w-3 h-3" /> Admin
                            </span>
                          )}
                          {profile.is_guest && (
                            <span className="text-xs px-2 py-0.5 bg-amber-100 text-amber-700 rounded-full font-medium">Guest</span>
                          )}
                          {profile.is_blocked ? (
                            <span className="inline-flex items-center gap-1 text-xs px-2 py-0.5 bg-red-100 text-red-700 rounded-full font-medium">
                              <Lock className="w-3 h-3" /> Blocked
                            </span>
                          ) : (
                            <span className="text-xs px-2 py-0.5 bg-green-100 text-green-700 rounded-full font-medium">Active</span>
                          )}
                        </div>
                      </td>
                      <td className="px-6 py-4">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            onClick={() => toggleAdmin(profile)}
                            disabled={actionLoading === profile.id + '_admin'}
                            title={profile.is_admin ? 'Remove admin' : 'Make admin'}
                            className="p-2 text-gray-400 hover:text-orange-500 hover:bg-orange-50 rounded-xl transition-colors disabled:opacity-40"
                          >
                            {actionLoading === profile.id + '_admin'
                              ? <Loader2 className="w-4 h-4 animate-spin" />
                              : <Crown className="w-4 h-4" />
                            }
                          </button>
                          <button
                            onClick={() => toggleBlocked(profile)}
                            disabled={actionLoading === profile.id}
                            title={profile.is_blocked ? 'Unblock user' : 'Block user'}
                            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-medium transition-colors disabled:opacity-40 ${
                              profile.is_blocked
                                ? 'bg-green-50 text-green-700 hover:bg-green-100'
                                : 'bg-red-50 text-red-600 hover:bg-red-100'
                            }`}
                          >
                            {actionLoading === profile.id
                              ? <Loader2 className="w-3.5 h-3.5 animate-spin" />
                              : profile.is_blocked
                              ? <><Unlock className="w-3.5 h-3.5" /> Unblock</>
                              : <><Lock className="w-3.5 h-3.5" /> Block</>
                            }
                          </button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    </div>
  )
}

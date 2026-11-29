import { useState } from 'react'
import type { Me } from '@gainz/shared/types'
import { api } from '../lib/api'
import { missingProfileFields } from '@gainz/shared/onboarding'
import { useMe } from '../lib/sharedData'
import GettingStarted from './GettingStarted'
import MacroStatsCard from './MacroStatsCard'
import WeightChart from './WeightChart'
import TrainingLogCard from './TrainingLogCard'
import BigFourCard from './BigFourCard'
import ProfileSecurityPage from './ProfileSecurityPage'
import LanguageSelect from './LanguageSelect'
import { useT } from '../lib/i18n'

type DashboardProps = { user: Me; onLogout: () => void }

function Dashboard({ user, onLogout }: DashboardProps) {
  const [view, setView] = useState('dashboard') // 'dashboard' | 'profile'
  const me = useMe()
  const t = useT()

  // Tracks exactly the fields the Profile & security page itself lets you
  // set (height/goals live on their own cards) — the only things
  // "incomplete" can coherently mean here. A failed or pending load leaves
  // `me.data` undefined, which hides the badge: no error UI for a decorative hint.
  const profileIncomplete = me.data != null && missingProfileFields(me.data).length > 0

  const handleLogout = async () => {
    await api('/auth/logout', { method: 'POST' })
    onLogout()
  }

  return (
    <div className="flex flex-1 flex-col">
      <header className="flex items-center justify-between border-b border-secondary/40 bg-card/90 px-4 py-3 backdrop-blur sm:px-6">
        {/* The file is a square with the wordmark centred; object-cover crops the empty top and bottom. */}
        <img src="/GainzTrackerLogo.svg" alt="Gainz.Tracker" className="-ml-1.5 aspect-[2.75] h-10 object-cover" />
        <div className="flex items-center gap-2">
          <LanguageSelect />
          <button
            type="button"
            onClick={handleLogout}
            className="rounded-lg border border-secondary/40 px-3 py-1.5 text-sm font-medium text-third transition hover:border-secondary active:scale-[0.98]"
          >
            {t.dashboard.logOut}
          </button>
        </div>
      </header>

      <main className="flex flex-1 flex-col items-center px-4 py-12 sm:px-6">
        {view === 'profile' ? (
          <ProfileSecurityPage user={user} onBack={() => setView('dashboard')} onDeleted={onLogout} />
        ) : (
          <div className="grid w-full max-w-sm grid-cols-1 gap-6 text-left sm:max-w-md md:max-w-3xl md:grid-cols-2 xl:max-w-7xl xl:grid-cols-3">
            <button
              type="button"
              onClick={() => setView('profile')}
              className="glow-card relative flex items-center justify-between gap-3 rounded-2xl border border-secondary/40 bg-card/90 p-4 text-left shadow-2xl shadow-black/40 backdrop-blur transition hover:border-secondary col-span-full"
            >
              {profileIncomplete && (
                <span className="absolute -top-1.5 -right-1.5 flex h-3.5 w-3.5" title={t.dashboard.profileIncomplete}>
                  <span className="absolute inline-flex h-full w-full animate-ping rounded-full bg-amber-400 opacity-75" />
                  <span className="relative inline-flex h-3.5 w-3.5 rounded-full bg-amber-400" />
                </span>
              )}
              <div className="flex items-center gap-3">
                {user.avatarUrl && (
                  <img
                    src={user.avatarUrl}
                    alt=""
                    className="h-10 w-10 rounded-full border border-secondary/40"
                  />
                )}
                <div>
                  <p className="text-sm font-semibold text-third">{user.name ?? user.email}</p>
                  <p className="text-xs text-third/60">{user.email}</p>
                </div>
              </div>
              <span className="shrink-0 text-xs font-medium text-third/60">{t.dashboard.profileLink}</span>
            </button>

            <GettingStarted onOpenProfile={() => setView('profile')} />
            <MacroStatsCard />
            <WeightChart />
            <TrainingLogCard />
            <BigFourCard />
          </div>
        )}
      </main>
    </div>
  )
}

export default Dashboard

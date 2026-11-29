import { useState } from 'react'
import type { WorkoutSet } from '@gainz/shared/types'
import { Dumbbell } from 'lucide-react'
import { api } from '../lib/api'
import { BIG_FOUR_LIFTS, rankBigFour } from '@gainz/shared/lifts'
import { useMe, useWeights } from '../lib/sharedData'
import { useLoad } from '../lib/useLoad'
import BigFourProgress from './BigFourProgress'
import BigFourLogList from './BigFourLogList'
import BigFourLiftForm from './BigFourLiftForm'
import BigFourGoalsForm from './BigFourGoalsForm'
import { useT } from '../lib/i18n'

// Reuses the existing (previously frontend-less) /api/workout-sets — a plain
// exerciseName + weightKg + reps log, exactly the shape this needs.
function BigFourCard() {
  const t = useT()
  const [mode, setMode] = useState('view') // 'view' | 'log' | 'editGoals'
  const [showHelp, setShowHelp] = useState(false)

  // Display state for the panels below. Held here rather than in the panels
  // because they unmount whenever a form is open, which would reset the
  // selection every time the user logs a lift or edits a goal.
  const [selectedLift, setSelectedLift] = useState<string>(BIG_FOUR_LIFTS[0])
  const [showStandards, setShowStandards] = useState(true)
  const [logsExpanded, setLogsExpanded] = useState(true) // the side panel has room; the list scrolls

  const lifts = useLoad(['workoutSets'], () => api<WorkoutSet[]>('/api/workout-sets'))
  const goalsResource = useLoad(['liftGoals'], () => api<Record<string, number>>('/api/lift-goals')) // { [liftName]: kg }
  const me = useMe()
  const weights = useWeights()

  const sets = lifts.data ?? null
  const goals = goalsResource.data // undefined while loading; {} once loaded with none set
  const sex = me.data ? me.data.sex ?? null : undefined // null = unset, undefined = loading
  // Already sorted loggedAt desc by the API, so [0] is the latest weigh-in.
  const bodyweight = weights.data ? (weights.data.length ? weights.data[0].weightKg : null) : undefined

  const loadError = lifts.error || goalsResource.error || me.error || weights.error
  const retry = () => {
    lifts.reload()
    goalsResource.reload()
    me.reload()
    weights.reload()
  }

  // Each write invalidates only the resource it changed.
  const handleLiftSaved = () => {
    setMode('view')
    lifts.reload()
  }
  const handleGoalsSaved = () => {
    setMode('view')
    goalsResource.reload()
  }

  const handleRemove = async (id: string) => {
    await api(`/api/workout-sets/${id}`, { method: 'DELETE' })
    lifts.reload()
  }

  const isLoading =
    sets === null || goals === undefined || sex === undefined || bodyweight === undefined

  // Ranked by each lift's most recent entry, not the all-time best (rankBigFour).
  const ranked = rankBigFour(sets ?? [], bodyweight, sex)
  const loggedEntries = sets?.filter((s) => BIG_FOUR_LIFTS.includes(s.exerciseName)) ?? []

  return (
    <div className="glow-card col-span-full w-full rounded-2xl border border-secondary/40 bg-card/90 p-6 text-left shadow-2xl shadow-black/40 backdrop-blur sm:p-8">
      <div className="mb-4 flex flex-wrap items-center justify-between gap-x-3 gap-y-2">
        <div className="flex items-center gap-1.5">
          <h2 className="card-title">{t.lifts.title}</h2>
          <button
            type="button"
            onClick={() => setShowHelp((v) => !v)}
            aria-expanded={showHelp}
            aria-label={t.lifts.helpLabel}
            className="flex h-4 w-4 items-center justify-center rounded-full border border-secondary/40 text-[10px] font-semibold text-third/60 transition hover:border-secondary hover:text-third"
          >
            ?
          </button>
        </div>
        {mode === 'view' && (
          <button
            type="button"
            onClick={() => setMode('log')}
            className="btn btn-secondary"
          >
            <Dumbbell size={14} />
            {t.lifts.log}
          </button>
        )}
      </div>

      {showHelp && (
        <p className="mb-4 rounded-lg border border-secondary/25 bg-main/40 px-3 py-2 text-xs text-third/60">
          {t.lifts.help}
        </p>
      )}

      {isLoading && !loadError && <p className="text-xs text-third/60">{t.common.loading}</p>}

      {loadError && (
        <p className="text-xs text-red-400">
          {t.lifts.loadFailed}{' '}
          <button type="button" onClick={retry} className="underline hover:no-underline">
            {t.common.retry}
          </button>
        </p>
      )}

      {!isLoading && mode === 'view' && (
        <>
          {/* The ranking doubles as the lift picker for the chart below. */}
          <ol className="grid grid-cols-2 gap-3 lg:grid-cols-4">
            {ranked.map(({ name, latest, tier }, i) => (
              <li key={name} className="flex">
                <button
                  type="button"
                  onClick={() => setSelectedLift(name)}
                  aria-pressed={selectedLift === name}
                  className={`flex w-full flex-col gap-1 rounded-xl border px-4 py-3 text-left transition ${
                    selectedLift === name
                      ? 'border-third/70 bg-third/10'
                      : 'border-secondary/25 hover:border-secondary'
                  }`}
                >
                  <span className="flex items-center justify-between text-xs">
                    <span className={`font-semibold ${latest ? 'text-third' : 'text-third/40'}`}>
                      {latest ? `#${i + 1}` : '—'}
                    </span>
                    {tier && <span title={t.lifts.tiers[tier.label as keyof typeof t.lifts.tiers] ?? tier.label}>{tier.icon}</span>}
                  </span>
                  <span className={`text-sm ${latest ? 'text-third' : 'text-third/60'}`}>{t.lifts.names[name as keyof typeof t.lifts.names] ?? name}</span>
                  <span className={latest ? 'text-lg font-semibold text-third' : 'text-xs text-third/60'}>
                    {latest ? `${latest.weightKg}kg${latest.reps ? ` × ${latest.reps}` : ''}` : t.lifts.notLogged}
                  </span>
                </button>
              </li>
            ))}
          </ol>

          {sex === null && sets?.length > 0 && (
            <p className="mt-2 text-xs text-third/60">
              {t.lifts.needSex}
            </p>
          )}

          <div className="mt-5 grid gap-x-8 gap-y-5 border-t border-secondary/25 pt-4 lg:grid-cols-3">
            <div className="lg:col-span-2">
              <BigFourProgress
                sets={sets}
                goals={goals}
                bodyweight={bodyweight}
                sex={sex}
                selectedLift={selectedLift}
                showStandards={showStandards}
                onShowStandardsChange={setShowStandards}
                onEditGoals={() => setMode('editGoals')}
              />
            </div>

            <BigFourLogList
              entries={loggedEntries}
              expanded={logsExpanded}
              onToggle={() => setLogsExpanded((v) => !v)}
              onRemove={handleRemove}
            />
          </div>
        </>
      )}

      {mode === 'log' && <BigFourLiftForm onSaved={handleLiftSaved} onCancel={() => setMode('view')} />}

      {mode === 'editGoals' && (
        <BigFourGoalsForm
          goals={goals}
          onSaved={handleGoalsSaved}
          onCancel={() => setMode('view')}
        />
      )}
    </div>
  )
}

export default BigFourCard

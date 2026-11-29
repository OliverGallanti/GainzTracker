import { Pencil, Plus } from 'lucide-react'
import type { Sex, WorkoutSet } from '@gainz/shared/types'
import { getStrengthReferenceLines, getStrengthTier } from '@gainz/shared/strength'
import { StatLineChart } from './StatLineChart'
import { useT } from '../lib/i18n'

// `selectedLift` (picked via the card's lift tiles) and `showStandards` are
// controlled by the card, NOT held here: this panel unmounts whenever a form is
// open, so state kept here would reset every time the user logs a lift or edits a goal.
function BigFourProgress({
  sets,
  goals,
  bodyweight,
  sex,
  selectedLift,
  showStandards,
  onShowStandardsChange,
  onEditGoals,
}: {
  sets: WorkoutSet[]
  goals: Record<string, number> | undefined
  bodyweight: number | null
  sex: Sex | null
  selectedLift: string
  showStandards: boolean
  onShowStandardsChange: (show: boolean) => void
  onEditGoals: () => void
}) {
  const t = useT()
  const liftEntries = sets
    .filter((s) => s.exerciseName === selectedLift)
    .slice()
    .reverse() // sets are newest-first; the chart wants oldest-first
  const selectedGoal = goals?.[selectedLift]
  const selectedTier = getStrengthTier(selectedLift, liftEntries.at(-1)?.weightKg, bodyweight, sex)
  const selectedTierLines = getStrengthReferenceLines(selectedLift, bodyweight, sex)

  return (
    <div>
      <div className="mb-2 flex items-center justify-between text-xs">
        <span className="flex items-center gap-2 text-third/60">
          {t.weight.goal} {selectedGoal ? `${selectedGoal}kg` : t.lifts.notSet}
          <button type="button" onClick={onEditGoals} className="btn btn-secondary">
            {selectedGoal ? <Pencil size={14} /> : <Plus size={14} />}
            {selectedGoal ? t.lifts.editGoal : t.lifts.setGoal}
          </button>
        </span>
        {selectedTier && (
          <span className="text-third">
            {selectedTier.icon} {t.lifts.tiers[selectedTier.label as keyof typeof t.lifts.tiers] ?? selectedTier.label}
          </span>
        )}
      </div>

      {liftEntries.length === 0 ? (
        <p className="text-xs text-third/60">{t.lifts.noEntries(t.lifts.names[selectedLift as keyof typeof t.lifts.names] ?? selectedLift)}</p>
      ) : (
        <>
          {selectedTierLines.length > 0 && (
            <label className="mb-2 flex items-center gap-1.5 text-xs text-third/60">
              <input
                type="checkbox"
                checked={showStandards}
                onChange={(e) => onShowStandardsChange(e.target.checked)}
                className="accent-third"
              />
              {t.lifts.showStandards}
            </label>
          )}
          <StatLineChart
            data={liftEntries.map((e) => ({ loggedAt: e.performedAt, value: e.weightKg }))}
            unit="kg"
            goal={selectedGoal}
            referenceLines={showStandards ? selectedTierLines.map((line) => ({ ...line, label: t.lifts.tiers[line.label as keyof typeof t.lifts.tiers] ?? line.label })) : []}
          />
        </>
      )}
    </div>
  )
}

export default BigFourProgress

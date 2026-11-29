import { formatEffort } from '@gainz/shared/lifts'
import type { WorkoutSet } from '@gainz/shared/types'
import { useT } from '../lib/i18n'

function formatDate(isoString: string, locale: string) {
  return new Date(isoString).toLocaleDateString(locale, { month: 'short', day: 'numeric', year: 'numeric' })
}

// Collapsed by default so a growing history doesn't crowd the card — the full
// list is here, not a truncated "recent few". `expanded` is controlled by the
// card: this list unmounts while a form is open, so state held here would
// collapse itself every time the user logs a lift.
function BigFourLogList({
  entries,
  expanded,
  onToggle,
  onRemove,
}: {
  entries: WorkoutSet[]
  expanded: boolean
  onToggle: () => void
  onRemove: (id: string) => void
}) {
  const t = useT()
  if (entries.length === 0) return null

  return (
    <div className="lg:border-l lg:border-secondary/25 lg:pl-8">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between text-xs font-medium text-third/60 transition hover:text-third"
      >
        <span>{t.lifts.recent(entries.length)}</span>
        <span>{expanded ? `▲ ${t.lifts.hide}` : `▼ ${t.lifts.show}`}</span>
      </button>

      {expanded && (
        <ul className="mt-3 flex max-h-72 flex-col gap-2 overflow-y-auto">
          {entries.map((s) => (
            <li
              key={s.id}
              className="flex items-center justify-between rounded-lg border border-secondary/25 px-3 py-2 text-sm"
            >
              <div>
                <span className="text-third">{t.lifts.names[s.exerciseName as keyof typeof t.lifts.names] ?? s.exerciseName}</span>
                <span className="ml-2 text-xs text-third/60">
                  {s.weightKg}kg{s.reps ? ` × ${s.reps}` : ''}
                  {s.rpe != null ? ` · ${formatEffort(s.rpe)}` : ''} · {formatDate(s.performedAt, t.locale)}
                </span>
              </div>
              <button
                type="button"
                onClick={() => onRemove(s.id)}
                className="text-xs font-medium text-third/60 transition hover:text-red-400"
              >
                {t.common.remove}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

export default BigFourLogList

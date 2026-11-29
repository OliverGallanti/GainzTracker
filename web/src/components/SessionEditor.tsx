import { useState } from 'react'
import { describeTiming, setsBody, toSetRows, type SetRow } from '@gainz/shared/sessions'
import type { SplitLog, WorkoutSet } from '@gainz/shared/types'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useSubmit } from '../lib/useSubmit'
import { useT } from '../lib/i18n'

// Form rows (SetRow): the inputs' text, plus what the form doesn't show, kept
// through a save.
type Row = SetRow

const emptyRow = (): Row => ({ exerciseName: '', weightKg: '', reps: '' })

// In the order done, repeats folded into one row with a count.
const toRows = (sets: WorkoutSet[]): Row[] => (sets.length > 0 ? toSetRows(sets) : [emptyRow()])

// Reused from both TrainingLogCard (right after marking a day done) and
// TrainingCalendar (editing a past day's session). `log` is the full
// SplitLog object the caller already has loaded — no dedicated
// "get one log" endpoint needed.
function SessionEditor({ log, onClose }: { log: SplitLog; onClose: () => void }) {
  const t = useT()
  const [durationMinutes, setDurationMinutes] = useState(log.durationMinutes == null ? '' : String(log.durationMinutes))

  // Saving replaces the day's sets with the form's rows, so an editor that
  // failed to read the existing rows would wipe them on save. A failed load therefore blocks the
  // form entirely (see the render below) instead of showing a blank one.
  const existing = useLoad(['workoutSets', log.id], () => api<WorkoutSet[]>(`/api/workout-sets?splitLogId=${log.id}`))
  const loadError = existing.error

  // The rows are the server's rows until the user edits; from then on the
  // draft wins. Tagged with the log it belongs to so a different `log` prop
  // can never show a stale draft.
  const [draft, setDraft] = useState<{ forId: string; rows: Row[] } | null>(null)
  const loadedRows = existing.data ? toRows(existing.data) : null
  const rows = draft?.forId === log.id ? draft.rows : loadedRows
  const setRows = (next: Row[]) => setDraft({ forId: log.id, rows: next })

  // The form only renders once rows exist (a failed or pending load blocks it).
  const currentRows = rows ?? []

  const updateRow = (index: number, field: 'exerciseName' | 'weightKg' | 'reps' | 'sets', value: string) => {
    setRows(currentRows.map((r, i) => (i === index ? { ...r, [field]: value } : r)))
  }

  const removeRow = (index: number) => {
    setRows(currentRows.filter((_, i) => i !== index))
  }

  const addRow = () => {
    setRows([...currentRows, emptyRow()])
  }

  const { submit, saving, error } = useSubmit(async () => {
    // One request: the server swaps the day's sets in a single transaction, so
    // a failure leaves them as they were.
    await api(`/api/workout-splits/${log.splitId}/logs/${log.id}/sets`, { method: 'PUT', body: JSON.stringify(setsBody(currentRows)) })

    if (durationMinutes) {
      await api(`/api/workout-splits/${log.splitId}/logs/${log.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ durationMinutes: Number(durationMinutes) }),
      })
    }

    onClose()
  }, t.session.saveFailed)

  return (
    <form
      onSubmit={submit}
      className="mt-4 flex flex-col gap-3 rounded-lg border border-secondary/25 p-3"
    >
      {loadError ? (
        <div className="flex items-center justify-between gap-3">
          <p className="text-xs text-red-400">
            {t.session.loadFailed}{' '}
            <button type="button" onClick={existing.reload} className="underline hover:no-underline">
              {t.common.retry}
            </button>
          </p>
          <button
            type="button"
            onClick={onClose}
            className="text-xs font-medium text-third/60 transition hover:text-third"
          >
            {t.common.close}
          </button>
        </div>
      ) : rows === null ? (
        <p className="text-xs text-third/60">{t.common.loading}</p>
      ) : (
        <>
          <div className="flex flex-col gap-2">
            {rows.map((row, index) => (
              <div key={index} className="flex flex-wrap items-center gap-2">
                <input
                  type="text"
                  value={row.exerciseName}
                  onChange={(e) => updateRow(index, 'exerciseName', e.target.value)}
                  placeholder={t.session.exercise}
                  className="min-w-0 flex-1 rounded-lg border border-secondary/40 bg-main px-2 py-1.5 text-sm text-third outline-none focus:border-secondary"
                />
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={row.weightKg}
                  onChange={(e) => updateRow(index, 'weightKg', e.target.value)}
                  placeholder="kg"
                  className="w-16 rounded-lg border border-secondary/40 bg-main px-2 py-1.5 text-sm text-third outline-none focus:border-secondary"
                />
                <input
                  type="number"
                  min="0"
                  step="1"
                  value={row.reps}
                  onChange={(e) => updateRow(index, 'reps', e.target.value)}
                  placeholder={t.session.reps}
                  className="w-16 rounded-lg border border-secondary/40 bg-main px-2 py-1.5 text-sm text-third outline-none focus:border-secondary"
                />
                <input
                  type="number"
                  min="1"
                  max="20"
                  step="1"
                  value={row.sets ?? ''}
                  onChange={(e) => updateRow(index, 'sets', e.target.value)}
                  placeholder={t.session.sets}
                  aria-label={t.session.setsLabel}
                  title={t.session.setsHint}
                  className="w-16 rounded-lg border border-secondary/40 bg-main px-2 py-1.5 text-sm text-third outline-none focus:border-secondary"
                />
                <button
                  type="button"
                  onClick={() => removeRow(index)}
                  className="text-third/60 hover:text-red-400"
                  aria-label={t.session.removeExercise}
                >
                  ✕
                </button>
                {row.kept && describeTiming(row.kept, t) && <p className="w-full text-xs text-third/60">{describeTiming(row.kept, t)}</p>}
              </div>
            ))}
            <button
              type="button"
              onClick={addRow}
              className="self-start text-xs font-medium text-third/60 transition hover:text-third"
            >
              {t.session.addExercise}
            </button>
          </div>

          <label className="flex items-center justify-between gap-3 text-sm">
            <span className="text-third">{t.session.duration}</span>
            <input
              type="number"
              min="1"
              step="1"
              value={durationMinutes}
              onChange={(e) => setDurationMinutes(e.target.value)}
              className="w-20 rounded-lg border border-secondary/40 bg-main px-2 py-1 text-right text-third outline-none focus:border-secondary"
            />
          </label>

          <div className="flex gap-2">
            <button
              type="submit"
              disabled={saving}
              className="flex-1 rounded-lg bg-third px-4 py-2 text-sm font-medium text-main transition hover:bg-third/90 disabled:opacity-60 active:scale-[0.98]"
            >
              {saving ? t.common.saving : t.session.save}
            </button>
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-secondary/40 px-4 py-2 text-sm font-medium text-third transition hover:border-secondary active:scale-[0.98]"
            >
              {t.common.cancel}
            </button>
          </div>

          {error && <p className="text-center text-xs text-red-400">{error}</p>}
        </>
      )}
    </form>
  )
}

export default SessionEditor

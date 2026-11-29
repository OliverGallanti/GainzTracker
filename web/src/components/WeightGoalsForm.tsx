import { useState } from 'react'
import { api } from '../lib/api'
import { useSubmit } from '../lib/useSubmit'
import { useT } from '../lib/i18n'

function WeightGoalsForm({
  weightGoal,
  bodyFatGoal,
  onSaved,
  onCancel,
}: {
  weightGoal: number | null | undefined
  bodyFatGoal: number | null | undefined
  onSaved: () => void
  onCancel: () => void
}) {
  const t = useT()
  const [form, setForm] = useState({
    weightGoalKg: weightGoal ?? '',
    bodyFatGoalPercent: bodyFatGoal ?? '',
  })

  const { submit, saving, error } = useSubmit(async () => {
    // Note: an emptied field is omitted rather than nulled, so a goal can be
    // changed but not cleared. Pre-existing behavior, preserved deliberately.
    await api('/api/me', {
      method: 'PUT',
      body: JSON.stringify({
        ...(form.weightGoalKg ? { weightGoalKg: Number(form.weightGoalKg) } : {}),
        ...(form.bodyFatGoalPercent ? { bodyFatGoalPercent: Number(form.bodyFatGoalPercent) } : {}),
      }),
    })
    onSaved()
  }, t.weight.goalsFailed)

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="text-third">{t.weight.weightGoal}</span>
        <input
          type="number"
          min="1"
          step="any"
          value={form.weightGoalKg}
          onChange={(e) => setForm({ ...form, weightGoalKg: e.target.value })}
          className="w-24 rounded-lg border border-secondary/40 bg-main px-2 py-1 text-right text-third outline-none focus:border-secondary"
        />
      </label>

      <label className="flex items-center justify-between gap-3 text-sm">
        <span className="text-third">{t.weight.bodyFatGoal}</span>
        <input
          type="number"
          min="0"
          max="100"
          step="any"
          value={form.bodyFatGoalPercent}
          onChange={(e) => setForm({ ...form, bodyFatGoalPercent: e.target.value })}
          className="w-24 rounded-lg border border-secondary/40 bg-main px-2 py-1 text-right text-third outline-none focus:border-secondary"
        />
      </label>

      <div className="mt-1 flex gap-2">
        <button
          type="submit"
          disabled={saving}
          className="flex-1 rounded-lg bg-third px-4 py-2 text-sm font-medium text-main transition hover:bg-third/90 disabled:opacity-60 active:scale-[0.98]"
        >
          {saving ? t.common.saving : t.common.save}
        </button>
        <button
          type="button"
          onClick={onCancel}
          className="rounded-lg border border-secondary/40 px-4 py-2 text-sm font-medium text-third transition hover:border-secondary active:scale-[0.98]"
        >
          {t.common.cancel}
        </button>
      </div>

      {error && <p className="text-center text-xs text-red-400">{error}</p>}
    </form>
  )
}

export default WeightGoalsForm

import { useState } from 'react'
import { api } from '../lib/api'
import { BIG_FOUR_LIFTS } from '@gainz/shared/lifts'
import { useSubmit } from '../lib/useSubmit'
import { useT } from '../lib/i18n'

// `goals` is { [liftName]: kg } a lift with no goal has no key.
function BigFourGoalsForm({
  goals,
  onSaved,
  onCancel,
}: { goals: Record<string, number> | undefined; onSaved: () => void; onCancel: () => void }) {
  const t = useT()
  const [form, setForm] = useState(() =>
    Object.fromEntries(BIG_FOUR_LIFTS.map((name) => [name, goals?.[name] ?? ''])),
  )

  const { submit, saving, error } = useSubmit(async () => {
    // Empty fields are dropped rather than nulled, so a goal can be changed
    // but not cleared. Pre-existing behavior, preserved deliberately.
    await api('/api/lift-goals', {
      method: 'PUT',
      body: JSON.stringify(
        Object.fromEntries(
          Object.entries(form)
            .filter(([, v]) => v)
            .map(([k, v]) => [k, Number(v)]),
        ),
      ),
    })
    onSaved()
  }, t.weight.goalsFailed)

  return (
    <form onSubmit={submit} className="flex flex-col gap-3">
      {BIG_FOUR_LIFTS.map((name) => (
        <label key={name} className="flex items-center justify-between gap-3 text-sm">
          <span className="text-third">{t.lifts.goalFor(t.lifts.names[name as keyof typeof t.lifts.names] ?? name)}</span>
          <input
            type="number"
            min="1"
            step="any"
            value={form[name]}
            onChange={(e) => setForm({ ...form, [name]: e.target.value })}
            className="w-24 rounded-lg border border-secondary/40 bg-main px-2 py-1 text-right text-third outline-none focus:border-secondary"
          />
        </label>
      ))}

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

export default BigFourGoalsForm

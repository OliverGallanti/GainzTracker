import { useState } from 'react'
import type { MacroGoal, Sex } from '@gainz/shared/types'
import { api } from '../lib/api'
import { ADULT_AGE, suggestMacros, tdeePresets, type Goal } from '@gainz/shared/macroSplit'
import { useSubmit } from '../lib/useSubmit'
import { useT } from '../lib/i18n'

// Owns its own draft state: it only mounts when the card enters edit mode, so
// seeding from `goal` at mount reproduces the old "startEditTargets" behavior.
// Reads top to bottom in the order a newcomer needs things: how many calories,
// then how to split them.
function MacroTargetsForm({
  goal,
  tdee,
  bodyweight,
  sex,
  age,
  onSaved,
  onCancel,
}: {
  goal: MacroGoal | null | undefined
  tdee: number | null
  bodyweight: number | null
  sex: Sex | null | undefined
  age: number | null | undefined
  onSaved: () => void
  onCancel: () => void
}) {
  const t = useT()
  const [form, setForm] = useState({
    proteinG: goal?.proteinG ?? '',
    fatG: goal?.fatG ?? '',
    carbsG: goal?.carbsG ?? '',
    calorieTarget: goal?.calorieTarget ?? '',
  })
  // A saved calorieTarget is treated as a deliberate value, not a stale
  // suggestion — only start auto-computing once the macros actually change.
  const [calorieTargetTouched, setCalorieTargetTouched] = useState(Boolean(goal?.calorieTarget))
  const [presetKey, setPresetKey] = useState<Goal>('maintain') // the last calorie preset chosen; picks the protein level
  const [suggested, setSuggested] = useState<{ proteinPerKg: number; weightKg: number } | null>(null) // what the last suggestion was based on, to explain it

  const { submit, saving, error } = useSubmit(async () => {
    await api('/api/macro-goal', {
      method: 'PUT',
      body: JSON.stringify({
        proteinG: Number(form.proteinG),
        fatG: Number(form.fatG),
        carbsG: Number(form.carbsG),
        ...(form.calorieTarget ? { calorieTarget: Number(form.calorieTarget) } : {}),
      }),
    })
    onSaved()
  }, t.targets.saveFailed)

  // Atwater factors (4 kcal/g protein & carbs, 9 kcal/g fat) — a live
  // suggestion, not a lock: it keeps recomputing until the calorie field
  // itself is edited, at which point it becomes a deliberate override.
  const updateField = (field: keyof typeof form, rawValue: string) => {
    const next = { ...form, [field]: rawValue }
    if (!calorieTargetTouched) {
      const p = Number(next.proteinG) || 0
      const f = Number(next.fatG) || 0
      const c = Number(next.carbsG) || 0
      next.calorieTarget = p || f || c ? String(Math.round(p * 4 + f * 9 + c * 4)) : ''
    }
    setForm(next)
  }

  const applyPreset = (preset: { key: Goal; calories: number }) => {
    setCalorieTargetTouched(true)
    setPresetKey(preset.key)
    setForm((f) => ({ ...f, calorieTarget: String(preset.calories) }))
  }

  const isMinor = age != null && age < ADULT_AGE
  const presets = tdee == null ? [] : tdeePresets(tdee, sex, age)
  const calories = Number(form.calorieTarget)
  const canSuggest = !isMinor && bodyweight != null && calories > 0

  // Fills the fields; nothing is saved until the user presses Save.
  const applySuggestion = () => {
    const split = suggestMacros({ calories, weightKg: bodyweight, goal: presetKey })
    if (!split || bodyweight == null) return
    setCalorieTargetTouched(true)
    setForm({
      ...form,
      proteinG: String(split.proteinG),
      fatG: String(split.fatG),
      carbsG: String(split.carbsG),
    })
    setSuggested({ proteinPerKg: split.proteinPerKg, weightKg: bodyweight })
  }

  const suggestHint = isMinor
    ? t.targets.minor
    : bodyweight == null
      ? t.targets.needWeight
      : !(calories > 0)
        ? t.targets.needCalories
        : null

  return (
    <form onSubmit={submit} className="flex flex-col gap-4">
      <div>
        <p className="text-xs font-medium text-third">{t.targets.step1}</p>
        {tdee == null ? (
          <p className="mt-1 text-xs text-third/60">
            {t.targets.noEstimate}
          </p>
        ) : (
          <>
            <p className="mt-1 text-xs text-third/60">
              {t.targets.maintenance} <span className="text-third">{t.targets.perDay(tdee)}</span>
            </p>
            <div className={`mt-2 grid gap-2 ${presets.length === 1 ? 'grid-cols-1' : 'grid-cols-3'}`}>
              {presets.map((preset) => (
                <button
                  key={preset.key}
                  type="button"
                  onClick={() => applyPreset(preset)}
                  disabled={!preset.available}
                  className="rounded-lg border border-secondary/40 px-2 py-1.5 text-center text-xs text-third transition hover:border-secondary active:scale-[0.98] disabled:opacity-40"
                >
                  <span className="block font-medium">{t.targets.presets[preset.key]}</span>
                  <span className="block text-third/60">
                    {preset.available ? `${preset.calories} ${t.units.cal}` : t.targets.notAdvised}
                  </span>
                </button>
              ))}
            </div>
          </>
        )}

        <label className="mt-3 flex items-center justify-between gap-3 text-sm">
          <span className="text-third">{t.targets.totalOptional}</span>
          <input
            type="number"
            min="1"
            step="1"
            value={form.calorieTarget}
            onChange={(e) => {
              setCalorieTargetTouched(true)
              setForm({ ...form, calorieTarget: e.target.value })
            }}
            className="w-24 rounded-lg border border-secondary/40 bg-main px-2 py-1 text-right text-third outline-none focus:border-secondary"
          />
        </label>
        {!calorieTargetTouched && form.calorieTarget && (
          <p className="mt-1 text-right text-xs text-third/60">
            {t.targets.auto}
          </p>
        )}
      </div>

      <div className="border-t border-secondary/25 pt-3">
        <p className="text-xs font-medium text-third">{t.targets.step2}</p>
        <p className="mt-1 text-xs text-third/60">
          {t.targets.atwater}
        </p>

        <button
          type="button"
          onClick={applySuggestion}
          disabled={!canSuggest}
          className="mt-2 w-full rounded-lg border border-secondary/40 px-3 py-2 text-xs font-medium text-third transition hover:border-secondary active:scale-[0.98] disabled:opacity-40"
        >
          {t.targets.suggest}
        </button>
        {suggestHint && <p className="mt-1 text-xs text-third/60">{suggestHint}</p>}
        {suggested && (
          <p role="status" className="mt-1 text-xs text-third/60">
            {t.targets.filled(suggested.proteinPerKg, suggested.weightKg)}
          </p>
        )}

        <div className="mt-3 flex flex-col gap-3">
          {(['proteinG', 'fatG', 'carbsG'] as const).map((field) => (
            <label key={field} className="flex items-center justify-between gap-3 text-sm">
              <span className="text-third">{t.macros.grams[field]}</span>
              <input
                type="number"
                min="1"
                step="any"
                required
                value={form[field]}
                onChange={(e) => updateField(field, e.target.value)}
                className="w-24 rounded-lg border border-secondary/40 bg-main px-2 py-1 text-right text-third outline-none focus:border-secondary"
              />
            </label>
          ))}
        </div>
      </div>

      <p className="text-[11px] leading-snug text-third/60">
        {t.targets.disclaimer}
      </p>

      <div className="flex gap-2">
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

export default MacroTargetsForm

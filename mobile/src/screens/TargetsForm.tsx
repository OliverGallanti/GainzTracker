import { useState } from 'react'
import { View } from 'react-native'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { ADULT_AGE, suggestMacros, tdeePresets, type Goal } from '@gainz/shared/macroSplit'
import { computeBmr, computeTdee } from '@gainz/shared/tdee'
import type { MacroGoal, Me } from '@gainz/shared/types'
import { api } from '../api'
import { Text, Button, Chip, ErrorText, Field, Muted, styles } from '../ui'
import { useT } from '../i18n'

const text = (value: number | null | undefined) => (value == null ? '' : String(value))

// The web targets form, same rules: calorie presets from the TDEE estimate
// (floored, maintenance-only for under-18s), then a suggested split that only
// fills the fields. Nothing is saved until Save.
export default function TargetsForm({
  goal,
  me,
  bodyweight,
  onDone,
}: {
  goal: MacroGoal | null
  me: Me
  bodyweight: number | null
  onDone: () => void
}) {
  const t = useT()
  const queryClient = useQueryClient()
  const [form, setForm] = useState({
    calorieTarget: text(goal?.calorieTarget),
    proteinG: text(goal?.proteinG),
    fatG: text(goal?.fatG),
    carbsG: text(goal?.carbsG),
  })
  const [preset, setPreset] = useState<Goal>('maintain')

  const tdee = computeTdee(computeBmr(bodyweight, me.heightCm, me.age, me.sex), me.activityLevel)
  const presets = tdee == null ? [] : tdeePresets(tdee, me.sex, me.age)
  const isMinor = me.age != null && me.age < ADULT_AGE
  const calories = Number(form.calorieTarget)
  const canSuggest = !isMinor && bodyweight != null && calories > 0

  const suggest = () => {
    const split = suggestMacros({ calories, weightKg: bodyweight, goal: preset })
    if (split) setForm({ ...form, proteinG: String(split.proteinG), fatG: String(split.fatG), carbsG: String(split.carbsG) })
  }

  const save = useMutation({
    mutationFn: () =>
      api('/api/macro-goal', {
        method: 'PUT',
        body: JSON.stringify({
          proteinG: Number(form.proteinG),
          fatG: Number(form.fatG),
          carbsG: Number(form.carbsG),
          ...(form.calorieTarget ? { calorieTarget: Number(form.calorieTarget) } : {}),
        }),
      }),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: ['today'] })
      onDone()
    },
  })

  const valid = [form.proteinG, form.fatG, form.carbsG].every((v) => Number(v) > 0)

  return (
    <View style={{ gap: 12 }}>
      <Text style={styles.cardTitle}>{t.phone.dailyTargets}</Text>

      {tdee == null ? (
        <Muted>{t.phone.noEstimate}</Muted>
      ) : (
        <>
          <Muted>{t.targets.maintenance} {t.targets.perDay(tdee)}</Muted>
          <View style={styles.chips}>
            {presets.map((p) => (
              <Chip
                key={p.key}
                label={`${t.targets.presets[p.key]} · ${p.available ? p.calories : t.targets.notAdvised}`}
                selected={preset === p.key && form.calorieTarget === String(p.calories)}
                onPress={() => {
                  if (!p.available) return
                  setPreset(p.key)
                  setForm({ ...form, calorieTarget: String(p.calories) })
                }}
              />
            ))}
          </View>
        </>
      )}

      <Field label={t.macros.calories} value={form.calorieTarget} onChange={(v) => setForm({ ...form, calorieTarget: v })} numeric />

      <Muted>{t.targets.atwater}</Muted>
      <Button label={t.targets.suggest} variant="secondary" onPress={suggest} disabled={!canSuggest} />
      {isMinor && <Muted>{t.targets.minor}</Muted>}

      <View style={[styles.row, { flexWrap: 'wrap' }]}>
        <Field label={t.macros.grams.proteinG} value={form.proteinG} onChange={(v) => setForm({ ...form, proteinG: v })} numeric />
        <Field label={t.macros.grams.fatG} value={form.fatG} onChange={(v) => setForm({ ...form, fatG: v })} numeric />
        <Field label={t.macros.grams.carbsG} value={form.carbsG} onChange={(v) => setForm({ ...form, carbsG: v })} numeric />
      </View>

      <Muted>{t.phone.guidance}</Muted>

      <View style={styles.row}>
        <View style={{ flex: 1 }}>
          <Button label={save.isPending ? t.common.saving : t.common.save} onPress={() => save.mutate()} disabled={!valid || save.isPending} />
        </View>
        <Button label={t.common.cancel} variant="secondary" onPress={onDone} />
      </View>
      {save.isError && <ErrorText>{t.phone.targetsFailed}</ErrorText>}
    </View>
  )
}

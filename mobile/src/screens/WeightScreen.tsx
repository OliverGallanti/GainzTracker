import { useState } from 'react'
import { StyleSheet, View } from 'react-native'
import { randomUUID } from 'expo-crypto'
import { computeBmi } from '@gainz/shared/body'
import { dayLabel, loggedAtOn, startOfLocalDay } from '@gainz/shared/dates'
import type { WeightEntry } from '@gainz/shared/types'
import { History, Scale } from '../icons'
import LineChart from '../LineChart'
import { QUEUED, useQueued, useUnsyncedIds, type AddWeightVars, type RemoveVars, type UpdateMeVars, type UpdateWeightVars } from '../queue'
import { useMe, useWeights } from '../queries'
import { Text, Button, Card, Chip, ErrorText, Field, Muted, Screen, Sheet, Unsynced, styles as ui, useAnimatedState } from '../ui'
import Calendar from './training/Calendar'
import { useT } from '../i18n'

const formatDate = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })

export default function WeightScreen() {
  const t = useT()
  const me = useMe()
  const weights = useWeights()
  // The form: logging a new weigh-in, or editing one. Closed = null.
  const [form, setForm] = useAnimatedState<{ editing?: WeightEntry } | null>(null)
  // The calendar's day: null = today, so it moves on at midnight.
  const [picked, setPicked] = useState<Date | null>(null)
  const day = picked ?? startOfLocalDay()
  const [historyOpen, setHistoryOpen] = useState(false)
  const remove = useQueued<RemoveVars>(QUEUED.remove)
  const unsynced = useUnsyncedIds()

  const entries = weights.data ?? [] // newest first
  const latest = entries[0]
  const latestBodyFat = entries.find((e) => e.bodyFatPercent != null)?.bodyFatPercent
  const height = me.data?.heightCm ?? null
  const bmi = latest ? computeBmi(latest.weightKg, height) : null
  const loggedDays = new Set(entries.map((e) => new Date(e.loggedAt).toDateString()))
  const onDay = entries.filter((e) => new Date(e.loggedAt).toDateString() === day.toDateString())
  const removeEntry = (entry: WeightEntry) =>
    remove.mutate({ label: t.phone.removeNamed(`${entry.weightKg} kg`), path: `/api/weights/${entry.id}`, cacheKey: ['weights'], id: entry.id })
  const goals = [me.data?.weightGoalKg && `${me.data.weightGoalKg} kg`, me.data?.bodyFatGoalPercent && t.phone.bodyFatGoalShort(me.data.bodyFatGoalPercent)]
    .filter(Boolean)
    .join(' · ')

  return (
    <Screen>
      <Card title={t.weight.title} right={entries.length > 0 ? <Button label={t.phone.history} icon={History} variant="small" onPress={() => setHistoryOpen(true)} /> : null}>
        {(weights.isPending || me.isPending) && <Muted>{t.common.loading}</Muted>}
        {(weights.isLoadingError || me.isLoadingError) && (
          <ErrorText onPress={() => void Promise.all([weights.refetch(), me.refetch()])}>
            {t.phone.weightFailed}
          </ErrorText>
        )}

        {weights.data && me.data && (
          <>
            <View style={styles.stats}>
              <Stat label={t.phone.latestWeight} value={latest ? `${latest.weightKg} kg` : '–'} />
              <Stat label={t.weight.bodyFat} value={latestBodyFat != null ? `${latestBodyFat}%` : '–'} />
              <Stat label={t.weight.bmi} value={bmi != null ? bmi.toFixed(1) : '–'} />
            </View>
            {goals ? <Muted>{t.weight.goal} {goals}</Muted> : null}
            <Calendar
              mark={(date) => (loggedDays.has(date.toDateString()) ? { filled: true, note: t.weight.weighedIn } : undefined)}
              selected={day}
              onSelect={(date) => {
                setPicked(date)
                setForm(null)
              }}
            />
            <Text style={styles.strong}>{dayLabel(day, t)}</Text>
            {onDay.length === 0 && !form && <Muted>{t.weight.noneOnDay}</Muted>}
            {onDay.map((entry) =>
              form?.editing?.id === entry.id ? null : (
                <View key={entry.id} style={styles.row}>
                  <View style={{ flex: 1 }}>
                    <Text style={ui.text}>
                      {entry.weightKg} kg{entry.bodyFatPercent != null ? ` · ${entry.bodyFatPercent}%` : ''}
                    </Text>
                    {unsynced.has(entry.id) && <Unsynced />}
                  </View>
                  <Button label={t.common.edit} variant="small" onPress={() => setForm({ editing: entry })} accessibilityLabel={t.logFood.editNamed(`${entry.weightKg} kg`)} />
                  <Button label={t.common.remove} variant="small" onPress={() => removeEntry(entry)} accessibilityLabel={t.phone.removeNamed(`${entry.weightKg} kg`)} />
                </View>
              ),
            )}
            {form ? (
              <LogWeightForm
                key={form.editing?.id ?? 'new'}
                askHeight={height == null}
                day={day}
                editing={form.editing}
                onDone={() => setForm(null)}
              />
            ) : (
              <Button label={picked ? t.weight.logOn(dayLabel(day, t)) : t.weight.log} icon={Scale} onPress={() => setForm({})} />
            )}
          </>
        )}
      </Card>

      {entries.length > 0 && me.data && (
        <ProgressChart entries={entries} weightGoal={me.data.weightGoalKg} bodyFatGoal={me.data.bodyFatGoalPercent} />
      )}

      <Sheet visible={historyOpen} title={t.phone.history} onClose={() => setHistoryOpen(false)}>
        {entries.slice(0, 30).map((entry) => (
          <View key={entry.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={ui.text}>
                {entry.weightKg} kg{entry.bodyFatPercent != null ? ` · ${entry.bodyFatPercent}%` : ''}
              </Text>
              <Muted>{formatDate(entry.loggedAt, t.locale)}</Muted>
              {unsynced.has(entry.id) && <Unsynced />}
            </View>
            <Button
              label={t.common.remove}
              variant="small"
              onPress={() => removeEntry(entry)}
              accessibilityLabel={t.phone.removeNamed(`${entry.weightKg} kg, ${formatDate(entry.loggedAt, t.locale)}`)}
            />
          </View>
        ))}
      </Sheet>
    </Screen>
  )
}

const RANGES = [
  { key: '1M', days: 30 },
  { key: '3M', days: 90 },
  { key: '6M', days: 182 },
  { key: '1Y', days: 365 },
  { key: 'All', days: null }, // shown as t.weight.all
] as const

// Weight or body fat over a chosen window; the stats above always use the full history.
function ProgressChart({
  entries,
  weightGoal,
  bodyFatGoal,
}: {
  entries: WeightEntry[]
  weightGoal: number | null
  bodyFatGoal: number | null
}) {
  const t = useT()
  const [series, setSeries] = useState<'weight' | 'bodyFat'>('weight')
  const [range, setRange] = useState<(typeof RANGES)[number]['key']>('1Y')
  // Pinned once per mount so the window doesn't drift between renders.
  const [now] = useState(() => Date.now())

  const days = RANGES.find((r) => r.key === range)!.days
  const cutoff = days ? now - days * 24 * 60 * 60 * 1000 : null
  const inRange = [...entries].reverse().filter((e) => !cutoff || new Date(e.loggedAt).getTime() >= cutoff) // oldest first
  const hasBodyFat = entries.some((e) => e.bodyFatPercent != null)
  const points =
    series === 'weight'
      ? inRange.map((e) => ({ loggedAt: e.loggedAt, value: e.weightKg }))
      : inRange.flatMap((e) => (e.bodyFatPercent != null ? [{ loggedAt: e.loggedAt, value: e.bodyFatPercent }] : []))

  return (
    <Card title={t.phone.progress}>
      {hasBodyFat && (
        <View style={ui.chips}>
          <Chip label={t.weight.modes.weight} selected={series === 'weight'} onPress={() => setSeries('weight')} />
          <Chip label={t.weight.modes.bodyFat} selected={series === 'bodyFat'} onPress={() => setSeries('bodyFat')} />
        </View>
      )}
      <View style={ui.chips}>
        {RANGES.map((r) => (
          <Chip key={r.key} label={r.key === 'All' ? t.weight.all : r.key} selected={range === r.key} onPress={() => setRange(r.key)} />
        ))}
      </View>
      {points.length === 0 ? (
        <Muted>{t.weight.noneInRange}</Muted>
      ) : series === 'weight' ? (
        <LineChart data={points} unit="kg" goal={weightGoal} label={t.weight.modes.weight} />
      ) : (
        <LineChart data={points} unit="%" goal={bodyFatGoal} label={t.weight.modes.bodyFat} />
      )}
    </Card>
  )
}

function Stat({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.stat} accessible accessibilityLabel={`${label}: ${value}`}>
      <Muted>{label}</Muted>
      <Text style={styles.statValue}>{value}</Text>
    </View>
  )
}

// Logs a weigh-in on `day`, or edits `editing` (its day stays). Height is asked
// for only while it's missing: BMI and the calorie estimate need it. The writes
// are queued (see queue.ts), height first: one queue, sent in order.
function LogWeightForm({ askHeight, day, editing, onDone }: { askHeight: boolean; day: Date; editing?: WeightEntry; onDone: () => void }) {
  const t = useT()
  const [form, setForm] = useState({
    weightKg: editing ? String(editing.weightKg) : '',
    bodyFatPercent: editing?.bodyFatPercent != null ? String(editing.bodyFatPercent) : '',
    heightCm: '',
  })
  const updateMe = useQueued<UpdateMeVars>(QUEUED.updateMe)
  const addWeight = useQueued<AddWeightVars>(QUEUED.addWeight)
  const updateWeight = useQueued<UpdateWeightVars>(QUEUED.updateWeight)

  const save = () => {
    if (askHeight && form.heightCm) {
      updateMe.mutate({ label: t.phone.height, changes: { heightCm: Number(form.heightCm) } })
    }
    const values = { weightKg: Number(form.weightKg), bodyFatPercent: form.bodyFatPercent ? Number(form.bodyFatPercent) : null }
    if (editing) {
      updateWeight.mutate({ label: `${values.weightKg} kg`, id: editing.id, changes: values })
    } else {
      addWeight.mutate({ label: `${values.weightKg} kg`, entry: { id: randomUUID(), ...values, loggedAt: loggedAtOn(day) } })
    }
    onDone()
  }

  return (
    <View style={{ gap: 12 }}>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        <Field label={t.weight.weightKg} value={form.weightKg} onChange={(v) => setForm({ ...form, weightKg: v })} numeric />
        <Field label={t.weight.bodyFatOptional} value={form.bodyFatPercent} onChange={(v) => setForm({ ...form, bodyFatPercent: v })} numeric />
        {askHeight && <Field label={t.weight.heightCm} value={form.heightCm} onChange={(v) => setForm({ ...form, heightCm: v })} numeric />}
      </View>
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Button label={t.common.save} onPress={save} disabled={!(Number(form.weightKg) > 0)} />
        </View>
        <Button label={t.common.cancel} variant="secondary" onPress={onDone} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  stats: { flexDirection: 'row', gap: 12 },
  stat: { flex: 1, gap: 2 },
  statValue: { fontSize: 20, fontWeight: '600', color: '#dce0d9' },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  strong: { fontWeight: '600', color: '#dce0d9' },
})

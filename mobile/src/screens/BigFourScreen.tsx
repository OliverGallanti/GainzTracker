import { useState } from 'react'
import { Pressable, StyleSheet, View } from 'react-native'
import { useQuery } from '@tanstack/react-query'
import { randomUUID } from 'expo-crypto'
import { BIG_FOUR_LIFTS, formatEffort, rankBigFour, RPE_VALUES } from '@gainz/shared/lifts'
import { getStrengthReferenceLines } from '@gainz/shared/strength'
import type { WorkoutSet } from '@gainz/shared/types'
import { api } from '../api'
import { Dumbbell, History, Pencil, Plus } from '../icons'
import LineChart from '../LineChart'
import { useMe, useWeights } from '../queries'
import { QUEUED, useQueued, useUnsyncedIds, type AddSetVars, type RemoveVars, type SetLiftGoalsVars } from '../queue'
import { colors } from '../theme'
import { Text, Button, Card, Chip, ErrorText, Field, Muted, Screen, Sheet, Unsynced, styles as ui, useAnimatedState } from '../ui'
import { useT } from '../i18n'

const formatDate = (iso: string, locale: string) => new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })
const describe = (set: WorkoutSet) => `${set.weightKg ?? '–'} kg${set.reps ? ` × ${set.reps}` : ''}`

// The web Big 4 card, phone-sized: ranked by each lift's most recent entry (not
// the all-time best), rated against bodyweight with the shared strength standards.
export default function BigFourScreen() {
  const t = useT()
  const liftName = (name: string) => t.lifts.names[name as keyof typeof t.lifts.names] ?? name
  const me = useMe()
  const weights = useWeights()
  const sets = useQuery({ queryKey: ['workoutSets'], queryFn: () => api<WorkoutSet[]>('/api/workout-sets') }) // newest first
  const goals = useQuery({ queryKey: ['liftGoals'], queryFn: () => api<Record<string, number>>('/api/lift-goals') })
  const [selected, setSelected] = useState(BIG_FOUR_LIFTS[0])
  const [mode, setMode] = useAnimatedState<'view' | 'log' | 'goals'>('view')
  const [historyOpen, setHistoryOpen] = useState(false)

  const remove = useQueued<RemoveVars>(QUEUED.remove)
  const unsynced = useUnsyncedIds()

  const loaded = sets.data && goals.data && me.data && weights.data
  const sex = me.data?.sex ?? null
  const bodyweight = weights.data?.[0]?.weightKg ?? null
  const bigFourSets = (sets.data ?? []).filter((s) => BIG_FOUR_LIFTS.includes(s.exerciseName))
  const ranked = rankBigFour(bigFourSets, bodyweight, sex)

  const current = ranked.find((r) => r.name === selected)!
  const goal = goals.data?.[selected]
  const levels = getStrengthReferenceLines(selected, bodyweight, sex)
  const history = bigFourSets
    .flatMap((s) => (s.exerciseName === selected && s.weightKg != null ? [{ loggedAt: s.performedAt, value: s.weightKg }] : []))
    .reverse() // oldest first
  const refresh = () => void Promise.all([sets.refetch(), goals.refetch(), me.refetch(), weights.refetch()])

  return (
    <Screen>
      <Card title={t.lifts.title} right={loaded && mode === 'view' ? <Button label={t.lifts.log} icon={Dumbbell} variant="small" onPress={() => setMode('log')} /> : null}>
        {!loaded && !(sets.isLoadingError || goals.isLoadingError) && <Muted>{t.common.loading}</Muted>}
        {(sets.isLoadingError || goals.isLoadingError) && <ErrorText onPress={refresh}>{t.phone.liftsFailed}</ErrorText>}

        {loaded && mode === 'log' && <LogLiftForm initialLift={selected} onDone={() => setMode('view')} />}
        {loaded && mode === 'goals' && <GoalsForm goals={goals.data} onDone={() => setMode('view')} />}

        {loaded && mode === 'view' && (
          <>
            <View style={styles.tiles}>
              {ranked.map(({ name, latest, tier }, i) => (
                <Pressable
                  key={name}
                  onPress={() => setSelected(name)}
                  accessibilityRole="button"
                  accessibilityState={{ selected: selected === name }}
                  accessibilityLabel={`${liftName(name)}: ${latest ? `${t.phone.rank(i + 1)}, ${describe(latest)}${tier ? `, ${t.lifts.tiers[tier.label as keyof typeof t.lifts.tiers] ?? tier.label}` : ''}` : t.lifts.notLogged}`}
                  style={[styles.tile, selected === name && styles.tileSelected]}
                >
                  <View style={styles.tileTop}>
                    <Text style={latest ? styles.rank : ui.muted}>{latest ? `#${i + 1}` : '–'}</Text>
                    {tier && <Text>{tier.icon}</Text>}
                  </View>
                  <Text style={latest ? ui.text : ui.muted}>{liftName(name)}</Text>
                  <Text style={latest ? styles.tileValue : ui.muted}>{latest ? describe(latest) : t.lifts.notLogged}</Text>
                </Pressable>
              ))}
            </View>

            {sex == null && bigFourSets.length > 0 && <Muted>{t.phone.needSex}</Muted>}

            <View style={styles.detail}>
              <View style={styles.detailHeader}>
                <Text style={ui.text}>
                  {t.phone.goalOf(liftName(selected))} <Text style={styles.strong}>{goal ? `${goal} kg` : t.lifts.notSet}</Text>
                </Text>
                <Button label={goal ? t.weight.editGoals : t.weight.setGoals} icon={goal ? Pencil : Plus} variant="small" onPress={() => setMode('goals')} />
              </View>
              {current.tier && <Text style={ui.text}>{current.tier.icon} {t.lifts.tiers[current.tier.label as keyof typeof t.lifts.tiers] ?? current.tier.label}</Text>}
              {history.length > 0 ? (
                <LineChart data={history} unit="kg" goal={goal} referenceLines={levels.map((level) => ({ ...level, label: t.lifts.tiers[level.label as keyof typeof t.lifts.tiers] ?? level.label }))} label={t.phone.progressOf(liftName(selected))} />
              ) : (
                <Muted>{t.lifts.noEntries(liftName(selected))}</Muted>
              )}
              {levels.length > 0 && (
                <View style={{ gap: 2 }}>
                  <Muted>{t.phone.levelsAt(bodyweight ?? 0)}</Muted>
                  {levels.map((level) => (
                    <Text
                      key={level.label}
                      style={(current.latest?.weightKg ?? 0) >= level.value ? ui.text : ui.muted}
                    >
                      {t.lifts.tiers[level.label as keyof typeof t.lifts.tiers] ?? level.label}: {level.value} kg
                    </Text>
                  ))}
                </View>
              )}
            </View>

            {bigFourSets.length > 0 && <Button label={t.phone.recentLifts} icon={History} variant="secondary" onPress={() => setHistoryOpen(true)} />}
          </>
        )}
      </Card>

      <Sheet visible={historyOpen} title={t.phone.recentLifts} onClose={() => setHistoryOpen(false)}>
        {bigFourSets.slice(0, 20).map((set) => (
          <View key={set.id} style={styles.row}>
            <View style={{ flex: 1 }}>
              <Text style={ui.text}>
                {liftName(set.exerciseName)} · {describe(set)}
              </Text>
              <Muted>
                {formatDate(set.performedAt, t.locale)}
                {set.rpe != null ? ` · ${formatEffort(set.rpe)}` : ''}
              </Muted>
              {unsynced.has(set.id) && <Unsynced />}
            </View>
            <Button
              label={t.common.remove}
              variant="small"
              onPress={() =>
                remove.mutate({
                  label: t.phone.removeNamed(`${liftName(set.exerciseName)} ${describe(set)}`),
                  path: `/api/workout-sets/${set.id}`,
                  cacheKey: ['workoutSets'],
                  id: set.id,
                })
              }
              accessibilityLabel={t.phone.removeNamed(`${liftName(set.exerciseName)} ${describe(set)}, ${formatDate(set.performedAt, t.locale)}`)}
            />
          </View>
        ))}
      </Sheet>
    </Screen>
  )
}

// Queued like the other writes (see queue.ts): shown straight away, sent when online.
function LogLiftForm({ initialLift, onDone }: { initialLift: string; onDone: () => void }) {
  const t = useT()
  const addSet = useQueued<AddSetVars>(QUEUED.addSet)
  const [lift, setLift] = useState(initialLift)
  const [weightKg, setWeightKg] = useState('')
  const [reps, setReps] = useState('')
  const [rpe, setRpe] = useState<number | null>(null)

  const save = () => {
    const set: WorkoutSet = {
      id: randomUUID(),
      exerciseName: lift,
      weightKg: Number(weightKg),
      reps: reps ? Number(reps) : null,
      rpe,
      performedAt: new Date().toISOString(),
    }
    addSet.mutate({ label: `${t.lifts.names[lift as keyof typeof t.lifts.names] ?? lift} ${describe(set)}`, set })
    onDone()
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={ui.cardTitle}>{t.lifts.log}</Text>
      <View style={ui.chips}>
        {BIG_FOUR_LIFTS.map((name) => (
          <Chip key={name} label={t.lifts.names[name as keyof typeof t.lifts.names] ?? name} selected={lift === name} onPress={() => setLift(name)} />
        ))}
      </View>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        <Field label={t.weight.weightKg} value={weightKg} onChange={setWeightKg} numeric />
        <Field label={t.lifts.repsOptional} value={reps} onChange={(v) => setReps(v.replace(/\D/g, ''))} keyboardType="number-pad" />
      </View>
      <View style={{ gap: 8 }}>
        <Muted>{rpe == null ? t.phone.effortHint : formatEffort(rpe)}</Muted>
        <View style={ui.chips}>
          <Chip label={t.lifts.none} selected={rpe == null} onPress={() => setRpe(null)} style={styles.rpeCell} />
          {RPE_VALUES.map((value) => (
            <Chip
              key={value}
              label={String(value)}
              selected={rpe === value}
              onPress={() => setRpe(value)}
              style={styles.rpeCell}
              accessibilityLabel={formatEffort(value)}
            />
          ))}
        </View>
      </View>
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Button label={t.common.add} onPress={save} disabled={!(Number(weightKg) > 0)} />
        </View>
        <Button label={t.common.cancel} variant="secondary" onPress={onDone} />
      </View>
    </View>
  )
}

// Only the lifts given a value are sent; an emptied field keeps its old goal, as on the web.
function GoalsForm({ goals, onDone }: { goals: Record<string, number>; onDone: () => void }) {
  const t = useT()
  const setGoals = useQueued<SetLiftGoalsVars>(QUEUED.setLiftGoals)
  const [form, setForm] = useState(() => Object.fromEntries(BIG_FOUR_LIFTS.map((name) => [name, goals[name] ? String(goals[name]) : ''])))

  const changed = Object.fromEntries(
    Object.entries(form)
      .filter(([name, value]) => value !== '' && Number(value) > 0 && Number(value) !== goals[name])
      .map(([name, value]) => [name, Number(value)]),
  )

  const save = () => {
    setGoals.mutate({ label: t.phone.liftGoals, goals: changed })
    onDone()
  }

  return (
    <View style={{ gap: 12 }}>
      <Text style={ui.cardTitle}>{t.phone.liftGoals}</Text>
      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        {BIG_FOUR_LIFTS.map((name) => (
          <Field key={name} label={`${t.lifts.names[name as keyof typeof t.lifts.names] ?? name} (kg)`} value={form[name]} onChange={(v) => setForm({ ...form, [name]: v })} numeric />
        ))}
      </View>
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Button label={t.phone.saveGoals} onPress={save} disabled={Object.keys(changed).length === 0} />
        </View>
        <Button label={t.common.cancel} variant="secondary" onPress={onDone} />
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  tiles: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  tile: { flexBasis: '47%', flexGrow: 1, gap: 4, padding: 12, borderRadius: 12, borderWidth: 1, borderColor: colors.border },
  tileSelected: { borderColor: colors.text, backgroundColor: 'rgba(220, 224, 217, 0.1)' },
  tileTop: { flexDirection: 'row', justifyContent: 'space-between' },
  tileValue: { fontSize: 18, fontWeight: '600', color: colors.text },
  rank: { fontWeight: '700', color: colors.text },
  detail: { gap: 8, paddingTop: 12, borderTopWidth: 1, borderTopColor: colors.border },
  detailHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: 8 },
  strong: { fontWeight: '600' },
  rpeCell: { flexBasis: '17%', flexGrow: 1, paddingHorizontal: 0, alignItems: 'center' }, // five to a row: two even rows
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
})

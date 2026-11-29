import { useState } from 'react'
import { View } from 'react-native'
import { describeTiming, setsBody, toSetRows, type SetRow } from '@gainz/shared/sessions'
import type { SplitLog, WorkoutSet } from '@gainz/shared/types'
import { Plus, X } from '../../icons'
import { QUEUED, useQueued, type ReplaceSetsVars, type UpdateLogVars } from '../../queue'
import { Button, Field, IconButton, Muted, styles as ui, animateLayout } from '../../ui'
import { formatDate, styles } from './styles'
import { useT } from '../../i18n'

// Form rows (SetRow): the inputs' text, plus what the form doesn't show, kept
// through a save. Saving replaces the day's sets with the rows in one queued
// write (one transaction on the server), so it can't stop halfway.
const emptyRow = (): SetRow => ({ exerciseName: '', weightKg: '', reps: '' })

export default function SessionEditor({ log, sets, onDone }: { log: SplitLog; sets: WorkoutSet[]; onDone: () => void }) {
  const t = useT()
  const replaceSets = useQueued<ReplaceSetsVars>(QUEUED.replaceSets)
  const updateLog = useQueued<UpdateLogVars>(QUEUED.updateLog)
  const [rows, setRows] = useState<SetRow[]>(() => (sets.length > 0 ? toSetRows(sets) : [emptyRow()]))
  const [duration, setDuration] = useState(log.durationMinutes ? String(log.durationMinutes) : '')

  const edit = (index: number, changes: Partial<SetRow>) => setRows(rows.map((r, i) => (i === index ? { ...r, ...changes } : r)))

  const save = () => {
    replaceSets.mutate({ label: t.phone.exercisesOn(formatDate(log.loggedAt, t.locale)), splitId: log.splitId, log, body: setsBody(rows) })
    const minutes = Number(duration)
    if (minutes > 0 && minutes !== log.durationMinutes) {
      updateLog.mutate({ label: `${t.session.duration}: ${minutes}`, splitId: log.splitId, logId: log.id, changes: { durationMinutes: Math.round(minutes) } })
    }
    onDone()
  }

  return (
    <View style={{ gap: 12 }}>
      <Muted>{t.phone.exercises}</Muted>
      {rows.map((row, index) => (
        <View key={index} style={styles.exercise}>
          <Field label={t.session.exercise} value={row.exerciseName} onChange={(v) => edit(index, { exerciseName: v })} />
          <View style={[ui.row, { alignItems: 'flex-end' }]}>
            <Field label="kg" value={row.weightKg} onChange={(v) => edit(index, { weightKg: v })} numeric />
            <Field label={t.phone.reps} value={row.reps} onChange={(v) => edit(index, { reps: v.replace(/\D/g, '') })} keyboardType="number-pad" />
            <Field label={t.session.setsLabel} value={row.sets ?? ''} onChange={(v) => edit(index, { sets: v.replace(/\D/g, '') })} keyboardType="number-pad" />
            <IconButton icon={X} label={row.exerciseName ? t.phone.removeNamed(row.exerciseName) : t.session.removeExercise} onPress={() => animateLayout(() => setRows(rows.filter((_, i) => i !== index)))} />
          </View>
          {row.kept && describeTiming(row.kept, t) !== '' && <Muted>{describeTiming(row.kept, t)}</Muted>}
        </View>
      ))}
      <Button label={t.phone.addExercise} icon={Plus} variant="secondary" onPress={() => animateLayout(() => setRows([...rows, emptyRow()]))} />
      <Field label={t.session.duration} value={duration} onChange={(v) => setDuration(v.replace(/\D/g, ''))} keyboardType="number-pad" />
      <View style={ui.row}>
        <View style={{ flex: 1 }}>
          <Button label={t.session.save} onPress={save} />
        </View>
        <Button label={t.common.cancel} variant="secondary" onPress={onDone} />
      </View>
    </View>
  )
}

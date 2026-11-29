import { useState } from 'react'
import { View } from 'react-native'
import { randomUUID } from 'expo-crypto'
import { startOfLocalDay } from '@gainz/shared/dates'
import { dayColor, dayIcon } from '@gainz/shared/dayColors'
import { logOnDay, routineOf, suggestedDayIndex, uniqueDays } from '@gainz/shared/splits'
import type { SplitLog, WorkoutSet, WorkoutSplit } from '@gainz/shared/types'
import { Check, History, Timer } from '../../icons'
import { QUEUED, useQueued, type LogDayVars } from '../../queue'
import { Text, Button, Card, Muted, styles as ui, useAnimatedState } from '../../ui'
import { setWorkout, startWorkout, useWorkout } from '../../workout'
import { formatDate, styles } from './styles'
import { useT } from '../../i18n'
import { Tile } from './parts'
import { DAY_ICON_COMPONENTS } from './dayStyle'
import Calendar from './Calendar'
import LogRow from './LogRow'

// `logs` are every routine's: the calendar shows them all, each with its own
// routine's days. Logging and the next-day suggestion use the active routine.
export default function Logger({
  split,
  splits,
  logs,
  sets,
  onOpenLog,
  onOpenHistory,
}: {
  split: WorkoutSplit
  splits: WorkoutSplit[]
  logs: SplitLog[]
  sets: WorkoutSet[] | undefined
  onOpenLog: (logId: string) => void
  onOpenHistory: () => void
}) {
  const t = useT()
  const [pickedDate, setPickedDate] = useAnimatedState<Date | null>(null) // null: today
  const [picked, setPicked] = useState<number | null>(null)
  const own = logs.filter((l) => l.splitId === split.id)
  const routineFor = (log: SplitLog) => routineOf(splits, log) ?? split
  const suggested = split.days.indexOf(split.days[suggestedDayIndex(split.days, own)])
  const selected = picked ?? suggested
  const logDay = useQueued<LogDayVars>(QUEUED.logDay)
  const workout = useWorkout()

  const target = pickedDate ?? startOfLocalDay()
  const targetLog = logOnDay(logs, target)
  const targetRoutine = targetLog ? routineFor(targetLog) : split

  // Queued (see queue.ts). The day's bounds are fixed now, on the phone: sent
  // after midnight, it still counts for the day it was meant for. A past day is
  // logged at its noon, as on the web.
  const log = (completed: boolean, live = false) => {
    const dayEnd = new Date(target.getFullYear(), target.getMonth(), target.getDate() + 1)
    const loggedAt = pickedDate ? new Date(target.getFullYear(), target.getMonth(), target.getDate(), 12) : new Date()
    const id = randomUUID()
    logDay.mutate({
      label: `${split.days[selected]} (${completed ? t.training.done : t.training.skipped})`,
      splitId: split.id,
      log: { id, dayIndex: selected, completed, loggedAt: loggedAt.toISOString() },
      dayStart: target.toISOString(),
      dayEnd: dayEnd.toISOString(),
    })
    // Straight on to the exercises, as on the web, or the live workout.
    if (live) startWorkout(split, { id, dayIndex: selected, durationMinutes: null }, logs, sets ?? [])
    else if (completed) onOpenLog(id)
  }

  // Only today can be trained live. One workout at a time: while one is going,
  // this takes you back to it.
  // Not on a day logged under an older routine: its workout would use that routine's days.
  const live = !pickedDate && (!targetLog || (targetLog.completed && targetLog.splitId === split.id))
  const liveButton = workout ? (
    <Button label={t.phone.backToWorkout(workout.day)} icon={Timer} onPress={() => setWorkout({ ...workout, open: true })} />
  ) : (
    <Button
      label={targetLog ? t.phone.continueWorkout : t.phone.startWorkout}
      icon={Timer}
      disabled={!sets}
      onPress={() => (targetLog ? startWorkout(split, targetLog, logs, sets ?? []) : log(true, true))}
    />
  )

  return (
    <Card>
      <Calendar
        mark={(date) => {
          const day = logOnDay(logs, date)
          const routine = day && routineFor(day)
          return day && routine && { filled: day.completed, note: day.completed ? t.training.dayDone(routine.days[day.dayIndex]) : t.training.skippedNote, color: dayColor(routine, day.dayIndex) }
        }}
        selected={target}
        onSelect={setPickedDate}
      />
      <View style={styles.legend}>
        <View style={[styles.legendSwatch, styles.dayDone]} />
        <Muted>{t.training.done}</Muted>
        {uniqueDays(split.days).map(({ label, index }) =>
          dayColor(split, index) ? (
            <View key={index} style={styles.legend}>
              <View style={[styles.legendSwatch, { backgroundColor: dayColor(split, index)! }]} />
              <Muted>{label}</Muted>
            </View>
          ) : null,
        )}
        <View style={[styles.legendSwatch, styles.daySkipped]} />
        <Muted>{t.training.skipped}</Muted>
        <View style={{ flex: 1 }} />
        {logs.length > 0 && <Button label={t.phone.recentDays} icon={History} variant="small" onPress={onOpenHistory} />}
      </View>

      <View style={styles.divider} />

      {targetLog ? (
        <>
          <LogRow split={targetRoutine} log={targetLog} onEdit={() => onOpenLog(targetLog.id)} />
          {live && liveButton}
          <Muted>{t.phone.removeNote}</Muted>
        </>
      ) : (
        <>
          <Text style={styles.question} accessibilityRole="header">
            {pickedDate ? t.training.whatOn(formatDate(target.toISOString(), t.locale)) : t.training.whatToday}
          </Text>
          <View style={ui.chips}>
            {uniqueDays(split.days).map(({ label, index }) => (
              <Tile
                key={index}
                half
                title={label}
                icon={dayIcon(split, label) && DAY_ICON_COMPONENTS[dayIcon(split, label)!]}
                color={dayColor(split, index)}
                subtitle={index === suggested ? t.phone.upNext : undefined}
                selected={selected === index}
                onPress={() => setPicked(index)}
              />
            ))}
          </View>
          {live && liveButton}
          <View style={ui.row}>
            <View style={{ flex: 1 }}>
              <Button label={t.training.markDone} icon={Check} variant={live ? 'secondary' : 'primary'} onPress={() => log(true)} />
            </View>
            <View style={{ flex: 1 }}>
              <Button label={t.training.markSkipped} variant="secondary" onPress={() => log(false)} />
            </View>
          </View>
        </>
      )}
    </Card>
  )
}

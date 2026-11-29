import { View } from 'react-native'
import { uniqueDays } from '@gainz/shared/splits'
import type { SplitLog, WorkoutSet, WorkoutSplit } from '@gainz/shared/types'
import { QUEUED, useQueued, type UpdateLogVars } from '../../queue'
import { Button, Chip, Muted, styles as ui } from '../../ui'
import { formatDate } from './styles'
import SessionEditor from './SessionEditor'
import { useT } from '../../i18n'

// A logged day opened up: change which day it was or whether it was done, and
// (when done) its exercises and duration.
export default function LogEditor({
  split,
  log,
  sets,
  onClose,
}: {
  split: WorkoutSplit
  log: SplitLog
  sets: WorkoutSet[] | undefined
  onClose: () => void
}) {
  const t = useT()
  const updateLog = useQueued<UpdateLogVars>(QUEUED.updateLog)
  const day = split.days[log.dayIndex]
  const update = (changes: UpdateLogVars['changes'], what: string) =>
    updateLog.mutate({ label: `${t.phone.dayOn(day, formatDate(log.loggedAt, t.locale))}: ${what}`, splitId: log.splitId, logId: log.id, changes })

  return (
    <View style={{ gap: 12 }}>
      <View style={ui.chips}>
        {uniqueDays(split.days).map(({ label, index }) => (
          <Chip
            key={index}
            label={label}
            selected={split.days.indexOf(day) === index}
            onPress={() => split.days.indexOf(day) !== index && update({ dayIndex: index }, label)}
          />
        ))}
      </View>
      <View style={ui.chips}>
        <Chip label={t.training.done} selected={log.completed} onPress={() => !log.completed && update({ completed: true }, t.training.done)} />
        <Chip label={t.training.skipped} selected={!log.completed} onPress={() => log.completed && update({ completed: false }, t.training.skipped)} />
      </View>

      {log.completed && sets && <SessionEditor log={log} sets={sets.filter((s) => s.splitLogId === log.id)} onDone={onClose} />}
      {log.completed && !sets && <Muted>{t.phone.loadingExercises}</Muted>}
      {!log.completed && <Button label={t.common.close} variant="secondary" onPress={onClose} />}
    </View>
  )
}

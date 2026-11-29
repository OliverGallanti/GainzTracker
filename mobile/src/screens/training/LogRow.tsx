import { View } from 'react-native'
import { dayColor, dayIcon } from '@gainz/shared/dayColors'
import type { SplitLog, WorkoutSplit } from '@gainz/shared/types'
import { QUEUED, useQueued, useUnsyncedIds, type RemoveVars } from '../../queue'
import { Button, Muted, Unsynced } from '../../ui'
import { formatDate, styles } from './styles'
import { DayPill } from './dayStyle'
import { useT } from '../../i18n'

export default function LogRow({ split, log, onEdit }: { split: WorkoutSplit; log: SplitLog; onEdit: () => void }) {
  const t = useT()
  const remove = useQueued<RemoveVars>(QUEUED.remove)
  const unsynced = useUnsyncedIds()
  const name = t.phone.dayOn(split.days[log.dayIndex], formatDate(log.loggedAt, t.locale))

  return (
    <View style={styles.row}>
      <View style={{ flex: 1 }}>
        <View style={{ alignItems: 'flex-start' }}>
          <DayPill name={split.days[log.dayIndex]} color={dayColor(split, log.dayIndex)} icon={dayIcon(split, split.days[log.dayIndex])} />
        </View>
        <Muted>
          {formatDate(log.loggedAt, t.locale)} · {log.completed ? t.training.done : t.training.skipped}
          {log.durationMinutes ? ` · ${t.training.minutes(log.durationMinutes)}` : ''}
        </Muted>
        {unsynced.has(log.id) && <Unsynced />}
      </View>
      <Button label={t.common.edit} variant="small" onPress={onEdit} accessibilityLabel={t.logFood.editNamed(name)} />
      <Button
        label={t.common.remove}
        variant="small"
        onPress={() =>
          remove.mutate({ label: t.phone.removeNamed(name), path: `/api/workout-splits/${log.splitId}/logs/${log.id}`, cacheKey: ['training'], id: log.id })
        }
        accessibilityLabel={t.phone.removeNamed(name)}
      />
    </View>
  )
}

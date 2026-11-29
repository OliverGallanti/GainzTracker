import { useState } from 'react'
import { Linking, View } from 'react-native'
import * as Updates from 'expo-updates'
import { APP_VERSION, AUTHOR, AUTHOR_LINKS, FOOD_DATA_CREDITS, SERVER_CREDITS } from '@gainz/shared/about'
import { missingProfileFields } from '@gainz/shared/onboarding'
import { ACTIVITY_LEVELS } from '@gainz/shared/tdee'
import type { Me, Sex } from '@gainz/shared/types'
import { useAuth } from '../auth'
import { useMe } from '../queries'
import { QUEUED, useQueued, type UpdateMeVars } from '../queue'
import { Text, Button, Card, Chip, ErrorText, Field, Muted, Screen, Sheet, styles as ui } from '../ui'
import { LANG_KEYS, LANGUAGES, type Strings } from '@gainz/shared/i18n'
import { setLang, useLang, useT } from '../i18n'

const text = (value: number | null | undefined) => (value == null ? '' : String(value))

export default function ProfileScreen() {
  const t = useT()
  const lang = useLang()
  const { signOut } = useAuth()
  const me = useMe()
  const [deleting, setDeleting] = useState(false)

  return (
    <Screen>
      <Card title={t.tabs.profile}>
        {me.isPending && <Muted>{t.common.loading}</Muted>}
        {me.isLoadingError && <ErrorText onPress={() => void me.refetch()}>{t.phone.profileFailed}</ErrorText>}
        {me.data && <ProfileForm me={me.data} />}
      </Card>

      <Card title={t.common.language}>
        <View style={ui.chips}>
          {LANG_KEYS.map((key) => (
            <Chip key={key} label={LANGUAGES[key]} selected={lang === key} onPress={() => setLang(key)} />
          ))}
        </View>
      </Card>

      <Card title={t.phone.account}>
        {me.data && <Muted>{t.phone.signedInAs(me.data.email)}</Muted>}
        <Button label={t.phone.signOut} variant="secondary" onPress={() => void signOut()} />
        <Button label={t.profile.deleteTitle} variant="small" onPress={() => setDeleting(true)} />
      </Card>

      <Sheet visible={deleting} title={t.profile.deleteTitle} onClose={() => setDeleting(false)}>
        <DeleteAccount />
      </Sheet>

      <About />
    </Screen>
  )
}

// Erases the account and everything in it on the server, then signs out.
function DeleteAccount() {
  const t = useT()
  const { deleteAccount } = useAuth()
  const [typed, setTyped] = useState('')
  const [sending, setSending] = useState(false)
  const [failed, setFailed] = useState(false)

  const confirm = async () => {
    setSending(true)
    setFailed(false)
    try {
      await deleteAccount() // signs out on success, which closes this screen
    } catch {
      setFailed(true)
      setSending(false)
    }
  }

  return (
    <Card>
      <Text>{t.profile.deleteIntro}</Text>
      <Text style={{ fontWeight: '600' }}>{t.profile.deleteWarning}</Text>
      <Muted>{t.phone.needConnection}</Muted>
      <Field label={t.profile.typeToConfirm(t.profile.deleteWord)} value={typed} onChange={setTyped} autoCapitalize="characters" autoCorrect={false} />
      <Button
        label={sending ? t.profile.deleting : t.profile.deleteButton}
        variant="danger"
        disabled={typed.trim().toUpperCase() !== t.profile.deleteWord || sending}
        onPress={() => void confirm()}
      />
      {failed && <ErrorText>{t.phone.deleteFailed}</ErrorText>}
    </Card>
  )
}

const APP_CREDITS = [
  { name: 'React Native', url: 'https://reactnative.dev' },
  { name: 'Expo', url: 'https://expo.dev' },
  { name: 'TanStack Query', url: 'https://tanstack.com/query' },
  { name: 'Lucide', url: 'https://lucide.dev', note: 'icons' as const },
  { name: 'Manrope', url: 'https://fonts.google.com/specimen/Manrope', note: 'typeface' as const },
]
const credits = (t: Strings) => [
  { title: t.credits.foodData, items: FOOD_DATA_CREDITS.map((item) => ({ ...item, note: t.credits.openFoodFactsNote })) },
  { title: t.credits.app, items: APP_CREDITS.map((item) => ({ ...item, note: item.note && t.credits[item.note] })) },
  { title: t.credits.server, items: SERVER_CREDITS.map((item) => ({ ...item, note: item.note && t.credits.passkeys })) },
]

// Which code this phone is running: the release, and the over-the-air update on
// top of the installed app (or none: the code the app was built with). Checking
// downloads a waiting update and restarts into it, instead of waiting for the
// next two launches.
function About() {
  const t = useT()
  const [status, setStatus] = useState<string | null>(null)
  const [creditsOpen, setCreditsOpen] = useState(false)
  const running = !Updates.isEnabled
    ? t.phone.devBuild
    : Updates.isEmbeddedLaunch || !Updates.createdAt
      ? t.phone.embedded
      : t.phone.updateFrom(Updates.createdAt.toLocaleString(t.locale, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }))

  const check = async () => {
    try {
      setStatus(t.phone.checking)
      const { isAvailable } = await Updates.checkForUpdateAsync()
      if (!isAvailable) return setStatus(t.phone.latest)
      setStatus(t.phone.downloading)
      await Updates.fetchUpdateAsync()
      await Updates.reloadAsync()
    } catch {
      setStatus(t.phone.checkFailed)
    }
  }

  return (
    <Card title={t.phone.about}>
      <Text style={ui.text}>
        Gainz.Tracker v{APP_VERSION} · {t.credits.madeBy(AUTHOR)}
      </Text>
      <Muted>{running}</Muted>
      {Updates.updateId && (
        <Muted>
          {t.phone.updateInfo(Updates.updateId.slice(0, 8), Updates.channel ?? '-', Updates.runtimeVersion?.slice(0, 7) ?? '-')}
        </Muted>
      )}
      {Updates.isEnabled && <Button label={t.phone.checkUpdates} variant="secondary" onPress={() => void check()} />}
      {status && <Muted>{status}</Muted>}
      <View style={ui.chips}>
        {AUTHOR_LINKS.map((link) => (
          <Button key={link.name} label={link.name} variant="small" onPress={() => void Linking.openURL(link.url)} />
        ))}
        <Button label={t.credits.title} variant="small" onPress={() => setCreditsOpen(true)} />
      </View>

      <Sheet visible={creditsOpen} title={t.credits.title} onClose={() => setCreditsOpen(false)}>
        <Muted>{t.credits.intro(AUTHOR)}</Muted>
        {credits(t).map((group) => (
          <View key={group.title} style={{ gap: 6 }}>
            <Text style={[ui.text, { fontWeight: '600' }]} accessibilityRole="header">
              {group.title}
            </Text>
            {group.items.map((item) => (
              <Text key={item.name} style={ui.muted}>
                <Text style={[ui.text, { textDecorationLine: 'underline' }]} accessibilityRole="link" onPress={() => void Linking.openURL(item.url)}>
                  {item.name}
                </Text>
                {item.note ? ` - ${item.note}` : ''}
              </Text>
            ))}
          </View>
        ))}
      </Sheet>
    </Card>
  )
}

// Queued like every other write (see queue.ts), so it works offline too. Only
// fields that changed are sent; a field can be changed but not cleared, as on the web.
function ProfileForm({ me }: { me: Me }) {
  const t = useT()
  const update = useQueued<UpdateMeVars>(QUEUED.updateMe)
  const [sex, setSex] = useState<Sex | null>(me.sex)
  const [activityLevel, setActivityLevel] = useState(me.activityLevel)
  const [form, setForm] = useState({
    age: text(me.age),
    heightCm: text(me.heightCm),
    weightGoalKg: text(me.weightGoalKg),
    bodyFatGoalPercent: text(me.bodyFatGoalPercent),
  })
  const [saved, setSaved] = useState(false)

  const age = form.age === '' ? null : Number(form.age)
  const invalid =
    (age != null && !(Number.isInteger(age) && age >= 10 && age <= 120)) ||
    (form.heightCm !== '' && !(Number(form.heightCm) > 0)) ||
    (form.weightGoalKg !== '' && !(Number(form.weightGoalKg) > 0)) ||
    (form.bodyFatGoalPercent !== '' && !(Number(form.bodyFatGoalPercent) >= 0 && Number(form.bodyFatGoalPercent) <= 100))

  const changes: UpdateMeVars['changes'] = {}
  if (sex && sex !== me.sex) changes.sex = sex
  if (activityLevel && activityLevel !== me.activityLevel) changes.activityLevel = activityLevel
  for (const key of ['age', 'heightCm', 'weightGoalKg', 'bodyFatGoalPercent'] as const) {
    if (form[key] !== '' && Number(form[key]) !== me[key]) changes[key] = Number(form[key])
  }
  const hasChanges = Object.keys(changes).length > 0

  const save = () => {
    update.mutate({ label: t.tabs.profile, changes })
    setSaved(true)
  }

  // What's still blank, after this form's unsaved edits.
  const missing = missingProfileFields({ sex, age, activityLevel })

  return (
    <View style={{ gap: 12 }}>
      <Muted>{t.phone.profileIntro}</Muted>
      {missing.length > 0 && <Text style={{ color: '#fcd34d' }}>{t.onboarding.missing(missing.map((field) => t.onboarding.fields[field as keyof typeof t.onboarding.fields]).join(', '))}</Text>}

      <Text style={ui.label}>{t.profile.sex}</Text>
      <View style={ui.chips}>
        {(['male', 'female'] as const).map((value) => (
          <Chip key={value} label={value === 'male' ? t.profile.male : t.profile.female} selected={sex === value} onPress={() => setSex(value)} />
        ))}
      </View>

      <Text style={ui.label}>{t.profile.activityLevel}</Text>
      <View style={{ gap: 8 }}>
        {ACTIVITY_LEVELS.map((level) => (
          <Chip key={level.key} label={t.profile.activityLevels[level.key as keyof typeof t.profile.activityLevels]} selected={activityLevel === level.key} onPress={() => setActivityLevel(level.key)} />
        ))}
      </View>

      <View style={[ui.row, { flexWrap: 'wrap' }]}>
        <Field label={t.profile.age} value={form.age} onChange={(v) => setForm({ ...form, age: v.replace(/\D/g, '') })} keyboardType="number-pad" />
        <Field label={t.weight.heightCm} value={form.heightCm} onChange={(v) => setForm({ ...form, heightCm: v })} numeric />
        <Field label={t.weight.weightGoal} value={form.weightGoalKg} onChange={(v) => setForm({ ...form, weightGoalKg: v })} numeric />
        <Field
          label={t.weight.bodyFatGoal}
          value={form.bodyFatGoalPercent}
          onChange={(v) => setForm({ ...form, bodyFatGoalPercent: v })}
          numeric
        />
      </View>

      {invalid && <ErrorText>{t.phone.profileInvalid}</ErrorText>}
      <Button label={t.phone.saveProfile} onPress={save} disabled={!hasChanges || invalid} />
      {saved && !hasChanges && <Muted>{t.phone.saved}</Muted>}
    </View>
  )
}

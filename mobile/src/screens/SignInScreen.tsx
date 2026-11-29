import { useState } from 'react'
import { ActivityIndicator, Pressable, StyleSheet, View } from 'react-native'
import { Image } from 'expo-image'
import { useAuth } from '../auth'
import { colors } from '../theme'
import { Text } from '../ui'
import { useT } from '../i18n'

export default function SignInScreen() {
  const t = useT()
  const { signIn } = useAuth()
  const [pending, setPending] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleSignIn = async () => {
    setPending(true)
    setError(null)
    try {
      await signIn()
    } catch (err) {
      // Dev builds show the real cause (e.g. Google's DEVELOPER_ERROR when the
      // Android OAuth client or its SHA-1 is missing); release builds stay generic.
      const detail = err instanceof Error ? `${(err as { code?: string }).code ?? ''} ${err.message}`.trim() : String(err)
      setError(__DEV__ ? `${t.phone.signInFailedShort} ${detail}` : t.phone.signInFailed)
    } finally {
      setPending(false)
    }
  }

  return (
    <View style={styles.screen}>
      <Image
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- how React Native loads a bundled image
        source={require('../../assets/GainzTrackerWordmark.svg')}
        // The same logo as the web sign-in and the app header: a square file with
        // the wordmark centred, so cover crops the empty top and bottom.
        contentFit="cover"
        style={styles.logo}
        accessibilityLabel="Gainz.Tracker"
      />
      <Text style={styles.subtitle}>{t.phone.tagline}</Text>

      <Pressable
        onPress={handleSignIn}
        disabled={pending}
        accessibilityRole="button"
        style={({ pressed }) => [styles.button, (pressed || pending) && styles.buttonPressed]}
      >
        {pending ? <ActivityIndicator color={colors.main} /> : <Text style={styles.buttonText}>{t.auth.google}</Text>}
      </Pressable>

      {error && <Text style={styles.error}>{error}</Text>}
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 24, backgroundColor: colors.main },
  logo: { width: 256, aspectRatio: 2.75 },
  subtitle: { marginTop: 8, marginBottom: 32, color: colors.muted },
  button: {
    minHeight: 48,
    minWidth: 240,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: 12,
    backgroundColor: colors.text,
  },
  buttonPressed: { opacity: 0.7 },
  buttonText: { fontSize: 16, fontWeight: '600', color: colors.main },
  error: { marginTop: 16, color: colors.danger },
})

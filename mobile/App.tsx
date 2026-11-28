import { useEffect, useState } from 'react'
import { AccessibilityInfo, Animated, StyleSheet, View } from 'react-native'
import AsyncStorage from '@react-native-async-storage/async-storage'
import * as SplashScreen from 'expo-splash-screen'
import * as Updates from 'expo-updates'
import { StatusBar } from 'expo-status-bar'
import { SafeAreaProvider } from 'react-native-safe-area-context'
import { QueryCache, QueryClient, useIsRestoring } from '@tanstack/react-query'
import { PersistQueryClientProvider } from '@tanstack/react-query-persist-client'
import { UnauthorizedError } from './src/api'
import { AuthProvider, useAuth } from './src/auth'
import SignInScreen from './src/screens/SignInScreen'
import Tabs from './src/Tabs'
import { CACHE_MAX_AGE_MS, CACHE_VERSION, persister } from './src/offline'
import { reapplyQueuedWrites, registerQueuedMutations, shouldSaveMutation } from './src/queue'
import { colors } from './src/theme'
import { Button, ErrorBoundary, ErrorText, Muted, Text } from './src/ui'

// Outside any component, so it runs before the system splash can go away.
void SplashScreen.preventAutoHideAsync()
SplashScreen.setOptions({ duration: 0 }) // its default fade would cover the start of AnimatedSplash
// Normally AnimatedSplash hides it once its logo is drawn. If that never happens
// (something broke while drawing), the app must still not stay on the logo.
setTimeout(() => void SplashScreen.hideAsync().catch(() => {}), 4000)

const hideSplash = () => void SplashScreen.hideAsync().catch(() => {})

// The last resort when drawing the app fails: say what broke, and offer to
// start again without what's saved on the phone (the cached data, queued
// writes and a live workout; the account and everything on the server stay).
function AppError({ error }: { error: Error }) {
  useEffect(hideSplash, [])
  const restart = () => void Updates.reloadAsync().catch(() => {})
  const reset = async () => {
    await Promise.resolve(persister.removeClient()).catch(() => {})
    await AsyncStorage.removeItem('liveWorkout').catch(() => {})
    restart()
  }
  return (
    <View style={styles.error}>
      <Text style={styles.errorTitle}>Something went wrong</Text>
      <ErrorText>{error.message}</ErrorText>
      <Muted>If restarting doesn't help, reset what's saved on this phone. Your account and everything already synced stay; writes still waiting to sync are lost.</Muted>
      <Button label="Restart" onPress={restart} />
      <Button label="Reset saved data and restart" variant="secondary" onPress={() => void reset()} />
    </View>
  )
}

function Root() {
  const { status } = useAuth()
  // Screens wait for the saved data (milliseconds, it's on the phone) so they
  // open on it instead of finding the cache empty.
  const restoring = useIsRestoring()
  const loading = status === 'loading' || restoring
  const [splashDone, setSplashDone] = useState(false)

  return (
    <View style={styles.root}>
      {!loading && (status === 'signedIn' ? <Tabs /> : <SignInScreen />)}
      {!splashDone && <AnimatedSplash ready={!loading} onDone={setSplashDone} />}
    </View>
  )
}

// Android's own splash can only be a still image, so this takes over from it:
// the same logo at the same size and place (imageWidth in app.json), then a
// short scale-up and fade into the app. It only waits for what's on the phone.
const SPLASH_SIZE = 288

function AnimatedSplash({ ready, onDone }: { ready: boolean; onDone: (done: boolean) => void }) {
  const [progress] = useState(() => new Animated.Value(0))
  const [drawn, setDrawn] = useState(false)

  useEffect(() => {
    if (!ready || !drawn) return
    void AccessibilityInfo.isReduceMotionEnabled().then((reduceMotion) => {
      if (reduceMotion) onDone(true)
      else Animated.timing(progress, { toValue: 1, duration: 500, useNativeDriver: true }).start(() => onDone(true))
    })
  }, [ready, drawn, progress, onDone])

  return (
    <Animated.View
      pointerEvents="none"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={[styles.splash, { opacity: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 0] }) }]}
    >
      <Animated.Image
        // eslint-disable-next-line @typescript-eslint/no-require-imports -- how React Native loads a bundled image
        source={require('./assets/android-icon-foreground.png')}
        onLoadEnd={() => {
          setDrawn(true)
          void SplashScreen.hideAsync()
        }}
        style={{
          width: SPLASH_SIZE,
          height: SPLASH_SIZE,
          transform: [{ scale: progress.interpolate({ inputRange: [0, 1], outputRange: [1, 1.2] }) }],
        }}
      />
    </Animated.View>
  )
}

// A rejected token anywhere (expired or revoked) signs the user out, so no screen
// has to handle it. Bridged through a ref-like holder because the QueryClient
// is created before the AuthProvider that knows how to sign out.
const onUnauthorizedRef = { current: () => {} }

function SignOutOn401() {
  const { signOut } = useAuth()
  useEffect(() => {
    onUnauthorizedRef.current = signOut
  }, [signOut])
  return null
}

export default function App() {
  const [queryClient] = useState(() => {
    const client: QueryClient = new QueryClient({
        queryCache: new QueryCache({
          onSuccess: () => reapplyQueuedWrites(client),
          onError: (error) => {
            if (error instanceof UnauthorizedError) onUnauthorizedRef.current()
          },
        }),
        defaultOptions: {
          queries: {
            retry: (count, error) => !(error instanceof UnauthorizedError) && count < 2,
            // Kept in memory as long as it's kept on disk, or it would be dropped
            // before it could be saved/restored.
            gcTime: CACHE_MAX_AGE_MS,
          },
          // Writes that aren't queued (targets, removes) fail straight away offline
          // and say so; queued ones override this (see queue.ts).
          mutations: { networkMode: 'always' },
        },
      })
    registerQueuedMutations(client)
    return client
  })

  return (
    <ErrorBoundary fallback={(error) => <AppError error={error} />}>
      <PersistQueryClientProvider
        client={queryClient}
        persistOptions={{
          persister,
          maxAge: CACHE_MAX_AGE_MS,
          buster: CACHE_VERSION,
          dehydrateOptions: { shouldDehydrateMutation: shouldSaveMutation },
        }}
        onSuccess={() => queryClient.resumePausedMutations()}
      >
        <SafeAreaProvider>
          <AuthProvider>
            <SignOutOn401 />
            <StatusBar style="light" />
            <Root />
          </AuthProvider>
        </SafeAreaProvider>
      </PersistQueryClientProvider>
    </ErrorBoundary>
  )
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.main },
  error: { flex: 1, justifyContent: 'center', gap: 16, padding: 24, backgroundColor: colors.main },
  errorTitle: { fontSize: 20, fontWeight: '700' },
  splash: { ...StyleSheet.absoluteFill, alignItems: 'center', justifyContent: 'center', backgroundColor: colors.main },
})

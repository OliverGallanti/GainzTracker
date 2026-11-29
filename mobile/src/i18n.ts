import { useSyncExternalStore } from 'react'
import AsyncStorage from '@react-native-async-storage/async-storage'
import { isLang, pickLang, STRINGS, type Lang } from '@gainz/shared/i18n'

// The chosen language (Profile > Language): remembered on the phone, else the
// phone's own language.
const KEY = 'lang'

const deviceLocale = () => {
  try {
    return Intl.DateTimeFormat().resolvedOptions().locale
  } catch {
    return 'en'
  }
}

let lang: Lang = pickLang([deviceLocale()])
const listeners = new Set<() => void>()
const notify = () => listeners.forEach((listener) => listener())
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

// Read once at start; it's on the phone, so it lands behind the launch logo.
void AsyncStorage.getItem(KEY)
  .then((saved) => {
    if (isLang(saved) && saved !== lang) {
      lang = saved
      notify()
    }
  })
  .catch(() => {})

export function setLang(next: Lang) {
  lang = next
  notify()
  void AsyncStorage.setItem(KEY, next).catch(() => {})
}

export const useLang = () => useSyncExternalStore(subscribe, () => lang)
// The strings in the chosen language; re-renders when it changes.
export const useT = () => STRINGS[useLang()]

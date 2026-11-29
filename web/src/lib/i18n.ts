import { useSyncExternalStore } from 'react'
import { isLang, pickLang, STRINGS, type Lang } from '@gainz/shared/i18n'

// The chosen language: remembered in this browser, else the browser's own.
const KEY = 'lang'
let lang: Lang = (() => {
  try {
    const saved = localStorage.getItem(KEY)
    if (isLang(saved)) return saved
  } catch {
    // storage blocked: fall back to the browser's language
  }
  return pickLang(navigator.languages)
})()
document.documentElement.lang = lang

const listeners = new Set<() => void>()
const subscribe = (listener: () => void) => {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function setLang(next: Lang) {
  lang = next
  document.documentElement.lang = next
  try {
    localStorage.setItem(KEY, next)
  } catch {
    // not remembered, still applied
  }
  listeners.forEach((listener) => listener())
}

export const useLang = () => useSyncExternalStore(subscribe, () => lang)
// The strings in the chosen language; re-renders when it changes.
export const useT = () => STRINGS[useLang()]

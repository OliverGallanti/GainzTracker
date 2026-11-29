import { Languages } from 'lucide-react'
import { LANG_KEYS, LANGUAGES, type Lang } from '@gainz/shared/i18n'
import { setLang, useLang, useT } from '../lib/i18n'

// In the header bar: the app's language, each listed in its own name.
function LanguageSelect() {
  const lang = useLang()
  const t = useT()
  return (
    <label className="flex items-center gap-1.5 text-third/60">
      <Languages size={16} aria-hidden="true" />
      <span className="sr-only">{t.common.language}</span>
      <select
        value={lang}
        onChange={(e) => setLang(e.target.value as Lang)}
        className="rounded-lg border border-secondary/40 bg-card px-2 py-1.5 text-sm text-third outline-none focus:border-secondary"
      >
        {LANG_KEYS.map((key) => (
          <option key={key} value={key}>
            {LANGUAGES[key]}
          </option>
        ))}
      </select>
    </label>
  )
}

export default LanguageSelect

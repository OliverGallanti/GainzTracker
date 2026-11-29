import { useRef } from 'react'
import { APP_VERSION, AUTHOR, AUTHOR_LINKS, FOOD_DATA_CREDITS, SERVER_CREDITS } from '@gainz/shared/about'
import type { Strings } from '@gainz/shared/i18n'
import { useT } from '../lib/i18n'

// Everything the app stands on (shared/src/about.ts has the parts the phone app
// lists too).
const credits = (t: Strings) => [
  { title: t.credits.foodData, items: FOOD_DATA_CREDITS.map((item) => ({ ...item, note: t.credits.openFoodFactsNote })) },
  {
    title: t.credits.app,
    items: [
      { name: 'React', url: 'https://react.dev' },
      { name: 'Vite', url: 'https://vite.dev' },
      { name: 'Tailwind CSS', url: 'https://tailwindcss.com' },
      { name: 'TanStack Query', url: 'https://tanstack.com/query' },
      { name: 'Recharts', url: 'https://recharts.org' },
      { name: 'Lucide', url: 'https://lucide.dev', note: t.credits.icons },
      { name: 'Manrope', url: 'https://fonts.google.com/specimen/Manrope', note: t.credits.typeface },
      { name: 'ZXing', url: 'https://github.com/zxing-js/library', note: t.credits.barcodes },
    ],
  },
  { title: t.credits.server, items: SERVER_CREDITS.map((item) => (item.note ? { ...item, note: t.credits.passkeys } : item)) },
]

const linkClass = 'underline decoration-secondary/40 underline-offset-2 hover:decoration-secondary'

function Footer() {
  const dialogRef = useRef<HTMLDialogElement>(null)
  const t = useT()

  return (
    <footer className="mt-auto px-4 py-6 text-center text-xs text-third/60 sm:px-6">
      Gainz.Tracker v{APP_VERSION} · {t.credits.madeBy(AUTHOR)}
      {AUTHOR_LINKS.map((link) => (
        <span key={link.name}>
          {' · '}
          <a href={link.url} target="_blank" rel="noreferrer" className={linkClass}>
            {link.name}
          </a>
        </span>
      ))}
      {' · '}
      <button type="button" onClick={() => dialogRef.current?.showModal()} className={linkClass}>
        {t.credits.title}
      </button>

      {/* Native <dialog>: focus trapping, Esc to close and the backdrop come with it. */}
      <dialog
        ref={dialogRef}
        aria-labelledby="credits-title"
        onClick={(e) => e.target === dialogRef.current && dialogRef.current.close()} // click on the backdrop
        className="m-auto w-[calc(100%-2rem)] max-w-md rounded-2xl border border-secondary/40 bg-card p-6 text-left text-third shadow-2xl shadow-black/60 backdrop:bg-black/60 sm:p-8"
      >
        <h2 id="credits-title" className="text-sm font-semibold">
          {t.credits.title}
        </h2>
        <p className="mt-2 text-xs text-third/60">
          Gainz.Tracker v{APP_VERSION}. {t.credits.intro(AUTHOR)}
        </p>

        <div className="mt-4 flex flex-col gap-4">
          {credits(t).map((group) => (
            <section key={group.title}>
              <h3 className="mb-1.5 text-xs font-semibold">{group.title}</h3>
              <ul className="flex flex-col gap-1 text-xs text-third/60">
                {group.items.map((item) => (
                  <li key={item.name}>
                    <a href={item.url} target="_blank" rel="noreferrer" className={`text-third ${linkClass}`}>
                      {item.name}
                    </a>
                    {item.note && <span> - {item.note}</span>}
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>

        <form method="dialog" className="mt-6">
          <button
            type="submit"
            className="w-full rounded-lg border border-secondary/40 px-4 py-2 text-sm font-medium text-third transition hover:border-secondary active:scale-[0.98]"
          >
            {t.common.close}
          </button>
        </form>
      </dialog>
    </footer>
  )
}

export default Footer

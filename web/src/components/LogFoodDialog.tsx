import { useEffect, useRef, useState } from 'react'
import { ChevronLeft, Pencil, Search, Star, Trash2, X } from 'lucide-react'
import { loggedAtOn } from '@gainz/shared/dates'
import { EMPTY_FOOD, eaten as eatenFor, fromMeal, fromProduct, fromSaved, perBasis, savedFrom, startAmount, type FoodDraft } from '@gainz/shared/foods'
import { foodUnits, formatMacro, OTHER_MEAL } from '@gainz/shared/macros'
import type { AmountUnit, Meal, SavedFood } from '@gainz/shared/types'
import { api } from '../lib/api'
import { useLoad } from '../lib/useLoad'
import { useSubmit, ValidationError } from '../lib/useSubmit'
import ProductLookup from './ProductLookup'
import { INPUT, SECTION, round1, withoutNulls, RECENT_KEY, readRecent, SAVED_FOODS_KEY } from './logFood/common'
import { IconButton, Toggle, SourceOption } from './logFood/parts'
import MyFoods from './logFood/MyFoods'
import ValuesForm from './logFood/ValuesForm'
import { useT } from '../lib/i18n'

// Log food, in steps inside one dialog, like the phone: pick where the food
// comes from (My foods, the food database, or typed in), then say how much was
// eaten. Every source ends on the same Amount step, which is also where a
// logged food is edited. The food logic is shared with the phone
// (@gainz/shared/foods).

type Step = 'source' | 'mine' | 'database' | 'values' | 'amount' | 'editSaved'
function LogFoodDialog({
  mealNames,
  defaultMeal,
  editing,
  day,
  onChanged,
  onClose,
}: {
  mealNames: string[]
  defaultMeal: string
  editing?: Meal // set: edit this logged food instead of logging a new one
  day: Date // the day a new food is logged on
  onChanged: () => void // today's foods changed: reload them
  onClose: () => void
}) {
  const t = useT()
  const dialog = useRef<HTMLDialogElement>(null)
  const [start] = useState(() => (editing ? fromMeal(editing) : null))
  const [stack, setStack] = useState<Step[]>([editing ? 'amount' : 'source'])
  const [draft, setDraft] = useState<FoodDraft>(start?.food ?? EMPTY_FOOD)
  const [amount, setAmount] = useState(start ? String(round1(start.amount)) : '')
  const [unit, setUnit] = useState<AmountUnit>(start?.unit ?? 'serving')
  const [mealName, setMealName] = useState(editing ? (editing.mealName ?? OTHER_MEAL) : defaultMeal)
  const [saveToMine, setSaveToMine] = useState(false)
  const [savedToEdit, setSavedToEdit] = useState<SavedFood | null>(null)
  const savedFoods = useLoad<SavedFood[]>(SAVED_FOODS_KEY, () => api('/api/saved-foods'))

  // Opened as a modal as soon as it mounts; Esc and the backdrop close it.
  useEffect(() => {
    dialog.current?.showModal()
  }, [])

  const step = stack[stack.length - 1]
  const previous = stack[stack.length - 2]
  const go = (next: Step) => setStack([...stack, next])
  const back = () => setStack(stack.slice(0, -1))
  const units = foodUnits(draft)

  const toAmount = (food: FoodDraft, replace = false) => {
    const begin = startAmount(food)
    setDraft(food)
    setUnit(begin.unit)
    setAmount(String(begin.amount))
    setSaveToMine(false)
    setStack([...(replace ? stack.slice(0, -1) : stack), 'amount'])
  }

  // From the values form: back to Amount when it was opened from there
  // (keeping the amount), otherwise on to it.
  const valuesDone = (food: FoodDraft) => {
    if (previous === 'amount') {
      setDraft(food)
      if (!foodUnits(food).includes(unit)) setUnit(foodUnits(food)[0])
      back()
    } else toAmount(food, true)
  }

  const result = eatenFor(draft, Number(amount), unit)
  const valid = result != null && result.calories != null && draft.name.trim() !== ''

  const { submit, saving, error } = useSubmit(async () => {
    if (!result || result.calories == null) throw new ValidationError(t.logFood.enterAmount)
    const values = {
      description: draft.name.trim(),
      calories: result.calories,
      proteinG: result.proteinG,
      fatG: result.fatG,
      carbsG: result.carbsG,
      mealName: mealName === OTHER_MEAL ? null : mealName,
      amount: Number(amount),
      unit,
    }
    if (editing) {
      await api(`/api/meals/${editing.id}`, { method: 'PATCH', body: JSON.stringify(values) })
    } else {
      // Saved first: it's an upsert by name, so a retry after the meal fails
      // duplicates nothing.
      if (saveToMine) {
        await api('/api/saved-foods', { method: 'POST', body: JSON.stringify(withoutNulls(savedFrom(draft))) })
        savedFoods.reload()
      }
      await api('/api/meals', { method: 'POST', body: JSON.stringify(withoutNulls({ ...values, loggedAt: loggedAtOn(day) })) })
      if (draft.savedId) {
        const recent = [draft.savedId, ...readRecent().filter((id) => id !== draft.savedId)].slice(0, 50)
        try {
          localStorage.setItem(RECENT_KEY, JSON.stringify(recent))
        } catch {
          // storage full or blocked: the order just isn't remembered
        }
      }
    }
    onChanged()
    dialog.current?.close()
  }, editing ? t.logFood.saveFailed : t.logFood.logFailed)

  const { submit: deleteLogged, saving: deleting } = useSubmit(async () => {
    if (!editing) return
    await api(`/api/meals/${editing.id}`, { method: 'DELETE' })
    onChanged()
    dialog.current?.close()
  }, t.logFood.deleteFailed)

  const saved = useSubmit(async (food: FoodDraft | null) => {
    if (!savedToEdit) return
    if (food) {
      await api(`/api/saved-foods/${savedToEdit.id}`, { method: 'PUT', body: JSON.stringify(withoutNulls(savedFrom(food))) })
    } else {
      await api(`/api/saved-foods/${savedToEdit.id}`, { method: 'DELETE' })
    }
    savedFoods.reload()
    back()
  }, t.logFood.savedFailed)

  return (
    <dialog
      ref={dialog}
      aria-labelledby="log-food-title"
      onClose={onClose}
      onClick={(e) => e.target === dialog.current && dialog.current.close()} // click on the backdrop
      className="m-auto max-h-[90dvh] w-[calc(100%-2rem)] max-w-lg overflow-y-auto rounded-2xl border border-secondary/40 bg-card p-5 text-left text-third shadow-2xl shadow-black/60 backdrop:bg-black/60 sm:p-6"
    >
      <div className="mb-4 flex items-center gap-2">
        {stack.length > 1 && <IconButton icon={ChevronLeft} label={t.common.back} onClick={back} />}
        <h2 id="log-food-title" className="flex-1 truncate text-base font-semibold">
          {editing && step === 'amount' ? t.logFood.editFood : t.logFood.steps[step]}
        </h2>
        <IconButton icon={X} label={t.common.close} onClick={() => dialog.current?.close()} />
      </div>

      {step === 'source' && (
        <div className="flex flex-col gap-3">
          <p className="text-xs text-third/60">{t.logFood.where}</p>
          <SourceOption icon={Star} title={t.logFood.mine} detail={t.logFood.mineDetail} onClick={() => go('mine')} />
          <SourceOption icon={Search} title={t.logFood.search} detail={t.logFood.searchDetail} onClick={() => go('database')} />
          <SourceOption
            icon={Pencil}
            title={t.logFood.manual}
            detail={t.logFood.manualDetail}
            onClick={() => {
              setDraft(EMPTY_FOOD)
              go('values')
            }}
          />
        </div>
      )}

      {step === 'mine' && (
        <MyFoods
          foods={savedFoods.data}
          failed={savedFoods.error}
          onRetry={savedFoods.reload}
          onPick={(food) => toAmount(fromSaved(food))}
          onEdit={(food) => {
            setSavedToEdit(food)
            go('editSaved')
          }}
        />
      )}

      {step === 'database' && <ProductLookup onFound={(product) => toAmount(fromProduct(product))} />}

      {step === 'values' && <ValuesForm draft={draft} submitLabel={previous === 'amount' ? t.common.done : t.common.next} onSubmit={valuesDone} />}

      {step === 'editSaved' && savedToEdit && (
        <ValuesForm
          draft={fromSaved(savedToEdit)}
          submitLabel={saved.saving ? t.common.saving : t.common.save}
          onSubmit={(food) => saved.submit(food)}
          onDelete={() => saved.submit(null)}
          error={saved.error}
        />
      )}

      {step === 'amount' && (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <section className={SECTION}>
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-semibold">{draft.name || t.logFood.unnamed}</h3>
                {draft.brand && <p className="text-xs text-third/60">{draft.brand}</p>}
                <p className="text-xs text-third/60">{perBasis(draft, t)}</p>
              </div>
              <button type="button" onClick={() => go('values')} className="btn btn-secondary shrink-0">
                <Pencil size={12} />
                {t.logFood.editValues}
              </button>
            </div>
            {draft.barcode && (
              <p className="mt-2 text-xs text-third/60">
                {draft.servingSize ? t.logFood.labelServing(draft.servingSize) : ''}{t.logFood.valuesFrom}{' '}
                <a
                  href={`https://world.openfoodfacts.org/product/${draft.barcode}`}
                  target="_blank"
                  rel="noreferrer"
                  className="underline hover:no-underline"
                >
                  Open Food Facts
                </a>
                {t.logFood.anyoneCanEdit}
              </p>
            )}
          </section>

          <section className={SECTION}>
            <h3 className="mb-2 text-sm font-semibold">{t.logFood.howMuch}</h3>
            <div className="flex items-center gap-2">
              <input
                type="number"
                min="0"
                step="any"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                aria-label={unit === 'g' ? t.logFood.grams : t.logFood.servings}
                className={`w-28 ${INPUT}`}
              />
              {units.length > 1 ? (
                <div className="flex gap-1" role="group" aria-label={t.logFood.unit}>
                  {units.map((u) => (
                    <Toggle key={u} selected={unit === u} onClick={() => setUnit(u)}>
                      {u === 'g' ? 'g' : t.logFood.servingsUnit}
                    </Toggle>
                  ))}
                </div>
              ) : (
                <span className="text-sm text-third/60">{unit === 'g' ? 'g' : t.logFood.servingsUnit}</span>
              )}
            </div>
            {units.length === 1 && (
              <p className="mt-2 text-xs text-third/60">
                {draft.basis === '100g'
                  ? t.logFood.toServings
                  : t.logFood.toGrams}
              </p>
            )}
            <div className="mt-3 rounded-lg bg-main px-3 py-2" aria-live="polite">
              {result && result.calories != null ? (
                <>
                  <p className="text-xl font-bold">{result.calories} {t.units.cal}</p>
                  <p className="text-xs text-third/60">
                    {[formatMacro(result.proteinG, t.logFood.gProtein), formatMacro(result.fatG, t.logFood.gFat), formatMacro(result.carbsG, t.logFood.gCarbs)]
                      .filter(Boolean)
                      .join(' · ') || t.logFood.noMacros}
                  </p>
                </>
              ) : (
                <p className="text-xs text-third/60">
                  {draft.calories == null ? t.logFood.noCalories : t.logFood.enterAmountDot}
                </p>
              )}
            </div>
          </section>

          <section className={SECTION}>
            <h3 className="mb-2 text-sm font-semibold">{t.logFood.meal}</h3>
            <div className="flex flex-wrap gap-1.5" role="group" aria-label={t.logFood.meal}>
              {[...mealNames, OTHER_MEAL].map((name) => (
                <Toggle key={name} selected={mealName === name} onClick={() => setMealName(name)}>
                  {name === OTHER_MEAL ? t.meals.other : name}
                </Toggle>
              ))}
            </div>
          </section>

          {!editing && !draft.savedId && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" checked={saveToMine} onChange={(e) => setSaveToMine(e.target.checked)} className="size-4 accent-third" />
              <span>
                {t.logFood.saveToMine} <span className="text-xs text-third/60">{t.logFood.saveToMineDetail}</span>
              </span>
            </label>
          )}

          {error && <p className="text-xs text-red-400">{error}</p>}
          <div className="flex gap-2">
            <button type="submit" disabled={!valid || saving} className="btn btn-primary flex-1 py-2 text-sm disabled:opacity-60">
              {saving ? t.common.saving : editing ? t.common.saveChanges : t.common.add}
            </button>
            {editing && (
              <button type="button" onClick={() => deleteLogged()} disabled={deleting} className="btn btn-secondary py-2 text-sm hover:text-red-400">
                <Trash2 size={14} />
                {t.common.delete}
              </button>
            )}
          </div>
        </form>
      )}
    </dialog>
  )
}

export default LogFoodDialog

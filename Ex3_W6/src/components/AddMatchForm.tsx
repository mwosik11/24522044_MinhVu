import { type FormEvent, useId, useState } from 'react'
import { z } from 'zod'
import { type Match, type MatchInput, MatchInputSchema, RESULT_LABEL, resultOf } from '../domain/match.ts'

type FieldName = keyof MatchInput
type FieldErrors = Partial<Record<FieldName, string>>

const FIELD_ORDER: readonly FieldName[] = ['kickoff', 'opponent', 'venue', 'goalsFor', 'goalsAgainst']

interface AddMatchFormProps {
  onAdd: (match: Match) => void
}

/** Empty inputs become undefined so Zod reports "required" instead of coercing "" to 0. */
function toNumber(value: FormDataEntryValue | null): number | undefined {
  if (typeof value !== 'string' || value.trim() === '') return undefined
  return Number(value)
}

function firstErrors(error: z.ZodError<MatchInput>): FieldErrors {
  const { fieldErrors } = z.flattenError(error)
  const errors: FieldErrors = {}
  for (const name of FIELD_ORDER) {
    const message = fieldErrors[name]?.[0]
    if (message !== undefined) errors[name] = message
  }
  return errors
}

export function AddMatchForm({ onAdd }: AddMatchFormProps) {
  const baseId = useId()
  const headingId = `${baseId}-heading`
  const [errors, setErrors] = useState<FieldErrors>({})
  const [status, setStatus] = useState('')

  const idFor = (name: FieldName) => `${baseId}-${name}`
  const errorIdFor = (name: FieldName) => `${baseId}-${name}-error`

  // Shared accessibility wiring: invalid state and the error message it points to
  const a11yProps = (name: FieldName) => ({
    id: idFor(name),
    name,
    'aria-invalid': errors[name] ? true : undefined,
    'aria-describedby': errors[name] ? errorIdFor(name) : undefined,
  })

  const errorText = (name: FieldName) =>
    errors[name] ? (
      <p id={errorIdFor(name)} className="field-error">
        {errors[name]}
      </p>
    ) : null

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const form = event.currentTarget
    const data = new FormData(form)

    const parsed = MatchInputSchema.safeParse({
      kickoff: data.get('kickoff'),
      opponent: data.get('opponent'),
      venue: data.get('venue'),
      goalsFor: toNumber(data.get('goalsFor')),
      goalsAgainst: toNumber(data.get('goalsAgainst')),
    })

    if (!parsed.success) {
      const nextErrors = firstErrors(parsed.error)
      setErrors(nextErrors)
      setStatus('')
      // Move focus to the first invalid field so keyboard users land on the problem
      const firstInvalid = FIELD_ORDER.find((name) => nextErrors[name] !== undefined)
      if (firstInvalid) document.getElementById(idFor(firstInvalid))?.focus()
      return
    }

    setErrors({})
    onAdd({ ...parsed.data, id: crypto.randomUUID() })
    form.reset()
    const outcome = RESULT_LABEL[resultOf(parsed.data)].toLowerCase()
    setStatus(`Recorded a ${outcome} against ${parsed.data.opponent}.`)
  }

  return (
    <section className="card" aria-labelledby={headingId}>
      <h2 id={headingId}>Record a result</h2>
      {/* noValidate: Zod is the single validator, so messages are consistent everywhere */}
      <form className="match-form" noValidate onSubmit={handleSubmit}>
        <div className="field">
          <label htmlFor={idFor('kickoff')}>Kickoff date</label>
          <input type="date" required {...a11yProps('kickoff')} />
          {errorText('kickoff')}
        </div>

        <div className="field">
          <label htmlFor={idFor('opponent')}>Opponent</label>
          <input type="text" required maxLength={60} autoComplete="off" {...a11yProps('opponent')} />
          {errorText('opponent')}
        </div>

        <div className="field">
          <label htmlFor={idFor('venue')}>Venue</label>
          <select defaultValue="home" {...a11yProps('venue')}>
            <option value="home">Home</option>
            <option value="away">Away</option>
          </select>
          {errorText('venue')}
        </div>

        <div className="field">
          <label htmlFor={idFor('goalsFor')}>Man Dan FC goals</label>
          <input type="number" inputMode="numeric" min={0} max={30} step={1} required {...a11yProps('goalsFor')} />
          {errorText('goalsFor')}
        </div>

        <div className="field">
          <label htmlFor={idFor('goalsAgainst')}>Opponent goals</label>
          <input
            type="number"
            inputMode="numeric"
            min={0}
            max={30}
            step={1}
            required
            {...a11yProps('goalsAgainst')}
          />
          {errorText('goalsAgainst')}
        </div>

        <div className="form-actions">
          <button type="submit">Record result</button>
          <output className="form-status">{status}</output>
        </div>
      </form>
    </section>
  )
}
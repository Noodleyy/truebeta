/* eslint-disable */
// PROTOTYPE for ticket 194, throwaway. Not part of the design.
import { chooseMode, choosePalette, useMode, usePalette } from '../data/appearance.ts'
import { useRef, useState, type ReactNode } from 'react'
import { floors, readingsText, setOptions, useOptions, variants, type Variant } from './options.ts'
import {
  answer,
  clearLog,
  log,
  openZip,
  questions,
  report,
  saveZip,
  useAnswers,
  useLog,
} from './phoneTest.ts'

const button = 'min-h-10 min-w-10 cursor-pointer rounded px-2 font-bold'

function Choices<T extends string | number>({
  name,
  choices,
  value,
  onChange,
}: {
  name: string
  choices: [T, string][]
  value: T | undefined
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={name}>
      <p className="font-bold">{name}</p>
      <div className="flex flex-wrap gap-1">
        {choices.map(([key, word]) => (
          <button
            key={key}
            type="button"
            aria-pressed={value === key}
            className={`${button} border border-current ${value === key ? 'bg-surface text-text' : ''}`}
            onClick={() => onChange(key)}
          >
            {word}
          </button>
        ))}
      </div>
    </div>
  )
}

export function PrototypeBar() {
  'use no memo'
  const options = useOptions()
  const lines = useLog()
  const palette = usePalette()
  const mode = useMode()
  const answers = useAnswers()
  const [open, setOpen] = useState(false)
  const [copied, setCopied] = useState('')
  const zip = useRef<HTMLInputElement>(null)
  const letters = Object.keys(variants) as Variant[]
  const turn = (by: number) =>
    setOptions({ variant: letters[(letters.indexOf(options.variant) + by + 4) % 4]! })
  const act = (name: string, onClick: () => void): ReactNode => (
    <button type="button" className={`${button} border border-current`} onClick={onClick}>
      {name}
    </button>
  )
  return (
    <div data-prototype-bar className="sticky top-0 z-50 bg-text text-surface shadow-lg">
      <div className="mx-auto flex max-w-2xl items-center gap-1 px-2 text-sm">
        <button
          type="button"
          aria-label="Previous variant"
          className={button}
          onClick={() => turn(-1)}
        >
          ←
        </button>
        <button
          type="button"
          className={`${button} my-1 min-w-0 flex-1 truncate border-2 border-current`}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
        >
          ☰ {options.variant}: {variants[options.variant]} {open ? '▴' : '▾'}
        </button>
        <button type="button" aria-label="Next variant" className={button} onClick={() => turn(1)}>
          →
        </button>
      </div>
      {open && (
        <div className="mx-auto flex max-h-[80dvh] max-w-2xl flex-col gap-3 overflow-y-auto p-3 text-sm">
          <p>Prototype. Nothing is stored, and no photo leaves this device.</p>
          <a href="/pancake/measure" className="font-bold underline">
            To the measuring screen
          </a>
          <Choices
            name="Placing a point"
            choices={letters.map((each) => [each, `${each} ${variants[each]}`])}
            value={options.variant}
            onChange={(variant) => setOptions({ variant })}
          />
          <Choices
            name="The floor"
            choices={Object.entries(floors) as [keyof typeof floors, string][]}
            value={options.floor}
            onChange={(floor) => setOptions({ floor })}
          />
          <Choices
            name="The colour of the lines"
            choices={[
              ['photo', 'App colours, by the photo'],
              ['white', 'White'],
            ]}
            value={options.ink}
            onChange={(ink) => setOptions({ ink: ink as 'photo' | 'white' })}
          />
          <Choices
            name="Palette"
            choices={[
              ['sunset', 'Sunset'],
              ['pastel', 'Pastel'],
            ]}
            value={palette}
            onChange={(each) => choosePalette(each as 'sunset' | 'pastel')}
          />
          <Choices
            name="Mode"
            choices={[
              ['system', 'System'],
              ['light', 'Light'],
              ['dark', 'Dark'],
            ]}
            value={mode}
            onChange={(each) => chooseMode(each as 'system' | 'light' | 'dark')}
          />
          <Choices
            name="The number"
            choices={[
              [1, 'Whole degrees'],
              [5, 'Steps of 5'],
            ]}
            value={options.round}
            onChange={(round) => setOptions({ round: round as 1 | 5 })}
          />
          <Choices
            name="Size of the kept photo"
            choices={[
              [1600, '1600 px'],
              [2048, '2048 px'],
            ]}
            value={options.size}
            onChange={(size) => setOptions({ size: size as 1600 | 2048 })}
          />
          <p className="border-t pt-3 text-base font-bold">Phone test</p>
          <p>
            Take one photo and choose one, both standing and lying. Then answer these and copy the
            results into the chat.
          </p>
          {questions.map((each) => (
            <Choices
              key={each}
              name={each}
              choices={[
                ['yes', 'Yes'],
                ['no', 'No'],
              ]}
              value={answers[each]}
              onChange={(value) => answer(each, value)}
            />
          ))}
          <div className="flex flex-wrap gap-1">
            {act('Save a 40 MB zip', saveZip)}
            {act('Open that zip', () => zip.current?.click())}
            <input
              ref={zip}
              type="file"
              hidden
              aria-label="Zip"
              accept=".zip,application/zip"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                if (file) openZip(file).catch((error: unknown) => log(`Zip failed: ${error}`))
              }}
            />
          </div>
          <div className="flex flex-wrap items-center gap-1">
            {act('Copy the results', () => {
              navigator.clipboard.writeText(report(readingsText(options.readings))).then(
                () => setCopied('Copied.'),
                () => setCopied('Copying failed: select the text below.'),
              )
            })}
            {act('Clear them', () => {
              clearLog()
              setOptions({ readings: [] })
            })}
            <span role="status">{copied}</span>
          </div>
          <pre className="text-xs break-words whitespace-pre-wrap">
            {lines}
            {options.readings.length > 0 && readingsText(options.readings)}
          </pre>
        </div>
      )}
    </div>
  )
}

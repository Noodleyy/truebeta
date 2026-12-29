// The app's sites on Azure (docs/deployment.md), each built with a Vite mode of its own.
import { previews } from './deployPlan.ts'

const site = (name: string, icons: string) => ({ name, icons: `hosting/icons/${icons}` })

const azureSites = {
  'azure-dev': site('TrueBeta Dev', 'dev'),
  ...Object.fromEntries(
    previews.map((preview, i) => [`azure-${preview}`, site(`TrueBeta Preview ${i + 1}`, preview)]),
  ),
}

/** Undefined for the live site. */
export function azureSite(mode: string) {
  return Object.entries(azureSites).find(([key]) => key === mode)?.[1]
}

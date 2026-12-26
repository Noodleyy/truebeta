// The two sites on Azure (docs/deployment.md), each built with a Vite mode of its own.
const azureSites = {
  'azure-dev': { name: 'TrueBeta Dev', icons: 'hosting/icons/dev' },
  'azure-tryout': { name: 'TrueBeta Try-out', icons: 'hosting/icons/try-out' },
}

/** Undefined for the live site. */
export function azureSite(mode: string) {
  return Object.entries(azureSites).find(([key]) => key === mode)?.[1]
}

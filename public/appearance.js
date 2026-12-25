// Sets the chosen Palette and mode before the first paint, so that no other colours flash by. A
// file of its own because the CSP allows no inline script, and no module, which would run too late.
// The keys are those of src/data/appearance.ts, the colours those of src/app/surfaces.ts.
try {
  const surfaces = {
    sunset: { light: '#fbf5f7', dark: '#150c22' },
    pastel: { light: '#f8f8fb', dark: '#12131b' },
  }
  const { dataset } = document.documentElement
  for (const key of ['palette', 'mode']) {
    const value = localStorage.getItem(key)
    if (value) dataset[key] = value
  }
  // The bar around the app in a browser tab.
  for (const meta of document.querySelectorAll('meta[name="theme-color"]')) {
    const phone = meta.getAttribute('media')?.includes('dark') ? 'dark' : 'light'
    const scheme = dataset.mode === 'light' || dataset.mode === 'dark' ? dataset.mode : phone
    meta.setAttribute('content', (surfaces[dataset.palette] ?? surfaces.sunset)[scheme])
  }
} catch {
  // Without web storage the app has its default colours.
}

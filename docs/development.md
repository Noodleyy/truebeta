# Development

## The service worker while developing

`vite dev` has no service worker, so Settings says "Not ready for offline use" there. `vite preview` has one: after a new build, a browser keeps showing the old version until every tab of it is closed.

## App icons

`public/icon.svg` is the source. The PNG files next to it are renders of it, at 192, 512 and 180 (`apple-touch-icon.png`) pixels: render them again when it changes. Keep the drawing within the middle 80%, because Android crops the icon to its own shape.

`hosting/icons/` holds the same four files for the dev and try-out sites, with only the background colour changed: change and render them along with it.

## Testing on an Android phone

Testing happens mainly on desktop; use this only now and then. `crypto.randomUUID()` and service workers need a secure context, so a plain `http://192.168.x.x` LAN address does not work. `localhost` counts as secure, so forward the phone's `localhost` to the dev machine with `adb` (Android platform-tools). No HTTPS tooling is added to the project.

1. Turn on developer options and USB debugging (or Wireless debugging on Android 11+, then `adb pair` and `adb connect`) on the phone.
2. Check the phone is listed: `adb devices`.
3. Forward the port: `adb reverse tcp:5173 tcp:5173` for `vite dev`, or `adb reverse tcp:4173 tcp:4173` for `vite preview` (the production build, with the CSP and service worker).
4. Open `http://localhost:5173` (or `:4173`) in Firefox on the phone.
5. Remove the forwarding afterwards: `adb reverse --remove-all`.

The phone's `localhost` is its own origin, separate from the deployed app, so test data stays apart from real data.

## Try-out deploys

The try-out site is for a real phone without a cable, and for showing a change to someone (`docs/deployment.md`, *Dev and try-out sites*). Anyone with the link can open it: test data only.

```
npm run deploy:dev                                  # the checkout, to the try-out environment
npm run deploy:dev -- ticket28                      # to another preview
npm run deploy:dev -- p28 --html path/to/file.html  # one HTML prototype
```

- It builds the checkout as it is, uncommitted changes included, and ends with the address.
- A preview name is 1 to 16 small letters (a to z) and digits. Agents working at the same time use a name each, so they do not overwrite each other.
- A prototype needs a name that no build of the app has used: the app's service worker would keep answering on that address. When it has to reuse one (below), open it in a private tab.
- **All preview environments in use**: deploy over the oldest one, under its name. That is the one with the earliest `last-modified` header (`curl -sI <address>`). The token cannot list the environments, so try `tryout` and the names of earlier tickets and prototypes, such as `p54`; an unused name answers 404. Say afterwards which one was replaced.
- **Once per PC**: copy the token from the Azure portal (the Static Web App, *Manage deployment token*) into the user environment variable `AZURE_STATIC_WEB_APPS_API_TOKEN`, then open a new terminal. In PowerShell: `setx AZURE_STATIC_WEB_APPS_API_TOKEN "<token>"`. Never put it in a file of the repo.
- The first deploy downloads Microsoft's upload program, `StaticSitesClient`, into `~/.swa/`. The CLI checks it against the checksum published beside the download.
- A failed upload often says no more than that it failed. The usual causes are a wrong or reset token, and all preview environments being in use (above).
- On Android, a site installs from the browser's menu, as the live app does.

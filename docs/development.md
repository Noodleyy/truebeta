# Development

## The service worker while developing

`vite dev` has no service worker, so Settings says "Not ready for offline use yet" there. `vite preview` has one: after a new build, a browser keeps showing the old version until every tab of it is closed.

## App icons

`public/icon.svg` is the source. The PNG files next to it are renders of it, at 192, 512 and 180 (`apple-touch-icon.png`) pixels: render them again when it changes. Keep the drawing within the middle 80%, because Android crops the icon to its own shape.

## Testing on an Android phone

Testing happens mainly on desktop; use this only now and then. `crypto.randomUUID()` and service workers need a secure context, so a plain `http://192.168.x.x` LAN address does not work. `localhost` counts as secure, so forward the phone's `localhost` to the dev machine with `adb` (Android platform-tools). No HTTPS tooling is added to the project.

1. Turn on developer options and USB debugging (or Wireless debugging on Android 11+, then `adb pair` and `adb connect`) on the phone.
2. Check the phone is listed: `adb devices`.
3. Forward the port: `adb reverse tcp:5173 tcp:5173` for `vite dev`, or `adb reverse tcp:4173 tcp:4173` for `vite preview` (the production build, with the CSP and service worker).
4. Open `http://localhost:5173` (or `:4173`) in Firefox on the phone.
5. Remove the forwarding afterwards: `adb reverse --remove-all`.

The phone's `localhost` is its own origin, separate from the deployed app, so test data stays apart from real data.

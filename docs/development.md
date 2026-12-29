# Development

## The service worker while developing

`vite dev` has no service worker, so Settings says "Not ready for offline use" there. `vite preview` has one: after a new build, a browser keeps showing the old version until every tab of it is closed.

## App icons

`public/icon.svg` is the source. The PNG files next to it are renders of it, at 192, 512 and 180 (`apple-touch-icon.png`) pixels: render them again when it changes. Keep the drawing within the middle 80%, because Android crops the icon to its own shape.

`hosting/icons/` holds the same four files for each site on Azure: change and render them along with it. Dev has only the background colour changed. The previews have the holds faded under a white 1, 2 or 3, and `proto` has them as dashed outlines on a blueprint grid.

## Testing on an Android phone

Testing happens mainly on desktop; use this only now and then. `crypto.randomUUID()` and service workers need a secure context, so a plain `http://192.168.x.x` LAN address does not work. `localhost` counts as secure, so forward the phone's `localhost` to the dev machine with `adb` (Android platform-tools). No HTTPS tooling is added to the project.

1. Turn on developer options and USB debugging (or Wireless debugging on Android 11+, then `adb pair` and `adb connect`) on the phone.
2. Check the phone is listed: `adb devices`.
3. Forward the port: `adb reverse tcp:5173 tcp:5173` for `vite dev`, or `adb reverse tcp:4173 tcp:4173` for `vite preview` (the production build, with the CSP and service worker).
4. Open `http://localhost:5173` (or `:4173`) in Firefox on the phone.
5. Remove the forwarding afterwards: `adb reverse --remove-all`.

The phone's `localhost` is its own origin, separate from the deployed app, so test data stays apart from real data.

## Deploys from a PC

The previews are for a real phone without a cable, and for showing a change to someone. Prototypes go to `proto` (`docs/deployment.md`, *Dev, preview and prototype sites*, which also has the claim rules). Anyone with the link can open them: test data only.

```
npm run deploy:dev                                # the checkout, to a preview that is picked
npm run deploy:dev -- preview2                    # the checkout, to this preview
npm run deploy:dev -- --html path/to/file.html    # one HTML prototype, to proto
npm run deploy:dev -- release preview2            # end a claim early
npm run deploy:dev -- preview2 --force            # the owner only: override a claim
```

- It builds the checkout as it is, uncommitted changes included, and ends with the address. If it replaced another branch, it says which.
- A new prototype replaces the previous one. **Release `proto` as soon as a prototype has been chosen.**
- **A claimed address** refuses the deploy. Agents report that and stop there; they do not use `--force` or release someone else's claim.
- A failed upload often says no more than that it failed. The usual cause is a wrong or reset token.
- The first deploy downloads Microsoft's upload program, `StaticSitesClient`, into `~/.swa/`. The CLI checks it against the checksum published beside the download.
- On Android, a site installs from the browser's menu, as the live app does.

### Once per PC (the owner)

Run the setup script, which is safe to run again:

```
powershell -ExecutionPolicy RemoteSigned -File hosting/setup-azure.ps1
```

It offers to install the Azure CLI, has you sign in, finds the resource group of the dev app and creates the apps of the three previews and of `proto` there (plan Free, in the dev app's region). It stores their tokens in the user environment variables `AZURE_SWA_TOKEN_PREVIEW1` to `3` and `AZURE_SWA_TOKEN_PROTO` without printing them, offers to remove the dev token from the PC (GitHub Actions keeps its secret), and prints each app's default address for the DNS records. Then:

1. Add the DNS records, and each name as a custom domain of its app (Azure portal, the Static Web App, *Custom domains*), `dev.` included.
2. Delete the old preview environments of the dev app, such as `tryout` (*Environments*).
3. Open a new terminal. Never put a token in a file of the repo.

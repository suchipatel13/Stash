# Stash release checks

Keep the public build in beta until all gates pass. Test with disposable libraries. Never upload participant exports to the repository.

| Gate | Evidence required |
|---|---|
| Maintainability | Keep React for the dashboard. Compile the typed caption client with strict checks. Migrate remaining JS incrementally after tests cover it. |
| Architecture | Keep import, search, category rules and caption transport separate. Reuse SortTik in the library and settings. Check lock and unlock after changes. |
| Imports | Compare saved-only counts with exports. Verify Instagram and TikTok previews, import, encrypted reload and reimport without duplicates. |
| Accuracy | Before tuning, have a person label 100 randomly sampled accessible posts across both platforms. Hide predictions. Target 85 correct out of 100. Count abstentions as misses and separately report missing captions across the full sample. |
| Retrieval | Check contextual search, category filters, duplicate IDs and empty results. |
| Browser tests | Run release.cjs before publishing. Smoke test the published version on desktop and mobile. |
| Edge cases | Check malformed files, empty states, at least 1,270 saves, unavailable captions and interrupted imports. |
| Usability | Run the tasks below with 5–10 people and record results. |
| Release | Require zero known data loss, privacy, lockout or import blockers and a successful live caption test. |

## Reproduce

Use Node 22 or newer. From the project directory run the following commands. Leave the server running in a separate terminal.

```sh
npm install --no-save --package-lock=false playwright typescript@5.8.3
npx playwright install chromium
npx tsc --strict --target es2020 captions.ts
python3 -m http.server 8181 --bind 127.0.0.1
```

Run `node release.cjs` in another terminal. The suite intercepts external requests, uses synthetic data and mocks caption responses. It includes 16 constructed labels for regression testing. For a separate live check use Demo → Settings → Test public TikTok caption.

## Moderated study

Ask each volunteer to use a fresh browser profile and sample files. Explain that they can stop anytime. Give the tasks one at a time without pointing to controls.

1. Explore the demo, find a healthy dessert and return to the start.
2. Import the supplied sample, check the count and explain what leaves the browser.
3. Find a recipe inside Food, change its category and add a note.
4. Delete a save, undo, lock and reopen the library.

Record anonymous participant number, device, task, unaided success, time, first hesitation and severity. Ask what they expected when sorting paused. Require at least 80% unaided success per task and retest all blocking failures.

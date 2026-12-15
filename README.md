# Stash

[Try the public demo](https://suchipatel13.github.io/Stash/)

Remember the pasta recipe but forget where you saved it? Stash puts Instagram saves and TikTok favorites in one searchable library.

## Try it in 30 seconds

1. Choose **Try the demo** to open sample posts from both platforms.
2. Open **My Saves**, choose **Food**, then search for **chicken** to narrow the list to two recipes.
3. Choose **Edit details** to change a title, keywords or category. Demo changes disappear when you refresh.

## Import your saves

Choose an import option for platform-specific export instructions. Request JSON, then return to Stash and select the ZIP or extracted JSON. Review the count and sample titles before importing. You can also paste links with descriptive titles from **Add posts**.

Stash reads supported saved-post and favorite-video records locally. It skips duplicate links and uses title and URL keywords to suggest categories. Exports sometimes contain only IDs or creator names. Edit these entries to make them easier to find.

## Automatic TikTok sorting

When automatic sorting is checked at unlock or creation, Stash sends individual video IDs to the Stash caption service, which requests public descriptions from TikTok. Your ZIP, notes and password stay in your browser. Uncheck the option for local sorting. Keep the tab open for background processing. Missing descriptions, ambiguous topics and unavailable videos can leave saves in Other. The app does not watch or transcribe videos.

## Privacy and limitations

- Imports use a downloaded file or pasted links. There is no OAuth connection or background sync.
- Stash stores links and available labels, not video files. Removed or private posts may be inaccessible.
- The personal library uses browser storage encrypted with AES-GCM and a password-derived key. Keep your password and original export. Clearing browser data removes your library and there is no password recovery.
- Import support has been tested with synthetic files. Platform export formats vary. Never commit actual account exports to GitHub.

## Run locally

Use Python 3 from the repository root.

```sh
python3 -m http.server 8000 --bind 127.0.0.1
```

Open [localhost:8000](http://localhost:8000). No dependencies or API keys are required. Use HTTPS for hosted deployments so browser encryption is available.

## Code

- **index.html** contains the responsive interface, local encryption, search, and category matching.
- **import.js** reads supported ZIP and JSON files and previews saved links before import.

## Search

Search by description, such as “healthy desserts” or “that hike with a waterfall”. The local search rules in search.js match caption text, titles, keywords, and creator names. Related matches are labeled when an ingredient, style, or activity suggests a connection. Time filters use written durations and flag missing totals. The app does not analyze video frames or audio.

## Plans

Open **Plans** in the library to build a grocery checklist, look up a saved restaurant, arrange stops by day, organize beauty routines, browse wedding and outfit boards, track career links, review study collections or filter workouts by muscle group and equipment.

Suggestions use rules applied to saved text. Study summaries use excerpts. Check ingredients, times, addresses and product names before relying on them. You can edit suggestions and add missing posts. Opening a map sends the selected place to Google Maps.

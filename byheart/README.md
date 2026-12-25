# Byheart

An iPhone app for saving, tagging and quickly finding quotes from books, talks and articles. One person, no accounts, no network beyond iCloud.

Needs Xcode 26 or later and an iPhone on iOS 18 or later.

## Run it

1. Create `Local.xcconfig` next to this file with your team: `DEVELOPMENT_TEAM = ABCDE12345`. Git ignores it.
2. Open `Byheart.xcodeproj` and run on your iPhone. Automatic signing registers the App Group and iCloud container.
3. In Safari, tap Share, scroll to the end of the app row, tap More and turn Byheart on.

iCloud needs a paid Apple Developer account. To use other identifiers, change `BYHEART_ID` in `Config.xcconfig`. Everything else follows from it.

**Before TestFlight or the App Store:** run the app once from Xcode while signed in to iCloud, add a quote with a tag, then open the [CloudKit Console](https://icloud.developer.apple.com) and deploy the schema to production. Until then, builds from TestFlight cannot sync.

## How it fits together

- `ByheartKit/Sources/ByheartCore` is plain Swift: search and highlighting, label colours, duplicate matching, backup files, and reading what Books and Safari share.
- `ByheartKit/Sources/ByheartKit` has the SwiftData models, `Library` (every change goes through it), the Primer theme, and the quote form both targets show.
- `Byheart` is the app. `ByheartShare` is the share extension.

Three things worth knowing before changing anything:

- **Only the app syncs.** The extension writes to the shared store and the app uploads it, either when opened or in a background refresh that iOS schedules. Two processes syncing one store conflict with each other ([TN3164](https://developer.apple.com/documentation/technotes/tn3164-debugging-the-synchronization-of-nspersistentcloudkitcontainer)).
- **Tags can arrive twice.** CloudKit allows no unique constraints, so two offline phones can both create the same tag. `Library.mergeRepeatedTags` folds them together.
- **Tag membership is read from `Quote.tags`,** never from `Tag.quotes`, which can lag after the extension saves.

## Export format

JSON holds every quote and tag and is safe to import twice: quotes are matched by `id`, then by wording, and anything already saved is skipped. Only `text` is required, so a file written by hand works too:

```json
{ "quotes": [{ "text": "Simplify, simplify.", "author": "Thoreau", "tags": ["simplicity"] }] }
```

Markdown is for reading elsewhere and cannot be imported.

## Tests

Product, Test in Xcode runs everything. Each push that touches `byheart/` also runs it on a simulator in GitHub Actions, including a real save from Safari's share sheet. iCloud sync needs two signed in devices, so check that by hand.

# Mandate Civic for iPhone

Open `MandateCivic.xcodeproj` in Xcode. The app targets iOS 17 or later, uses SwiftUI and has no third-party package dependencies. Choose the MandateCivic scheme and an iPhone simulator. Signing is only needed for a device or distribution. Use the project owner’s Apple Developer team for distribution. Forks should choose their own bundle ID.

## Reading and research

- Studies opens the five-chapter Chinatown lesson with an exercise, citations and Simplified or Traditional Chinese notes. Only the original editorial edition is fetched in the reader. The web library, accounts and publishing open in the system browser.
- The stored lesson and original questions work offline. Launch or pull to refresh to fetch the current edition. The reader requires the original byline, five stable chapter IDs and HTTPS sources. On failure it uses the bundled edition and labels it accordingly.
- Votes searches the 2024 House sample by bill, title, date or roll, and shows the nine Massachusetts votes on each selected roll. See [the methodology](../METHODOLOGY.md).
- Saved items, completion and script preferences are on the device. About includes support, privacy and source links.

## Check the archive

From the repository root with Node 24 and dependencies installed, run `node --import tsx ios/check.mjs` to verify the shipped JSON against the public lesson and vote snapshot. Review material changes before replacing the archive. Keep the original case evidence, selectors and chapter IDs consistent across web and mobile.

Before distributing, test opening a source, changing language, answering a question, browsing a vote, saving and removing bookmarks, and launching without connectivity on a clean device. Confirm Dynamic Type, dark mode and VoiceOver. The app contains no mandatory account creation, ads or tracking SDKs.

The project follows the repository's Apache 2.0 license and notices.

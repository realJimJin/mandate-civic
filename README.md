# Mandate Civic

Political intelligence for citizens. Politics is not a spectator sport.

## Try the Massachusetts pilot

Can a parent tell if a classroom renovation is complete from a federal grant record? [Investigate Chinatown’s $425,000 request](https://mandatecivic.org/#studies/chinatown). Follow five chapters from a congressional funding request to a visit at the center. Check the source behind each claim. The pilot uses historical samples and includes separately labeled practice material.

[Project pitch](PITCH.md) · [Contribute](CONTRIBUTING.md) · [Review the evidence](METHODOLOGY.md) · [Run a family pilot](PILOT.md)

## Mandate Studies

[Open the public library](https://mandatecivic.org/#studies). Inspired by [Lichess Studies](https://lichess.org/study), each investigation is divided into chapters people can read, annotate and fork. Anyone can browse, bookmark and fork a study. [Create a free Mandate account](https://mandatecivic.org/#studies/signup) to publish directly. All you need is a username, password and recovery email. Reading and forking are open to everyone.

### Profiles and following

Open an author’s username on a public study to see their profile, or type an exact handle like `@realJimJin` into the library search box and choose **View profile**. [The original author profile](https://mandatecivic.org/#studies/@realJimJin) includes the five-chapter Chinatown investigation. Use **Copy link** to share a profile.

- Sign in and select **Follow** on an author’s profile. The [Following tab](https://mandatecivic.org/#studies/following) lists the authors you follow and their studies, newest first. Choose **Refresh following** for new publications. Return to an author’s profile to unfollow.
- Your public profile shows your username, public studies and follower count. Your email, drafts, notes, bookmarks and list of followed authors remain private. Follows are saved to your account. Bookmarks and drafts stay in your browser.
- Select your username to view your own public profile. Use **Edit profile** to add a short public bio. Choose **My publications** to manage published editions.
- The author of the original Chinatown investigation can edit its summary, topics, chapters and links, withdraw it from the live library or restore it. The offline version, learning prompts, funding chart and GitHub discussion preserve the original archive. [The alternate hosted app](https://mandate-civic.realjemeny246.chatgpt.site/#studies) uses the same accounts and publications. Browser drafts remain on the address where you saved them.

### Discover and publish

- Search for an author, topic, phrase or source ID. Try `@realJimJin`, `华埠` or `2024_6672`. Filter by topic or sort by title, publication date or recent activity. **Saved** holds your bookmarks. **My studies** holds drafts and locally annotated lessons.
- Choose **Fork study** to build on someone else's work. The copy keeps a link to its parent. **New study** starts a fresh investigation. Write up one question per chapter, cite the relevant records and explain what remains uncertain.
- [Create an account](https://mandatecivic.org/#studies/signup) with a public username, a private recovery email and a password of 15–128 characters. Open the Firebase verification email, then return to Mandate and [sign in](https://mandatecivic.org/#studies/signin) with your username and password. Check spam if needed.
- [Forgot your password?](https://mandatecivic.org/#studies/reset) Enter your email and follow the link to choose a new password. Sign in again after resetting. Signing out, leaving the page, reloading or reaching the sign-in time limit ends your session.
- If you joined with a private key, choose **Have an old sign-in key? Set a password** under **Sign in**. Enter your original username, key, recovery email and password. Verify the email, then select **Finish upgrade**. Keep your original key until the upgrade succeeds. A key-only account has no recovery email yet.
- Choose **Publish** in the editor. Review the summary, topics, chapters and source URLs. Private notes and their display names are excluded. Only include material you may share and let others fork. Confirm permission and select **Publish study** to get a public link.
- Select **My publications** to withdraw an edition. Local edits leave the public edition unchanged. Withdrawal removes the listing and the public link. Previously shared copies and independent forks may still exist.
- Already have drafts on [the original preview](https://realjimjin.github.io/mandate-civic/#studies)? Choose **Publish** and **Continue on Mandate** to review the chapters and sources on the new site. That link may remain in browser history. Use **Share** and JSON export for a longer study. The [original Chinatown discussion](https://github.com/realJimJin/mandate-civic/issues/1) remains on GitHub.

### Read and exchange private drafts

1. Open a chapter, use the left and right arrow keys to move between chapters, or jump to a funding stage. The featured study includes reading checks and Chinese summaries awaiting review.
2. Choose **Add note** or select a passage to annotate. Add a question, translation or evidence with its public source URL. **Fork study** makes an editable copy. **New study** starts from a blank page.
3. Choose **Share** to send the current chapter link or download JSON. A custom study includes all its chapters. Notes and display names are excluded by default. Select only those you want to exchange. For a complete backup include every note.
4. Open a collaborator’s snapshot or use **Import**. Review notes individually and accept the ones you want to keep. Matching chapter IDs and content are required to merge notes. Fork a changed study to keep both versions.

Drafts, bookmarks, notes and reading progress are stored in the current browser. Download a backup before clearing site data or switching devices. Shared snapshots are readable by anyone with the link or file. Link contents can remain in browser history. Use JSON for large studies. Changes travel with new snapshots and do not sync live. See [how to suggest a public correction](CONTRIBUTING.md#review-a-study).

## Local development

Use Node 24.5+ and npm. From the repository root run `npm ci`, then `npm run model` for local AI, then `npm run dev -- -H 127.0.0.1`. Open http://127.0.0.1:3000. No database, paid API or hosted inference service is required. The optional model install uses curl and sha256sum on Linux to download about 23 MB of public MiniLM files. The optional [Xenova MiniLM model](https://huggingface.co/Xenova/all-MiniLM-L6-v2) is distributed separately under Apache 2.0. Model files stay outside Git. Without them the assistant falls back to keyword search. The build uses the checked-in archive. Images and Inter are served locally.

To develop **accounts and publishing** locally, run `npm run worker:dev` after `npm ci` and open [the local library](http://127.0.0.1:49389/#studies). This runs the bundled site with a disposable SQLite database. Use fictional authors. The local identity simulator verifies them automatically and sends no email. Stopping the process clears all test registrations and publications. Browser drafts are separate.

For a production check run these commands in order. The build regenerates Next types so avoid concurrent type checks.

```sh
npm test
npm run lint
npm run check
npm run build
npm start -- -H 127.0.0.1
```

For the full smoke test install the local model first. In another shell run `npm run smoke` with Chromium installed. Set CHROMIUM to its executable if different from /usr/bin/chromium. This test uses a disposable browser without its sandbox for trusted localhost only.

For the standalone Pages preview, run `npm run preview:build` and open `preview-out/index.html`. The file bundles the archive, styles, fonts and app for offline use. It uses local keyword search and an archived district example. External source links and the shared library require connectivity. The standalone file hands off signup and publishing to the hosted app. The `gh-pages` branch carries this HTML file, the license, notices and `.nojekyll`.

## Explore

Start with Ayanna Pressley. Choose a chart series or vote category, then inspect the precise Clerk question. Search with Ctrl/Cmd K. The state sample has sponsored dockets only. Compare includes both synthetic housing plans and real recorded votes. Blind mode masks and shuffles columns in the interface. It cannot prevent recognition or inspection of the underlying data. The ledger follows a real housing commitment alongside a separate fictional exercise.

- Choose Find my government for local district search or opt-in Census address matching. Try 700 Boylston St, Boston, MA 02116. Review the matched address and boundary year before interpreting results.
- Open a federal profile for terms, committees, sampled measures and financial history. Try Follow the money to switch candidates and fiscal years.
- Ask Research assistant about education votes, campaign receipts in 2024, HUD budget 2024 or Pressley’s housing commitment. It returns related records, without generating uncited prose.
- Rebuild the supplemental archive with `python3 scripts/archive.py`. It writes data/review.json. Review changes against originals, check the snapshot tests and promote to data/records.json manually. The script uses public endpoints, including rate-limited DEMO_KEY calls. Run once at a time. Update the dated campaign research separately in lib/pledge.ts.

See [methods](METHODOLOGY.md), [architecture](ARCHITECTURE.md) and [roadmap](ROADMAP.md) before interpreting or extending coverage.

## Rights

Original software and documentation are licensed under the [Apache License 2.0](LICENSE). See [NOTICE](NOTICE) for attribution. Third-party materials retain their own terms. The cropped grayscale Capitol image adapts [US Capitol east side.JPG by Martin Falbisoner](https://commons.wikimedia.org/wiki/File:US_Capitol_east_side.JPG). That image and adaptation are [CC BY-SA 3.0](https://creativecommons.org/licenses/by-sa/3.0/). Member portraits are excluded from this edition. No endorsement implied. Roster data comes from [Congress Legislators](https://github.com/unitedstates/congress-legislators). Records remain subject to their providers' terms. Verify reuse rights before redistribution. Inter uses the SIL Open Font License. Dependency licenses remain in their npm packages.

## Family civic lab · 家庭公民课堂

Choose 中文 in the header or open Civic academy. Compare the English and Chinese summaries, switch between 简体 and 繁體, inspect the linked evidence and open the discussion question. Early education follows a project request. Housing and climate examine campaign language. These three lessons have AI-generated Chinese translations awaiting community review. The broader terminal remains in English. Research assistant recognizes selected topic aliases such as 华埠 and 氣候 for Pressley and returns English records.

Run `python3 scripts/verify-awards.py` from the repo with curl, Python 3 and internet access to compare the two archived grants against GAO and USAspending. Updates require manual review. The app works without this check.

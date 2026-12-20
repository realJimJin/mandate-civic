# Contributing to Mandate Civic

Start with one question a resident could verify. Read METHODOLOGY.md before editing a record.

## Review a study

For a community study, choose **Discuss on GitHub** and reference the chapter, public source and date. Treat user-submitted work and fork attribution as unverified. For abusive content use GitHub’s report menu. Avoid repeating personal data in a public comment. Maintainers can close a publication issue or label it `hidden`, `spam`, `invalid` or `duplicate` to exclude it on the next successful library refresh. Removing a listing does not erase the underlying post.

Start with [what changed at the Chinatown center](https://realjimjin.github.io/mandate-civic/#studies/chinatown/outcome). Can you find a public record linking a specific expense to HUD grant B-24-CP-MA-0982? A dated inspection could help establish what was completed. An itemized grant report could help establish who paid.

- Check **Browse public contributions** in a chapter to see what others have found. Use **Suggest a public correction** to open a GitHub issue draft. Keep the chapter title, add a public record link, ID and date, and explain what the evidence leaves open. Your GitHub identity and issue will be public if you submit it.
- For language review, name the chapter, quote the relevant Chinese phrase, give a suggested translation and explain how it matches the source. Specify Simplified or Traditional Chinese.
- To work with a partner outside GitHub, add a chapter note, choose it in **Share** and send the snapshot directly. A partner can review each addition. Shared copies and display names are unverified. Keep personal details out of studies and issues.

Maintainers should reproduce the finding, check translations with a bilingual reader and link accepted changes to the issue. Keep earlier records and limitations visible in Git. The featured study and its tests live in `lib/studies.ts` and `lib/studies.test.ts`.

## Other ways to help

- **Research** — Reproduce a grant lookup in scripts/verify-awards.py. When reporting a discrepancy, include the record ID, field, jurisdiction, direct public URL, retrieval date and what the source actually establishes. Avoid copying entire documents.
- **Language** — Compare a sentence in lib/cases.ts against the original source. Include the locale, current text, suggested revision and any uncertainty. Preserve both original wording and AI translation labels.
- **Engineering** — Reproduce one issue with a test. Check desktop and phone widths, keyboard access, and missing-source behavior. Follow the README checks in order.

Keep addresses, credentials, private messages and student information out of issues and commits. Report security issues privately to the maintainer. Use synthetic examples for debugging. Keep external text inert and limit imports to permitted public records.

Submit a small pull request with a description, evidence, limitations and checks run. Disclose licenses for new material. For corrections, preserve the earlier version in Git and explain the revision. Reviewers should independently open the source before merging. Avoid rankings, inferred motives and voter targeting.

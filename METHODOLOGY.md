# Evidence and corrections

The initial archive uses the import host's UTC date (2026-12-19). Publication timestamps are unknown unless independently supplied. Roll dates describe events. No claim of present incumbency or full-session coverage is intended.

## What counts

The Clerk sample takes every fifth 2024 House roll from 5 through 515 inclusive. Each of nine Massachusetts representatives has 103 observations. This systematic sample may overrepresent certain types of questions. Do not extrapolate. The chart counts the sampled votes by calendar month. Zero can mean no sample. Participation includes Present and excludes Not Voting, divided by all sampled rolls. The donut combines Aye with Yea and No with Nay. Individual views retain raw labels. The title alone may conceal a procedural motion. Always inspect the question and result. No overall score or inference about motives is calculated.

Member metadata comes from 2023 House terms in the community roster and the state member API. The Pressley biography is a self-description, with undated assignments. Detailed state coverage is four selected House members with sponsored dockets from the 193rd General Court. Selection is for testing and does not represent the chamber. Source IDs and excerpts are machine extracted, not independently certified. Issue labels use the first matching expression and may miss or misclassify topics. The academy provides introductory interpretations and further reading.

## Supplemental records

Find my government uses 197 member listings from the 194th Massachusetts General Court and the [Boston City Council directory](https://www.boston.gov/departments/city-council). These directories and historical votes cover different periods. The opt-in [Census geocoder](https://geocoding.geo.census.gov/) may return future electoral boundaries or a different street despite a matching ZIP. Review the returned address, boundary vintage and official directory before contacting an office. Boston council districts require separate verification with the city.

The Congress Legislators project supplies term and committee snapshots and links Bioguide IDs to House candidate IDs. For each of nine Massachusetts House members we take the first 25 titled measures in each Congress.gov sponsorship and cosponsorship response, inspecting up to 250 per list. A measure may appear under several members. Introduction dates do not indicate when a cosponsor signed on. Latest actions can change.

OpenFEC totals reflect the filing intervals shown for 2020, 2022 and 2024. Itemized individual and other committee contributions are selected receipt categories. Amendments can change totals. No financial association by itself establishes influence. USAspending agency 086 covers nationwide HUD resources, obligations and outlays for fiscal years 2020–25. Budgetary resources can include prior balances. Obligations commit funds and outlays record spending. Agency totals cannot establish a local project's payment or a member's impact.

The assistant retrieves dated excerpts and summaries. Similarity can miss relevant evidence or return unrelated records. Check linked originals. An empty result only describes this archive.

## Commitments

The Pressley housing entry uses the campaign page modification date because the original date of the quoted wording is unknown. The Pryde funding request, reported approval and later resident meeting come from the representative’s office. They document advocacy and reported progress. GBH later reported full initial occupancy. This does not establish current occupancy, a construction payment or a district-wide rent effect. The climate entry compares a campaign position with original cosponsorship of H.Res.319, 118th Congress. The campaign page dates describe publication and revision. Its language has no identified statement date. Cosponsorship documents advocacy. The legislative record ends at referral.

## Grant reconciliation

Reviewed 2026-12-19. The two Massachusetts examples were selected for the pilot. Each starts with a May 2023 FY24 request. Compare the [GAO overall CSV](https://www.gao.gov/tracking-funds) using OV_GAO_ID with a [USAspending grant](https://api.usaspending.gov/) using the generated award ID. The mapping is a manual inference based on recipient, agency, amount, timing and available project descriptions. The providers do not supply a common ID here. The verification script checks their published fields separately. It cannot certify that the records refer to identical work. Request amounts and translations require manual review. The signed date is distinct from the retrieval date and from the unknown individual payment dates. Later revisions may change cumulative outlays.

- GAO 2024_4178 names Pressley, Warren and Markey. The $2 million construction request differs in purpose from both the $850,000 GAO entry and HHS 90CFPC0026. The award reports $850,000 in outlays for services. No construction invoice was verified. GBH reported a June 2024 opening before the August signature.
- GAO 2024_6672 names Pressley and the Chinatown center renovation. HUD B-24-CP-MA-0982 has a generic description with boilerplate references to earlier legislation. The amount and recipient match. Check the approved scope before attributing individual payments to particular work. The $183,614 outlay is a financial measure only. No completion inspection was verified.

The Family civic lab pairs English editorial summaries with AI-generated Simplified and Traditional Chinese. Both inherit the English source links. The campaign quotations remain in English. Have bilingual reviewers check the content before classroom distribution. The fictional ledger illustrates implementation separately. For future records use implemented for documented delivery of the specified action, partially implemented for a documented subset, pending for an active process, withdrawn for explicit retraction, no documented action for a completed scoped search with no matching action, and insufficient evidence for unresolved gaps. Distinguish filing a measure from enacting, funding and delivering it. Report observable outcomes separately from causal claims. Neither partisan loyalty nor changing parties establishes good judgment.

## Chinatown study

The last chapter compares [BCNC’s September 23, 2025 account](https://bcnc.net/news/congresswoman-ayanna-pressley-celebrates-bcnc-child-care/) with [its director’s statement published by Rep. Pressley](https://pressley.house.gov/2025/09/23/pressley-community-partners-celebrate-425k-delivered-for-childcare-at-boston-chinatown-neighborhood-center/). These accounts describe improvements at Acorn and identify multiple funding sources. Neither itemizes the costs paid by this federal grant. The site visit predates the payment snapshot. The chapters follow the questions a reader can ask of the records.

The study’s Chinese summaries are AI translations awaiting community review. Treat shared annotations and edited copies as independent contributions. Check the underlying record before relying on a claim.

## Corrections

Use the [chapter review process](CONTRIBUTING.md#review-a-study) for public evidence. Contact the repository maintainer privately for sensitive reports. Include the official ID, date, record, disputed text and primary source. Preserve prior versions. Review conflicts against contemporaneous evidence, mark gaps and stale claims, and explain accepted changes with source links and dates in the Git log. Update tests and derived displays. Do not expose private submitter details.

## Provider review

Documentation review on the snapshot date. The supplemental import also uses Congress.gov, OpenFEC, USAspending and official state and city directories. Documentation availability does not establish reuse rights. Licensing, quotas and terms require rechecking before broader ingestion.

| Source | Access and coverage | Rights and limits |
|---|---|---|
| [House Clerk](https://clerk.house.gov/evs/2024/roll515.xml) | Public roll XML tested without credentials | Check third-party materials separately |
| [MA Legislature](https://malegislature.gov/api/swagger/v1/swagger.json) | Public JSON roster and member detail tested without keys | [State terms](https://malegislature.gov/StateHouse/TermsAndConditions) |
| [Congress.gov](https://api.congress.gov/) | api.data.gov key, federal members and legislation | Check incorporated works and attribution |
| [OpenFEC](https://api.open.fec.gov/developers/) | api.data.gov signup, federal campaign filings | Review restrictions on individual contribution data, especially solicitation and commercial use |
| [GovInfo](https://api.govinfo.gov/docs/) | Documentation shell reached, confirm key and collection coverage before integration | Check individual package rights |
| [Open States](https://docs.openstates.org/api-v3/) | API key required, state legislation | Confirm current plan, license and attribution by dataset |
| [MA Secretary](https://www.sec.state.ma.us/) | Election data page redirected repeatedly, access and bulk coverage unresolved | No reuse assumption |
| [MA OCPF](https://www.ocpf.us/) | Campaign finance portal, programmatic access unverified | Verify export terms and donor restrictions |
| [USAspending](https://api.usaspending.gov/) | Agency budgetary resources endpoint tested without credentials | Verify reporting lags, attribution and field restrictions |
| [Census](https://www.census.gov/data/developers/guidance/api-user-guide.html) | Single-address geographies tested without credentials. Survey APIs have separate requirements | Check terms, suppression and margins of error |
| [BLS](https://www.bls.gov/developers/) | Labor series, limited v1 without registration, v2 registration | Check series notices and revisions |
| [FRED](https://fred.stlouisfed.org/docs/api/fred/) | Key documentation, economic series | Upstream rights vary by series |
| [Analyze Boston](https://data.boston.gov/) | Municipal catalog and file listings, API untested | Check each dataset license and geographic scope |

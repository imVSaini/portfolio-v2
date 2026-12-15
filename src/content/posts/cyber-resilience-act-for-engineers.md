Since 11 September 2026, a company that sells software in the EU and learns that a vulnerability in it is being actively exploited has 24 hours to tell the authorities. From 11 December 2027 the same law, the [Cyber Resilience Act](https://eur-lex.europa.eu/eli/reg/2024/2847/oj/eng), also requires a software bill of materials, at least five years of security updates in most cases, and secure defaults.

Most of what is written about it is for lawyers. But a 24-hour clock is an engineering requirement. If it takes your team three days to work out which releases contain a library, no policy document will help. This is the engineering reading: what the text asks for, and what to build.

I am an engineer and not a lawyer. Use this to prepare the conversation with one.

## Does it apply to you?

The law covers “products with digital elements”: hardware and software placed on the EU market in the course of a commercial activity, wherever the developer is based. Mobile apps, desktop software, embedded firmware, commercial libraries and self-hosted server software are the clear cases.

- **SaaS is the confusing one.** The [Commission’s FAQ](https://digital-strategy.ec.europa.eu/en/library/cyber-resilience-act-implementation-frequently-asked-questions) says standalone SaaS is not itself such a product. A backend is in scope when it counts as “remote data processing”: the manufacturer designed it, or is responsible for it, and the product cannot perform one of its functions without it. A web app on its own is probably out. The API behind your mobile app is probably in.
- **Open source depends on commerce.** Contributing to someone else’s project, or publishing your own without monetising it, is outside. The [OpenSSF guide](https://best.openssf.org/CRA-Brief-Guide-for-OSS-Developers.html) covers the borderline cases. Foundations that support projects systematically are “stewards”, with lighter duties and no fines.
- **Old products count for reporting.** The reporting duty covers products already on the market, including ones sold years ago. The other requirements apply to those only if they are substantially modified after December 2027.

If you sell only SaaS, read on anyway. Your customers’ security questionnaires will ask for the same things.

## The 24-hour clock

Article 14 defines two triggers. One is an actively exploited vulnerability, which means reliable evidence that someone has used it maliciously. The other is a severe incident affecting the product’s security. That includes one that could lead to malicious code reaching users, so a compromised build server qualifies.

{% diagram name="craClock" caption="Both clocks start when you become aware, not when you have finished investigating. The final report has a different deadline for each trigger." alt="A horizontal timeline starting at a point labelled aware. At 24 hours, an early warning: the product, and the member states affected where known. At 72 hours, a notification: the nature of the problem, mitigations so far and what users can do. Then the line splits. For an exploited vulnerability, the final report is due 14 days after a fix or mitigation is available. For a severe incident, the final report is due one month after the 72-hour notification." /%}

Reports go through [ENISA’s Single Reporting Platform](https://www.enisa.europa.eu/topics/product-security-and-certification/single-reporting-platform-srp), which went live the day the duty began. You must also tell affected users what happened and what they can do.

- **A report from a researcher does not start this clock.** A vulnerability found in good faith, with no evidence of exploitation, is not reportable under this article. You still have to fix it.
- **A vulnerable dependency may not either.** The FAQ says that if the flaw cannot be exploited in your product, it is not reportable as exploited. You need to be able to show why.
- **“Aware” is the word to design around.** The evidence usually arrives as a support ticket or an email to an address nobody reads at the weekend.

Fines for breaching these duties go up to €15 million or 2.5% of worldwide turnover, whichever is higher. Micro and small enterprises cannot be fined for missing the 24-hour deadline itself.

## The question to answer fast

When the next Log4Shell lands, you have to answer one question: which of our shipped releases contain this component, at which version, and who runs them? Everything else follows from it.

Scanning the main branch does not answer it. Customers run what you shipped in March. You need a record for every release, written when it was built and kept for as long as you support it.

{% diagram name="sbomInventory" caption="The bill of materials is written at build time, signed with the artefact and kept per release. Advisories are then matched against everything you still support, not just the main branch." alt="A build step produces two things: a release artefact and an SBOM. Both are stored in a release inventory, which lists version 4.2 as current, 4.1 as supported and 3.9 as supported. Vulnerability feeds flow into a matcher next to the inventory. The matcher outputs affected releases, which go to a triage step. Triage leads to two outcomes: not exploitable, with the reason recorded, or exploitable, which leads to a fix and, if exploited, a report." /%}

The law asks for a bill of materials in “a commonly used and machine-readable format covering at the very least the top-level dependencies”. SPDX and CycloneDX both fit. Top-level is the legal minimum and not a useful one, since most vulnerable packages arrive through something else. Record the full tree.

Once the data is in a table, the question is one query.

```sql
-- Which supported releases ship an affected version, and how did it get in?
SELECT r.product, r.version, r.released_at, c.version AS component_version,
       c.introduced_by
FROM releases r
JOIN release_components c ON c.release_id = r.id
WHERE c.purl_name = 'pkg:npm/example-parser'
  AND c.version = ANY (:affected_versions)
  AND r.support_ends_at > now()
ORDER BY r.product, r.released_at DESC;
```

- Generate the list from the built artefact, not the manifest. A container image includes an operating system your `package.json` has never heard of.
- Resolve the affected versions with a proper version library first. Comparing version strings in SQL goes wrong at `1.10`.
- Sign it and attach it to the artefact, as with any other [provenance](/blog/software-supply-chain-security).
- Rehearse. Pick a random dependency each quarter and time how long the answer takes.

## Five years of releases

The support period has to reflect how long the product is expected to be used, and it is at least five years unless the expected life is shorter. Each security update must stay available for at least ten years after it is issued, or for the rest of the support period if that is longer.

Those two sentences change how you branch, build and store things.

- **Support fewer versions.** The law lets you patch only the latest version if users of older ones can move to it free of charge, without extra costs to adjust their hardware or software. That makes boring upgrades a compliance feature. Every breaking change adds another branch to patch.
- **Keep builds reproducible.** A fix in 2031 for a 2028 release needs that toolchain, base image and registry. Mirror dependencies, and store build images by digest.
- **Separate security fixes from features.** The text asks for it where technically feasible. If the only way to get a fix is a release with a redesigned settings page, customers will wait.
- **Choose dependencies by lifespan.** A framework with eighteen months of support under a product with five years of it is a migration you have already scheduled.

## Requirements that are code

Annex I of the law is short and reads like a backlog. These are the items I would expect to find missing in an ordinary product:

- No known exploitable vulnerabilities at release, so the scan has to be able to block one.
- Secure by default, with a way to reset to the original state. No shared default passwords, and no debug endpoints that are open until someone closes them.
- Automatic security updates where applicable, on by default, with an opt-out and a way to postpone.
- Security logging of access and changes, with an opt-out for the user.
- A way for users to remove all their data and settings, permanently and easily.
- A published contact and a coordinated disclosure policy. A `security.txt` file, a monitored inbox and a named person take an afternoon.

## Upstream is part of the job

If you find a vulnerability in a component you ship, open source included, you must report it to whoever maintains it. If you wrote a fix, you must share it. The private fork with a quiet patch is no longer an option.

You also have to exercise due diligence when you choose components. For open source, that means looking at whether the project issues security updates and how it handles reports. It does not mean sending a volunteer maintainer a compliance form. They are not your supplier, and the law does not make them one.

> Compliance is mostly a question of whether you can answer, quickly and truthfully, what is inside the thing you shipped.

## What is still unclear

- Harmonised standards and guidance are still arriving. The Commission’s [July guidance](https://digital-strategy.ec.europa.eu/en/library/commission-publishes-new-guidance-support-timely-cyber-resilience-act-implementation) is non-binding, and so is its FAQ.
- The edge of “remote data processing” will be argued over. If you are near it, write down your reasoning.
- The Digital Omnibus, proposed in November 2025, would merge several EU incident reporting channels. I found no sign that it has been adopted, so build for the rules in force.

## Lessons

- Find out now whether you are in scope, including the backends behind your apps. Reporting already applies.
- Write a one-page runbook for the 24-hour report, with names, platform accounts and a weekend contact, and rehearse it.
- Store a full bill of materials for each release, taken from the artefact, and make it queryable.
- Make upgrades easy enough that you can support one version.
- Give security fixes their own release path, and keep the means to rebuild old versions.
- Send fixes upstream.

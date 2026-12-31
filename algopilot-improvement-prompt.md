# Task: Improve AlgoPilot's conversion, activation and retention, and write its marketing

## Context

AlgoPilot is a coding-interview practice tool built by a solo student developer (final-year B.Tech CSE, India, graduating May 2027).

- Live site: https://algo-olive-one.vercel.app
- Source: https://github.com/Pointdexter37/Algo
- Stack: Next.js, Prisma, TypeScript
- Core idea: curated problem tracks (Blind 75, NeetCode, SDE Sheet; 75/150/250 roadmap options), the user logs each real solve (time, confidence, difficulty, hints), and an SM-2 spaced-repetition engine schedules reviews so patterns are not forgotten.
- Free and open source. Built in public.

**Problem:** the creator uses it and says it solves their own problem. They shared it with friends, but nobody uses it. There are no real users yet.

**Primary audience:** Indian CS students in placement or internship-prep season (especially the 2026-2028 batches) who already solve LeetCode-style problems and forget patterns after a few weeks.

## Findings from a first audit (landing page only, signed out)

Verify each one yourself, then fix. Also audit the signed-in flows (onboarding, dashboard, problems, reviews, analytics, roadmap, profile), which this audit did not reach.

1. **Positioning is generic.** The hero ("Practice with a memory", "Personal coding interview coach") doesn't say who it's for or why it beats free options like NeetCode, Striver's sheet or LeetCode. The one real differentiator, spaced review, is the third card and not the headline.
2. **Jargon instead of outcomes.** The stats row says "SM-2 Review engine". Users don't care about the algorithm; they care about "never re-forget a problem you already solved".
3. **No proof.** No product screenshot, demo, GIF, testimonial, user count or sample review queue. The "Today's protocol" card is abstract.
4. **Friction before value.** Value requires an account. The sign-in link points at /api/auth/signin, which is likely the default unbranded NextAuth page. There is no guest or demo mode.
5. **Manual logging is high friction.** The loop asks users to log time, confidence and difficulty by hand after every solve. Most people will stop after a few days.
6. **No retention hook.** A review system only works if people return. The page says "return next week" but there is no mention of reminders (email, Telegram, WhatsApp, push).
7. **Weak trust and brand.** The URL "algo-olive-one.vercel.app" looks like a prototype. "AlgoPilot" is also the name of an unrelated algo-trading product (algopilot.com), which collides in search. The repo is named just "Algo". There is no about/maker section and no privacy note.
8. **Wrong ask at launch.** It was shared as a bare link to friends, with no deadline, no specific ask and no one watching them try it.
9. **Possible broken sign-up, and zero real users.** The creator checked the database and could not find any new-user sign-ins. Do not assume this only means nobody tried it: sign-up or the database write may be failing. Test the full new-user flow end to end first (email and any OAuth providers), check server logs and the auth/DB config in production, and fix anything broken before other work.
10. **Product Hunt listing has three names and suspect reviews.** The listing (producthunt.com/products/algopilot) calls it "Algo Practice Review", the site says "AlgoPilot", and the repo is "Algo". Its two reviews look generic and are probably bots or spam, not real users. Do not use them as proof anywhere.

## Your job (in priority order)

### P0: Verify sign-up works (do this before anything else)
- Create a fresh test account through every sign-up path and confirm a user row is written to the database and the session persists.
- Check production env vars, auth callback URLs, database connection and migrations on Vercel, and read the server logs for sign-up errors.
- Add basic error logging and a visible error message on failed sign-up so failures are never silent.
- Report what you found, even if everything works.

### P0: Activation (first-session win in under 60 seconds)
- Add a guest/demo mode or a pre-filled sample dashboard so a visitor sees a real review queue without signing up.
- Replace the default auth page with a branded sign-in/sign-up page (Google and GitHub sign-in if not already present).
- Shorten onboarding to the minimum: pick a track, pick a pace, land on the first problem.
- Reduce logging friction: default values for time/difficulty, one-tap confidence (e.g. Easy / Shaky / Failed), optional notes. Propose an approach for auto-importing solved problems from LeetCode (public username or pasted list) and implement the simplest version.

### P0: Retention
- Add review reminders (start with email and a Telegram bot or WhatsApp-friendly share link; whichever is simplest). Example: "3 problems due today, about 10 minutes."
- Add a visible streak and a "due today" count on the dashboard.

### P1: Landing page and positioning
- Rewrite the hero around the spaced-repetition wedge for Indian placement prep. Give me 3 headline/subheadline options, then implement the best one. Direction to test: "You solved it once. Will you remember it in an interview?"
- Replace the "SM-2" stat with outcome copy. Keep the technical detail in a small "How it works" section.
- Add a product screenshot or short looping demo GIF above the fold, one real-looking sample review card, and a simple "AlgoPilot vs random LeetCode grinding vs static sheets" comparison.
- Add a short "built by a student, open source" section with a face/name and a link to the repo.
- Add Open Graph tags and a social preview image so shared links look good in WhatsApp, LinkedIn and X.
- Suggest 5 alternative product names and domains that avoid the algo-trading collision. Recommend one, but do not rename anything without approval.
- Unify the name across the site, repo README and Product Hunt listing once the creator approves a name.
- Rewrite the Product Hunt listing copy around the maker's real story ("I solve problems on LeetCode and forget them, so I built a review habit"), and list what screenshots/GIF are needed. Do not post or edit the listing yourself; give the creator the text.

### P1: Measurement (needed before any marketing)
- Add lightweight, privacy-friendly analytics (e.g. PostHog or Plausible) with these events: landing_view, signup_start, signup_complete, onboarding_complete, first_problem_logged, first_review_completed, return_day_1, return_day_7.
- Create a simple funnel view and tell me how to read it (where do people drop?).

### P2: Marketing assets
Write copy for:
- A WhatsApp/Telegram message to college batchmates with a specific 7-day challenge ("Use it for 7 days while prepping; I'll check in on day 3 and day 7").
- A LinkedIn launch post (build-in-public story: "I kept forgetting solved problems, so I built a spaced-repetition coach").
- A Reddit/Discord post for r/developersIndia and CS prep communities. It must not be spammy and must follow each community's self-promotion rules.
- A Product Hunt launch description and first comment, only once the landing page and onboarding are fixed.
- A 3-email onboarding sequence (welcome, first review reminder, day-7 check-in).

## Constraints

- Keep the existing stack and the SM-2 engine. Do not rewrite from scratch.
- Make small, reviewable changes: one branch or PR per priority group, with a clear description.
- Do not fabricate testimonials, user counts, reviews or ratings. Use placeholders clearly marked as such until real ones exist.
- Do not scrape or call third-party sites in ways that violate their terms of service (especially when importing from LeetCode); prefer user-provided data.
- Keep all copy honest, specific and free of hype. No fake urgency.
- Mobile-first: most students will open it from a phone link.

## Deliverables

1. A written audit of the signed-in flows (what is confusing, slow or broken), in plain language, with screenshots or file references.
2. The P0 and P1 changes implemented, plus a short changelog.
3. The marketing copy from P2 in a single markdown file.
4. A 4-week plan to get the first 20 real users and 5 who return on day 7, built around the creator's own batchmates, including who to talk to first and what to watch for in each session.
5. A list of open questions for the creator (anything you need a decision on).

## Definition of done

- A new visitor can see real value in under 60 seconds without signing up.
- Sign-up to first logged problem takes under 2 minutes.
- The funnel events fire correctly and I can see them.
- The landing page states who it's for, why it's different and how it works, with a visual proof element.
- I have copy ready to send to batchmates this week.

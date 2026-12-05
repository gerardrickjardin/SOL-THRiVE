# THRiVE Cohort CRM, Waiver & Course Launch Playbook

## 1. Vercel Production Environment Variables
Ensure these environment variables are configured in Vercel (`sol-th-ri-ve`) for Production:
- `VISION_CONTROL_WEBHOOK_URL` — Default Inbound Webhook URL from Vision Control (`Thrive Coaching Landing Page Form`)
- `VISION_CONTROL_PAYMENT_WEBHOOK_URL` — Dedicated Inbound Webhook URL for Stripe payments (`SOL THRiVE — Stripe Payment Automation`)
- `VISION_CONTROL_CLASS_WEBHOOK_URL` — Dedicated Inbound Webhook URL for Claim-a-Seat coupon enrollments & waivers (`SOL THRiVE — Claim a Seat & Class Onboarding`)
- `VISION_CONTROL_API_KEY` — Optional Bearer auth token if your webhook validates `Authorization`
- `STRIPE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET` — Live Stripe checkout & payment webhook verification
- `GOOGLE_SHEETS_WEBHOOK_URL` — Apps Script Web App `/exec` URL from `docs/google-sheets-apps-script.gs` to mirror registrations live into Google Sheets (`THRiVE Coaching — Registrations & Leads Tracker`)
- `GOOGLE_SHEETS_WEBHOOK_SECRET` — Optional shared token matching Apps Script property `WEBHOOK_SECRET`
- `GOOGLE_SHEETS_SPREADSHEET_ID` — Optional override (defaults to `1OBsvT9R6j0mfQx-N9O29xeJjSmJ60wByd_t2GMWgx0U`)
- `GOOGLE_SERVICE_ACCOUNT_JSON` — Optional Google Service Account JSON alternative if appending via Google Sheets API v4 instead of Apps Script

---

## 2. Pipeline Architecture (`21-Day THRiVE Sprint — Cohort Pipeline`)
Create one dedicated pipeline in Vision Control with 6 ordered stages:
1. **Lead / Lunch & Learn** (`event_source` = `lunch_and_learn_tue_thu`, `lunch-and-learn`, `cohort-inquiry`, `support-desk`)
2. **Seat Reserved / Paid** (`event_source` = `stripe-payment`, `amount_usd` = `500`)
3. **Waiver Signed — Onboarding Ready** (`event_source` = `thrive-waiver`, `waiver_signed` = `true`)
4. **Session 0 Pre-Flight Complete** (`event_source` = `thrive-report-complete` & `flow-survey-complete`)
5. **Active in Squad (Week 1–3)** (Assigned to `Squad A`, `Squad B`, or `Squad C` — max 7 seats each)
6. **Sprint Completed — Day 21 Verified** (Eligible for 50% Risk-Split review if `funding_source` = `Direct Self-Pay`)

---

## 3. Inbound Webhook Field Mapping (`/api/event` & `/api/stripe-webhook`)
Every form submission and assessment completion forwards flat top-level fields to `VISION_CONTROL_WEBHOOK_URL`:
- **Identity:** `first_name`, `last_name`, `full_name`, `email`, `phone`, `company_name` (`sponsor_org`)
- **Routing:** `event_source` (`thrive-waiver`, `stripe-payment`, `flow-survey-complete`, `thrive-report-complete`, `hope-index-complete`)
- **Waiver Fields:** `waiver_signed`, `waiver_ref` (`THR-XXXXXX`), `agreement_version` (`SOLab-THRiVE-Method-v1`), `funding_source` (`Direct Self-Pay` or `GoFundMe / Scholarship / Sponsor`), `printed_name`, `signed_date`, `signature_mode`, `typed_signature`, `signature_data_url`, `sms_consent`
- **Assessment Fields:** `assessment_name`, `assessment_score`, `completed_assessments`

---

## 4. CRM Workflow Automation Sequence

### Workflow A — Stripe Payment Confirmed (`event_source == "stripe-payment"`)
1. Create/Update Contact + Tag `paid-direct` (`$500` Opportunity in **Seat Reserved / Paid**).
2. Send Payment Receipt Email + SMS linking straight to `/waiver` pre-filled (`https://www.thrivecoaching.ai/waiver?funding=direct&paid=1`).

### Workflow B — Waiver Signed (`event_source == "thrive-waiver"`)
1. Filter: `event_source` = `thrive-waiver` AND `waiver_signed` = `true`.
2. Create/Update Contact, map `waiver_ref`, `signed_date`, `funding_source`, `agreement_version`, and `signature_data_url`.
3. Add tags: `waiver-signed` + `self-pay` (if `Direct Self-Pay`) or `sponsored-seat`.
4. Move/Create Opportunity -> **Waiver Signed — Onboarding Ready**.
5. Wait 1 minute -> Send **Welcome Email** & **Welcome SMS**:

**Welcome Email:**
- **Subject:** `Welcome to THRiVE — Your Waiver ({{contact.waiver_ref}}) & Next Steps`
- **Body:** Confirm `{{contact.waiver_ref}}`, include the unified Google Meet joining link (`https://meet.google.com/sak-qbxc-ogf`, Lunch & Learn Tue & Thu · 12:00 – 1:00pm America/Denver & Classes Mon & Thu Dec 7–17 · 6:00 – 8:00pm America/Denver, Dial `(US) +1 276-582-1175 PIN: 561 675 341#`, More numbers: `https://tel.meet/sak-qbxc-ogf?pin=1876783388003`), and link directly to Session 0 Onboarding Hub (`https://www.thrivecoaching.ai/onboarding`), Day-1 Flow Survey (`https://www.thrivecoaching.ai/survey`), 6-Pillar THRiVE Report (`https://www.thrivecoaching.ai/profile`), and Class Schedule (`https://www.thrivecoaching.ai/classes`).

**Welcome SMS:**
> Welcome to THRiVE, {{contact.first_name}}! Your Waiver ({{contact.waiver_ref}}) is on file. Join our Lunch & Learn (Tue/Thu 12–1pm MT) & Classes (Mon/Thu Dec 7–17, 6–8pm MT): https://meet.google.com/sak-qbxc-ogf (PIN 561 675 341#) & open Onboarding: https://www.thrivecoaching.ai/onboarding

### Workflow C — Session 0 Onboarding Nudge & Readiness (`T + 24 Hours`)
1. Wait 24 hours after `waiver-signed`.
2. If tag `thrive-report-done` OR `flow-survey-done` is missing, send nudge Email + SMS:
   > Quick check-in {{contact.first_name}} — complete your 6-Pillar THRiVE Report (https://www.thrivecoaching.ai/profile) & Flow Survey (https://www.thrivecoaching.ai/survey) before our Weekend Tech Clinic!
3. When both `thrive-report-complete` and `flow-survey-complete` arrive, automatically move Opportunity -> **Session 0 Pre-Flight Complete**.

### Workflow D — Tech Clinics, Squad Placement & Live Class Reminders
- **Weekend Tech Clinics (Dec 5–6):** Send reminder SMS/Email 24h and 1h prior with meeting link + mic & Personos setup link (`https://www.thrivecoaching.ai/personos-prompt`).
- **Squad Placement:** Assign Stage-4 attendees into **Squad A**, **Squad B**, or **Squad C** (7 per squad), open their Squad channel, and pin the `"Nobody Plays Alone"` & zero-screenshot confidentiality rules.
- **Weekly Sessions:** Trigger automated **T-24h** and **T-1h** reminders matching [classes.html](file:///Users/gerardrickjardin/Documents/Documents - Gerard%E2%80%99s%20Mac%20mini/SOL%20THRiVE/classes.html).

---

## 5. Day-21 Risk-Split Verification & Continuity Loop
Track the 4 Section-5 verification milestones inside CRM / Cohort Roster:
1. `Direct Self-Pay` verified on `waiver_ref`
2. Day-1 baseline `flow-survey-complete` + `thrive-report-complete`
3. Session & Squad check-in attendance + 21 daily ActionBoard strides
4. Day-21 Flow Survey re-assessment completed (`flow-survey-complete`)

At Day 21: celebrate completion, collect case-study / testimonial reflection, trigger Conditional 50% (\$500) refund review if eligible, and invite graduates into ongoing **$9/mo Personos ("Pur") Client Seat / Squad continuity**.

---

## 6. Live `Marketing Pipeline` Orchestration & Audit Tracking (`THRiVE — Pipeline Stages`)
All 6 stages of **`Marketing Pipeline`** inside Vision Control (`THRiVE Coaching` / `EHEixVpvUrCKaoVtBXxG`, folder `THRiVE — Pipeline Stages`) run dedicated, **Published** automations triggered by `Pipeline Stage Changed`, with every outgoing email sent as **`THRiVE Coaching <team@thrivecoaching.ai>`**:

| Pipeline Stage | Entry Workflow(s) | Stage Workflow (`THRiVE — Pipeline Stages`) | Audit Tag & Duplicate Guard | Actions When Entering Stage |
| :--- | :--- | :--- | :--- | :--- |
| **1. `New Lead`** | `Thrive Coaching Landing Page Form` | `Stage 01 — New Lead` | `stage-new-lead` (skips intro email if `thrive coaching landing` tag exists) | Welcome Email (`team@thrivecoaching.ai`) + 1-day Task for manual entries + Note |
| **2. `Contacted`** | Manual move / outreach | `Stage 02 — Contacted` | `stage-contacted` | Outreach Next Steps Email (`/classes`, `/profile`) + 2-day follow-up Task + Note |
| **3. `Qualified`** | Manual move / qualified intake | `Stage 03 — Qualified` | `stage-qualified` | 5 to THRiVE Coaching Classes invite Email + SMS (`https://meet.google.com/sak-qbxc-ogf`, Mon & Thu Dec 7–17 · 6–8pm MT) + Note |
| **4. `Proposal Sent`** | Manual move / proposal | `Stage 04 — Proposal Sent` | `stage-proposal-sent` (2-day nudge skips if `stripe-paid` or `coupon-enrolled`) | Seat Link Email (`/funnel`), SMS (if Phone), Team Email Alert, 2-day Follow-Up |
| **5. `Negotiation`** | Manual move / sponsorship | `Stage 05 — Negotiation` | `stage-negotiation` | Team Priority Email Alert, 1-day Task, Sponsorship/Billing Check-In Email |
| **6. `Closed` (`Won`)** | `SOL THRiVE — Stripe Payment Automation` & `Claim a Seat & Class Onboarding` | `Stage 06 — Closed (Won)` | `stage-closed-won` (`onboarding-orchestrated` if `stripe-paid` or `coupon-enrolled`; else `manual-close-onboarded`) | Skips duplicates for web checkout/coupons; sends full Onboarding + SMS + 5-min Tech Setup + Team Alert for manual closes |

### How to Tell Which Automation Worked at Any Level
1. **Contact Tags (`stage-*`):** Check a Contact or Opportunity card for `stage-new-lead`, `stage-contacted`, `stage-qualified`, `stage-proposal-sent`, `stage-negotiation`, `stage-closed-won`, plus `onboarding-orchestrated` or `manual-close-onboarded`.
2. **Contact Notes (`[Auto • Stage XX: ...]`):** Every stage workflow logs a timestamped Note stating whether it ran actions or skipped duplicates.
3. **Workflow Enrolled Count & Execution Logs:** Open `Automation → Workflows → THRiVE Coaching → THRiVE — Pipeline Stages` -> click any `Stage 01–06` workflow -> **Execution Logs** to verify exact `Executed` / `Skipped` paths and email/SMS status.
4. **Team Notification Emails:** `Proposal Sent`, `Negotiation`, `Closed`, `Stripe Payment`, and `Claim a Seat` send email alerts to all users (`Gerard Jardin <gerard@soltheory.com>` and `Steve Huff <steve@soltheory.com>`).

### Per-Coupon Sponsor Tags & Custom Messaging (`SOL THRiVE — Claim a Seat & Class Onboarding`)
Server normalization in [api/event.js](file:///Users/gerardrickjardin/Documents/Documents%20-%20Gerard%E2%80%99s%20Mac%20mini/SOL%20THRiVE/api/event.js) (`resolveCouponConfig`) canonicalizes variants (such as `ayers222`, `soullab`, `sollab`) into `Solab`, `Ayers22`, or `McBride` before forwarding to Vision Control. Inside `SOL THRiVE — Claim a Seat & Class Onboarding`, a 4-way `Check Coupon Code` branch applies distinct tags, `$0.00` sponsored Email/SMS copy, and `?funding=sponsored&coupon=<Code>` waiver links before merging (`Go to`) into the shared Tech Setup & Follow-Up trunk:
- **`Solab` (`Steve Huff`):** Tags `coupon-solab`, `sponsor-steve-huff` + SOLab Initiatives welcome Email/SMS
- **`Ayers22` (`Jsun`):** Tags `coupon-ayers22`, `sponsor-jsun` + Jsun Ayers22 welcome Email/SMS
- **`McBride` (`Jason McBride`):** Tags `coupon-mcbride`, `sponsor-jason-mcbride` + Jason McBride Scholarship Email/SMS
- **`Other Coupon`:** Tag `coupon-other` + dynamic `{{inboundWebhookRequest.coupon_code}}` Email/SMS

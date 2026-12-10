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

### Workflow A — Stripe Payment & Coupon Reservation (Pre-Waiver Seat Hold)
1. **Stripe Paid (`SOL THRiVE — Stripe Payment Automation`, `event_source == "stripe-payment"`):** Create/Update Contact + Tags (`stripe-paid`, `founding-pilot-lab`, `direct-self-pay`, `waiver-pending`), immediately create/update **`$500` Opportunity in `Marketing Pipeline → New Lead` (`won`)**, log Note (`Waiver Pending`), and send internal Team Notification only (`NO customer confirmation Email/SMS yet`).
2. **Coupon / Sponsored (`SOL THRiVE — Claim a Seat & Class Onboarding`, `event_source == "coupon_sponsored_enrollment"`):** Create/Update Contact + Tags (`founding-pilot-lab`, `coupon-enrolled`, `sponsored-seat`, `waiver-pending`, + sponsor tag), immediately create/update **`$0` Opportunity in `Marketing Pipeline → New Lead` (`won`)**, log Note (`Waiver Pending`), and send internal Team Notification only (`NO customer confirmation Email/SMS yet`).
3. If `waiver-signed` is still missing after 1 day, send a non-confirmation reminder asking the registrant to complete `/waiver` to confirm their seat and receive confirmation details.

### Workflow B — Waiver Signed Confirmation (`SOL THRiVE — Claim a Seat & Class Onboarding`, `event_source == "thrive-waiver"`)
1. Filter: `event_source` = `thrive-waiver` AND `waiver_signed` = `true`.
2. Create/Update Contact, map `waiver_ref`, `signed_date`, `funding_source`, `agreement_version`, and `signature_data_url`.
3. Add tags: `waiver-signed`, `founding-pilot-lab` + remove `waiver-pending`.
4. Ensure an Opportunity exists in **`Marketing Pipeline → New Lead` (`won`)** (creates one for direct `/waiver` signers without overwriting existing enrollment Opportunities).
5. Send the **Sponsor-Specific / Payment Confirmation Email & SMS** (including `{{contact.waiver_ref}}`, unified Google Meet `https://meet.google.com/sak-qbxc-ogf`, Mon & Thu `6:00–8:00 PM MT`, Personos signup `https://personos.app/signup`, and Onboarding Hub `/onboarding`), notify the team internally, then wait 5 minutes and send **Class Schedule & Technical Setup Info** (`Email 2`):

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
**`Marketing Pipeline`** inside Vision Control (`THRiVE Coaching` / `EHEixVpvUrCKaoVtBXxG`, pipeline `4ohJRolSHRsSK4tEJ9S3`) is consolidated into a **single stage: `New Lead`** (stages `Contacted`, `Qualified`, `Proposal Sent`, `Negotiation`, and `Closed`, along with workflows `Stage 02`–`Stage 06`, have been removed). Outgoing emails use **`THRiVE Coaching <team@thrivecoaching.ai>`**:

| Pipeline Stage | Entry Workflow(s) | Stage Workflow (`THRiVE — Pipeline Stages`) | Audit Tag & Duplicate Guard | Actions When Entering Stage |
| :--- | :--- | :--- | :--- | :--- |
| **`New Lead`** *(only stage)* | `Thrive Coaching Landing Page Form`, `SOL THRiVE — Stripe Payment Automation`, `SOL THRiVE — Claim a Seat & Class Onboarding`, `Waiver Signed` | `Stage 01 — New Lead` | Skips intro email & task if contact has `thrive coaching landing`, `founding-pilot-lab`, `coupon-enrolled`, `stripe-paid`, `waiver-pending`, `waiver-signed`, or `stage-new-lead` | Sends generic Welcome Email (`team@thrivecoaching.ai`) + 1-day Task + tags `stage-new-lead` for manual entries only (pre-waiver/enrolled registrants never receive early emails) |

### How to Tell Which Automation Worked at Any Level
1. **Contact Tags (`stage-*` / enrollment):** Check a Contact or Opportunity card for `founding-pilot-lab`, `coupon-enrolled`, `stripe-paid`, `waiver-pending`, `waiver-signed`, or `stage-new-lead`.
2. **Contact Notes:** Workflows log timestamped Notes (`Sponsored Class Registration (Waiver Pending)...`, `Stripe Payment Recorded — Waiver Pending...`, `Waiver Signed (Ref: ...)`, or `[Auto • Stage 01: New Lead]`).
3. **Workflow Enrolled Count & Execution Logs:** Open `Automation → Workflows → THRiVE Coaching` -> click `Claim a Seat & Class Onboarding`, `Stripe Payment Automation`, `Thrive Coaching Landing Page Form`, or `Stage 01 — New Lead` -> **Execution Logs** to verify exact `Executed` / `Skipped` paths and email status.
4. **Team Notification Emails:** `Stripe Payment`, `Claim a Seat`, and `Waiver Signed` send internal email alerts to all users (`Gerard Jardin <gerard@soltheory.com>` and `Steve Huff <steve@soltheory.com>`).

### Per-Coupon Sponsor Tags & Post-Waiver Confirmation (`SOL THRiVE — Claim a Seat & Class Onboarding`)
Server normalization in [api/event.js](file:///Users/gerardrickjardin/Documents/Documents%20-%20Gerard%E2%80%99s%20Mac%20mini/SOL%20THRiVE/api/event.js) (`resolveCouponConfig`) canonicalizes variants (such as `ayers222`, `soullab`, `sollab`) into `Solab`, `Ayers22`, or `McBride` before forwarding to Vision Control. Inside `SOL THRiVE — Claim a Seat & Class Onboarding`, initial coupon enrollment (`coupon_sponsored_enrollment`) creates the `Marketing Pipeline → New Lead (won)` Opportunity, tags `waiver-pending` + sponsor tags (`coupon-solab`/`sponsor-steve-huff`, `coupon-ayers22`/`sponsor-jsun`, `coupon-mcbride`/`sponsor-jason-mcbride`, `coupon-other`), and notifies the team internally without sending any confirmation message yet. Once `thrive-waiver` arrives, the `Waiver Signed` branch removes `waiver-pending`, ensures the Opportunity exists in `New Lead (won)`, sends the matching Sponsor/Paid/Waiver confirmation Email & SMS, notifies the team, and sends the 5-minute Tech Setup email (`Email 2`):
- **`Solab` (`Steve Huff`):** Tags `coupon-solab`, `sponsor-steve-huff` + SOLab Initiatives welcome Email/SMS
- **`Ayers22` (`Jsun`):** Tags `coupon-ayers22`, `sponsor-jsun` + Jsun Ayers22 welcome Email/SMS
- **`McBride` (`Jason McBride`):** Tags `coupon-mcbride`, `sponsor-jason-mcbride` + Jason McBride Scholarship Email/SMS
- **`Other Coupon`:** Tag `coupon-other` + dynamic `{{inboundWebhookRequest.coupon_code}}` Email/SMS

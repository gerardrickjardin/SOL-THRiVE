const { verifyRequest, validateLeadPayload } = require('./_bot-shield');
const { mirrorToGoogleSheets } = require('./_sheets');

// Forwards funnel events (lead, vote, booking, payment) to Vision Control and Google Sheets.
// Vision Control's real API/webhook format isn't confirmed yet: adjust `forwardToVisionControl()` below once known.
const VISION_CONTROL_WEBHOOK_ROUTES = [
  {
    match: (p) => p.type === 'payment' || p.source === 'stripe-payment',
    envKey: 'VISION_CONTROL_PAYMENT_WEBHOOK_URL'
  },
  {
    match: (p) => ['lunch_and_learn_tue_thu', 'lunch-and-learn'].includes(p.source || p.event_source),
    envKey: 'VISION_CONTROL_LUNCH_WEBHOOK_URL'
  },
  {
    match: (p) => ['coupon_sponsored_enrollment', 'thrive-waiver'].includes(p.source || p.event_source),
    envKey: 'VISION_CONTROL_CLASS_WEBHOOK_URL'
  }
];

function resolveVisionControlWebhookUrl(payload = {}, env = process.env) {
  const matched = VISION_CONTROL_WEBHOOK_ROUTES.find((route) => route.match(payload));
  const targeted = matched ? env[matched.envKey] : '';
  return targeted || env.VISION_CONTROL_WEBHOOK_URL || '';
}

async function forwardToVisionControl(payload) {
  const url = resolveVisionControlWebhookUrl(payload);
  if (!url) {
    console.log('[funnel-event]', JSON.stringify(payload)); // fallback: visible in Vercel logs
    return;
  }
  const headers = { 'Content-Type': 'application/json' };
  if (process.env.VISION_CONTROL_API_KEY) headers.Authorization = `Bearer ${process.env.VISION_CONTROL_API_KEY}`;
  const r = await fetch(url, { method: 'POST', headers, body: JSON.stringify(payload) });
  if (!r.ok) throw new Error(`Vision Control responded ${r.status}`);
}

async function forward(payload) {
  const [visionResult, sheetsResult] = await Promise.allSettled([
    forwardToVisionControl(payload),
    mirrorToGoogleSheets(payload)
  ]);

  if (sheetsResult.status === 'rejected') {
    console.error('[sheets-mirror-error]', sheetsResult.reason?.message || sheetsResult.reason);
  }

  if (visionResult.status === 'rejected') {
    throw visionResult.reason;
  }
}

const COUPON_DEFINITIONS = [
  {
    code: 'Solab',
    aliases: ['solab', 'soullab', 'sollab'],
    attribution_owner: 'Steve Huff',
    attribution_initiative: "Steve Huff's Initiatives",
    default_org: 'SOLab / Steve Huff Initiatives'
  },
  {
    code: 'Ayers22',
    aliases: ['ayers22', 'ayers222'],
    attribution_owner: 'Jsun',
    attribution_initiative: 'Jsun',
    default_org: 'Jsun (Ayers22)'
  },
  {
    code: 'McBride',
    aliases: ['mcbride'],
    attribution_owner: 'Jason McBride',
    attribution_initiative: "Jason McBride's Scholarship Sign-Ups",
    default_org: 'McBride Impact'
  }
];

function normalizeCouponKey(raw) {
  return String(raw || '').trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

function resolveCouponConfig(raw) {
  const key = normalizeCouponKey(raw);
  if (!key) return null;
  return COUPON_DEFINITIONS.find(def => def.aliases.includes(key)) || null;
}

function sanitizeSignatureDataUrl(val) {
  if (typeof val !== 'string') return '';
  const trimmed = val.trim();
  if (!trimmed || trimmed.length > 90000) return '';
  return /^data:image\/png;base64,[A-Za-z0-9+/=]+$/.test(trimmed) ? trimmed : '';
}

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const { type, data, lead, ts } = req.body || {};
  if (!['lead', 'vote', 'booking', 'support', 'assessment'].includes(type)) {
    return res.status(400).json({ error: 'Bad event type' });
  }
  // 'payment' is intentionally NOT accepted from the browser; see stripe-webhook.js

  const needsFormShield = type === 'lead' || type === 'support';
  const guard = await verifyRequest(req, res, {
    bucket: type === 'assessment' ? 'assessment' : 'event',
    maxRequests: type === 'assessment' ? 20 : 12,
    windowMs: 10 * 60 * 1000,
    requireFormShield: needsFormShield
  });
  if (!guard.ok) return;

  if (type === 'lead' || type === 'support' || type === 'assessment') {
    const leadCheck = validateLeadPayload(req.body);
    if (!leadCheck.ok) return res.status(leadCheck.status).json({ error: leadCheck.error });
  }

  try {
    const l = lead || {};
    const d = data || {};
    const r = d.ratings || [];
    const eventSource = d.source || 'thrive-funnel';
    const rawCouponInput = String(d.coupon_code || '').trim();
    const couponConfig = resolveCouponConfig(rawCouponInput);
    let normalizedCoupon = rawCouponInput;
    let couponOwner = String(d.attribution_owner || d.coupon_owner || '').trim();
    let couponAttribution = String(d.attribution_initiative || d.coupon_attribution || '').trim();
    if (eventSource === 'coupon_sponsored_enrollment') {
      if (!couponConfig) {
        return res.status(400).json({ error: 'Invalid or unrecognized coupon code.' });
      }
      normalizedCoupon = couponConfig.code;
      couponOwner = couponConfig.attribution_owner;
      couponAttribution = couponConfig.attribution_initiative;
    } else if (couponConfig) {
      normalizedCoupon = couponConfig.code;
      couponOwner = couponOwner || couponConfig.attribution_owner;
      couponAttribution = couponAttribution || couponConfig.attribution_initiative;
    }
    const cleanSigUrl = sanitizeSignatureDataUrl(d.signature_data_url);
    const fullName = [l.fn, l.ln].filter(Boolean).join(' ');
    const resolvedSponsorOrg = d.sponsor_org || (couponConfig ? (l.org || couponConfig.default_org) : '');
    await forward({
      source: eventSource,
      event_source: eventSource,
      funnel_app: 'thrive-coaching',
      type,
      ts: ts || new Date().toISOString(),
      first_name: l.fn || '',
      last_name: l.ln || '',
      firstName: l.fn || '',
      lastName: l.ln || '',
      name: fullName,
      companyName: l.org || '',
      full_name: fullName,
      company_name: l.org || '',
      email: l.em || '',
      phone: l.ph || '',
      rating_between_session_engagement: r[0] ?? '',
      rating_client_ai_reality: r[1] ?? '',
      rating_ethical_ai_copilot: r[2] ?? '',
      vote: d.vote || '',
      booking_label: d.label || '',
      support_category: d.category || '',
      support_urgency: d.urgency || '',
      support_squad: d.squad || '',
      waiver_signed: Boolean(d.waiver_signed),
      waiver_accepted: Boolean(d.waiver_accepted),
      waiver_ref: d.confirmation_ref || '',
      agreement_version: d.agreement_version || '',
      funding_source: d.funding_source || '',
      sponsor_org: resolvedSponsorOrg,
      coupon_code: normalizedCoupon,
      coupon_entered: String(d.coupon_entered || rawCouponInput || '').trim(),
      coupon_owner: couponOwner,
      coupon_attribution: couponAttribution,
      attribution_owner: couponOwner,
      attribution_initiative: couponAttribution,
      amount_usd: d.amount_usd != null ? d.amount_usd : '',
      printed_name: d.printed_name || '',
      signed_date: d.signed_date || '',
      signature_mode: d.signature_mode || '',
      typed_signature: d.typed_signature || '',
      signature_data_url: cleanSigUrl,
      signature_png_included: Boolean(cleanSigUrl),
      sms_consent: Boolean(d.sms_consent),
      assessment_name: d.assessment_name || '',
      assessment_score: d.assessment_score != null ? d.assessment_score : '',
      completed_assessments: d.completed_assessments || '',
      message: d.message || '',
      data: d,
      lead,
    });
    res.status(200).json({ ok: true });
  } catch (e) {
    console.error(e);
    res.status(502).json({ error: 'Forwarding failed' });
  }
};

module.exports.forward = forward;
module.exports.resolveCouponConfig = resolveCouponConfig;
module.exports.resolveVisionControlWebhookUrl = resolveVisionControlWebhookUrl;

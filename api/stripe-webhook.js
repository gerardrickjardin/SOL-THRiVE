// Stripe webhook: verifies signature, enriches payer details, then forwards confirmed payments to Vision Control & Google Sheets.
const crypto = require('crypto');
const { forward } = require('./event');

function splitFullName(rawName) {
  const parts = String(rawName || '').trim().split(/\s+/).filter(Boolean);
  if (!parts.length) return { firstName: '', lastName: '' };
  return {
    firstName: parts[0],
    lastName: parts.slice(1).join(' ')
  };
}

async function fetchLatestChargeBilling(pi) {
  const key = process.env.STRIPE_SECRET_KEY;
  if (!key || !pi || !pi.latest_charge || typeof pi.latest_charge !== 'string') return {};
  try {
    const r = await fetch(`https://api.stripe.com/v1/charges/${encodeURIComponent(pi.latest_charge)}`, {
      headers: { Authorization: `Bearer ${key}` },
      signal: AbortSignal.timeout(5000)
    });
    if (!r.ok) return {};
    const ch = await r.json().catch(() => ({}));
    return ch.billing_details || {};
  } catch {
    return {};
  }
}

async function buildStripePaymentPayload(pi, options = {}) {
  const m = (pi && pi.metadata) || {};
  const embeddedBilling = (pi && pi.charges && pi.charges.data && pi.charges.data[0] && pi.charges.data[0].billing_details) || {};
  const needChargeLookup = (!m.email && !pi.receipt_email && !embeddedBilling.email) || (!m.first_name && !embeddedBilling.name);
  const fetchedBilling = needChargeLookup && !options.skipChargeLookup ? await fetchLatestChargeBilling(pi) : {};
  const billing = {
    name: embeddedBilling.name || fetchedBilling.name || (pi && pi.shipping && pi.shipping.name) || '',
    email: embeddedBilling.email || fetchedBilling.email || '',
    phone: embeddedBilling.phone || fetchedBilling.phone || ''
  };

  const split = splitFullName(billing.name);
  const firstName = String(m.first_name || split.firstName || '').trim();
  const lastName = String(m.last_name || split.lastName || '').trim();
  const fullName = [firstName, lastName].filter(Boolean).join(' ') || billing.name || '';
  const email = String(m.email || pi.receipt_email || billing.email || '').trim();
  const phone = String(m.phone || billing.phone || (pi && pi.shipping && pi.shipping.phone) || '').trim();
  const amountUsd = Number((pi && (pi.amount_received || pi.amount)) || 0) / 100;

  return {
    source: 'stripe-payment',
    event_source: 'stripe-payment',
    funnel_app: 'thrive-coaching',
    type: 'payment',
    ts: new Date().toISOString(),
    first_name: firstName,
    last_name: lastName,
    firstName,
    lastName,
    full_name: fullName,
    name: fullName,
    company_name: m.organization || '',
    companyName: m.organization || '',
    email,
    phone,
    amount_usd: amountUsd,
    funding_source: m.funding_source || 'Direct Self-Pay',
    waiver_accepted: m.waiver_accepted === 'true',
    sms_consent: m.sms_consent === 'true',
    payment_intent: (pi && pi.id) || '',
    stripe_description: (pi && pi.description) || '',
    data: {
      source: 'stripe-payment',
      paymentIntent: (pi && pi.id) || '',
      amount: (pi && (pi.amount_received || pi.amount)) || 0,
      amount_usd: amountUsd,
      currency: (pi && pi.currency) || 'usd',
      description: (pi && pi.description) || '',
      session_date: m.session_date || '',
      session_time: m.session_time || '',
      funding_source: m.funding_source || 'Direct Self-Pay',
      waiver_accepted: m.waiver_accepted === 'true',
      sms_consent: m.sms_consent === 'true'
    },
    lead: { fn: firstName, ln: lastName, org: m.organization || '', em: email, ph: phone }
  };
}

async function handler(req, res) {
  if (req.method !== 'POST') return res.status(405).end();
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) return res.status(500).end();

  const chunks = [];
  for await (const c of req) chunks.push(c);
  const raw = Buffer.concat(chunks);

  const sig = String(req.headers['stripe-signature'] || '');
  const parts = Object.fromEntries(sig.split(',').map((p) => p.split('=')));
  const expected = crypto.createHmac('sha256', secret).update(`${parts.t}.${raw}`).digest('hex');
  const ok = parts.v1 && parts.v1.length === expected.length &&
    crypto.timingSafeEqual(Buffer.from(parts.v1), Buffer.from(expected));
  if (!ok || Math.abs(Date.now() / 1000 - Number(parts.t)) > 300) return res.status(400).end();

  const event = JSON.parse(raw.toString('utf8'));
  if (event.type === 'payment_intent.succeeded') {
    const pi = event.data.object;
    try {
      const payload = await buildStripePaymentPayload(pi);
      await forward(payload);
    } catch (e) { console.error(e); return res.status(502).end(); }
  }
  res.status(200).json({ received: true });
}

module.exports = handler;
module.exports.config = { api: { bodyParser: false } };
module.exports.buildStripePaymentPayload = buildStripePaymentPayload;

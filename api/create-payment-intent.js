const { verifyRequest, validateLeadPayload } = require('./_bot-shield');

// Creates a Stripe PaymentIntent. Price is fixed server-side so it can't be tampered with.
const AMOUNT_CENTS = 100; // $1.00 Live Test Rate (restore to 50000 for $500.00 Founding Seat Rate)

module.exports = async (req, res) => {
  if (req.method !== 'POST') return res.status(405).json({ error: 'Method not allowed' });
  const guard = await verifyRequest(req, res, {
    bucket: 'checkout',
    maxRequests: 8,
    windowMs: 10 * 60 * 1000,
    requireFormShield: true
  });
  if (!guard.ok) return;

  const leadCheck = validateLeadPayload(req.body);
  if (!leadCheck.ok) return res.status(leadCheck.status).json({ error: leadCheck.error });

  const key = process.env.STRIPE_SECRET_KEY;
  if (!key) return res.status(500).json({ error: 'Payments are not configured yet.' });

  const { lead = {}, booking = {}, consent = {} } = req.body || {};
  const params = new URLSearchParams({
    amount: String(AMOUNT_CENTS),
    currency: 'usd',
    'automatic_payment_methods[enabled]': 'true',
    description: '5 to THRiVE Practitioner Lab — Founding Seat',
    receipt_email: lead.em || '',
    'metadata[first_name]': lead.fn || '',
    'metadata[last_name]': lead.ln || '',
    'metadata[organization]': lead.org || '',
    'metadata[email]': lead.em || '',
    'metadata[phone]': lead.ph || '',
    'metadata[session_date]': booking.date || '',
    'metadata[session_time]': booking.time || '',
    'metadata[funding_source]': 'Direct Self-Pay',
    'metadata[waiver_accepted]': consent.waiverAccepted ? 'true' : 'false',
    'metadata[sms_consent]': consent.smsConsent ? 'true' : 'false',
  });
  if (!lead.em) params.delete('receipt_email');

  try {
    const r = await fetch('https://api.stripe.com/v1/payment_intents', {
      method: 'POST',
      headers: { Authorization: `Bearer ${key}`, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: params,
    });
    const j = await r.json();
    if (!r.ok) return res.status(502).json({ error: (j.error && j.error.message) || 'Stripe error' });
    res.status(200).json({ clientSecret: j.client_secret });
  } catch (e) {
    res.status(502).json({ error: 'Could not reach Stripe.' });
  }
};

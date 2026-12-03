const crypto = require('crypto');

const DEFAULT_SPREADSHEET_ID = '1OBsvT9R6j0mfQx-N9O29xeJjSmJ60wByd_t2GMWgx0U';

const SHEETS_TABS = Object.freeze({
  LUNCH_LEARN: 'Lunch & Learn',
  COHORT_COUPONS: 'Cohort & Coupons',
  ALL_LEADS: 'All Inquiries & Leads'
});

const TAB_HEADERS = Object.freeze({
  [SHEETS_TABS.LUNCH_LEARN]: [
    'Timestamp (MT)',
    'Event Type',
    'First Name',
    'Last Name',
    'Email',
    'Phone',
    'Session / Label',
    'Google Meet Link',
    'Source Tag'
  ],
  [SHEETS_TABS.COHORT_COUPONS]: [
    'Timestamp (MT)',
    'Event Type',
    'First Name',
    'Last Name',
    'Email',
    'Phone',
    'Organization',
    'Funding Source',
    'Coupon Code',
    'Attribution Owner',
    'Amount (USD)',
    'Waiver Signed',
    'Source Tag'
  ],
  [SHEETS_TABS.ALL_LEADS]: [
    'Timestamp (MT)',
    'Event Type',
    'First Name',
    'Last Name',
    'Email',
    'Phone',
    'Organization / Label',
    'Message / Notes',
    'SMS Consent',
    'Source Tag'
  ]
});

let cachedServiceToken = { accessToken: '', expiresAtMs: 0, clientEmail: '' };

function formatMountainTime(isoOrDate) {
  const date = isoOrDate ? new Date(isoOrDate) : new Date();
  if (Number.isNaN(date.getTime())) return String(isoOrDate || '');
  try {
    return new Intl.DateTimeFormat('en-US', {
      timeZone: 'America/Denver',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: true
    }).format(date);
  } catch {
    return date.toISOString();
  }
}

function asCellString(val) {
  if (val === null || val === undefined) return '';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  return String(val).trim();
}

function extractLeadFields(payload = {}) {
  const lead = payload.lead && typeof payload.lead === 'object' ? payload.lead : {};
  const data = payload.data && typeof payload.data === 'object' ? payload.data : {};
  const sourceTag = asCellString(payload.source || payload.event_source || data.source || payload.type || 'funnel');
  const label = asCellString(payload.booking_label || data.label || '');
  const fullName = asCellString(payload.full_name || payload.name || '');

  let firstName = asCellString(payload.first_name || payload.firstName || lead.fn || lead.firstName || '');
  let lastName = asCellString(payload.last_name || payload.lastName || lead.ln || lead.lastName || '');
  if (!firstName && fullName) {
    const parts = fullName.split(/\s+/);
    firstName = parts[0] || '';
    if (!lastName && parts.length > 1) lastName = parts.slice(1).join(' ');
  }

  return {
    timestampMt: formatMountainTime(payload.ts),
    eventType: asCellString(payload.type || 'lead'),
    firstName,
    lastName,
    email: asCellString(payload.email || lead.em || lead.email || ''),
    phone: asCellString(payload.phone || lead.ph || lead.phone || ''),
    organization: asCellString(payload.company_name || payload.companyName || lead.org || ''),
    label,
    meetUrl: asCellString(data.meet_url || ''),
    message: asCellString(payload.message || data.message || ''),
    fundingSource: asCellString(payload.funding_source || ''),
    couponCode: asCellString(payload.coupon_code || payload.coupon_entered || ''),
    attributionOwner: asCellString(payload.coupon_owner || payload.attribution_owner || payload.sponsor_org || ''),
    amountUsd: payload.amount_usd !== null && payload.amount_usd !== undefined && payload.amount_usd !== ''
      ? String(payload.amount_usd)
      : '',
    waiverSigned: payload.waiver_signed || payload.waiver_accepted ? 'Yes' : 'No',
    smsConsent: payload.sms_consent === undefined ? '' : (payload.sms_consent ? 'Yes' : 'No'),
    sourceTag
  };
}

function resolveSheetTab(payload = {}) {
  const fields = extractLeadFields(payload);
  const src = fields.sourceTag.toLowerCase();
  const lbl = fields.label.toLowerCase();
  const type = fields.eventType.toLowerCase();

  if (
    src === 'lunch_and_learn_tue_thu' ||
    src === 'lunch-and-learn' ||
    /lunch\s*(&|and)\s*learn/i.test(src) ||
    /lunch\s*(&|and)\s*learn/i.test(lbl)
  ) {
    return SHEETS_TABS.LUNCH_LEARN;
  }

  if (
    fields.couponCode ||
    fields.fundingSource ||
    fields.waiverSigned === 'Yes' ||
    (fields.amountUsd !== '' && Number(fields.amountUsd) > 0) ||
    ['payment', 'waiver_signed', 'coupon_applied', 'booking'].includes(type) ||
    /cohort|founding|pilot|coupon|checkout|stripe/i.test(src)
  ) {
    return SHEETS_TABS.COHORT_COUPONS;
  }

  return SHEETS_TABS.ALL_LEADS;
}

/**
 * Converts any THRiVE funnel event payload into a `{ tabName, values, rowObject }` record.
 */
function buildSheetRow(payload = {}) {
  const tabName = resolveSheetTab(payload);
  const f = extractLeadFields(payload);

  const valuesByTab = {
    [SHEETS_TABS.LUNCH_LEARN]: [
      f.timestampMt,
      f.eventType,
      f.firstName,
      f.lastName,
      f.email,
      f.phone,
      f.label || '5 to THRiVE Lunch & Learn',
      f.meetUrl,
      f.sourceTag
    ],
    [SHEETS_TABS.COHORT_COUPONS]: [
      f.timestampMt,
      f.eventType,
      f.firstName,
      f.lastName,
      f.email,
      f.phone,
      f.organization,
      f.fundingSource,
      f.couponCode,
      f.attributionOwner,
      f.amountUsd,
      f.waiverSigned,
      f.sourceTag
    ],
    [SHEETS_TABS.ALL_LEADS]: [
      f.timestampMt,
      f.eventType,
      f.firstName,
      f.lastName,
      f.email,
      f.phone,
      f.organization || f.label,
      f.message,
      f.smsConsent,
      f.sourceTag
    ]
  };

  const values = valuesByTab[tabName];
  const headers = TAB_HEADERS[tabName];
  const rowObject = {};
  headers.forEach((h, i) => {
    rowObject[h] = values[i] ?? '';
  });

  return { tabName, headers, values, rowObject };
}

function base64UrlEncode(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

function createServiceAccountJwt(serviceAccount) {
  const nowSec = Math.floor(Date.now() / 1000);
  const header = base64UrlEncode(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64UrlEncode(JSON.stringify({
    iss: serviceAccount.client_email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: serviceAccount.token_uri || 'https://oauth2.googleapis.com/token',
    iat: nowSec,
    exp: nowSec + 3600
  }));
  const unsigned = `${header}.${claim}`;
  const signature = crypto
    .createSign('RSA-SHA256')
    .update(unsigned)
    .end()
    .sign(serviceAccount.private_key)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
  return `${unsigned}.${signature}`;
}

async function getServiceAccountAccessToken(serviceAccount, fetchImpl = fetch) {
  const now = Date.now();
  if (
    cachedServiceToken.accessToken &&
    cachedServiceToken.clientEmail === serviceAccount.client_email &&
    cachedServiceToken.expiresAtMs - 60000 > now
  ) {
    return cachedServiceToken.accessToken;
  }

  const assertion = createServiceAccountJwt(serviceAccount);
  const tokenUrl = serviceAccount.token_uri || 'https://oauth2.googleapis.com/token';
  const body = new URLSearchParams({
    grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
    assertion
  }).toString();

  const res = await fetchImpl(tokenUrl, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(8000)
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok || !json.access_token) {
    throw new Error(`Google OAuth token exchange failed (${res.status}): ${json.error_description || json.error || 'unknown'}`);
  }

  cachedServiceToken = {
    accessToken: json.access_token,
    expiresAtMs: now + (Number(json.expires_in) || 3600) * 1000,
    clientEmail: serviceAccount.client_email
  };
  return json.access_token;
}

async function appendViaServiceAccount({ serviceAccountJson, spreadsheetId, tabName, values, fetchImpl = fetch }) {
  const parsed = typeof serviceAccountJson === 'string' ? JSON.parse(serviceAccountJson) : serviceAccountJson;
  if (!parsed || !parsed.client_email || !parsed.private_key) {
    throw new Error('GOOGLE_SERVICE_ACCOUNT_JSON is missing client_email or private_key');
  }
  const accessToken = await getServiceAccountAccessToken(parsed, fetchImpl);
  const range = `'${tabName.replace(/'/g, "''")}'!A1`;
  const endpoint = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(range)}:append?valueInputOption=USER_ENTERED&insertDataOption=INSERT_ROWS`;

  const res = await fetchImpl(endpoint, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ majorDimension: 'ROWS', values: [values] }),
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Sheets API append failed (${res.status}): ${errText.slice(0, 200)}`);
  }
  return { ok: true, mode: 'service_account', tabName };
}

async function postToAppsScriptWebhook({ url, secret, spreadsheetId, tabName, values, rowObject, payload, fetchImpl = fetch }) {
  const body = {
    spreadsheetId,
    tabName,
    values,
    rowObject,
    ts: payload?.ts || new Date().toISOString()
  };
  if (secret) body.secret = secret;

  const res = await fetchImpl(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(8000)
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => '');
    throw new Error(`Google Sheets webhook responded ${res.status}: ${errText.slice(0, 200)}`);
  }
  return { ok: true, mode: 'apps_script_webhook', tabName };
}

/**
 * Mirrors an incoming THRiVE funnel event into the configured Google Sheet.
 * Supports GOOGLE_SHEETS_WEBHOOK_URL (Apps Script Web App) or
 * GOOGLE_SERVICE_ACCOUNT_JSON + GOOGLE_SHEETS_SPREADSHEET_ID.
 */
async function mirrorToGoogleSheets(payload, options = {}) {
  const env = options.env || process.env;
  const fetchImpl = options.fetchImpl || fetch;
  const spreadsheetId = env.GOOGLE_SHEETS_SPREADSHEET_ID || DEFAULT_SPREADSHEET_ID;
  const { tabName, values, rowObject } = buildSheetRow(payload);

  const webhookUrl = (env.GOOGLE_SHEETS_WEBHOOK_URL || '').trim();
  if (webhookUrl) {
    return postToAppsScriptWebhook({
      url: webhookUrl,
      secret: (env.GOOGLE_SHEETS_WEBHOOK_SECRET || '').trim(),
      spreadsheetId,
      tabName,
      values,
      rowObject,
      payload,
      fetchImpl
    });
  }

  const serviceAccountJson = (env.GOOGLE_SERVICE_ACCOUNT_JSON || '').trim();
  if (serviceAccountJson) {
    return appendViaServiceAccount({
      serviceAccountJson,
      spreadsheetId,
      tabName,
      values,
      fetchImpl
    });
  }

  return { ok: true, skipped: true, reason: 'unconfigured', tabName };
}

module.exports = {
  DEFAULT_SPREADSHEET_ID,
  SHEETS_TABS,
  TAB_HEADERS,
  buildSheetRow,
  createServiceAccountJwt,
  extractLeadFields,
  formatMountainTime,
  mirrorToGoogleSheets,
  resolveSheetTab
};

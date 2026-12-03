/**
 * THRiVE Coaching — Google Sheets Live Registration Webhook
 *
 * Setup (takes ~60 seconds inside the tracker Google Sheet):
 * 1. Open "THRiVE Coaching — Registrations & Leads Tracker" in Google Sheets.
 * 2. Click Extensions -> Apps Script.
 * 3. Paste this entire file into Code.gs (replacing any default code) and Save.
 * 4. Optional security token: in Project Settings -> Script Properties, add
 *    key `WEBHOOK_SECRET` matching your Vercel env var `GOOGLE_SHEETS_WEBHOOK_SECRET`.
 * 5. Click Deploy -> New deployment -> Select type: Web app
 *    - Execute as: Me (soltheory01@gmail.com)
 *    - Who has access: Anyone
 * 6. Copy the Web App URL (ends in /exec) and set it in Vercel as:
 *    `GOOGLE_SHEETS_WEBHOOK_URL`
 */

var ALLOWED_TABS = {
  'Lunch & Learn': [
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
  'Cohort & Coupons': [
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
  'All Inquiries & Leads': [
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
};

function jsonResponse(payload) {
  return ContentService
    .createTextOutput(JSON.stringify(payload))
    .setMimeType(ContentService.MimeType.JSON);
}

function getOrCreateTab(ss, tabName) {
  var sheet = ss.getSheetByName(tabName);
  if (sheet) return sheet;

  sheet = ss.insertSheet(tabName);
  var headers = ALLOWED_TABS[tabName];
  if (headers && headers.length) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]);
    sheet.setFrozenRows(1);
    sheet.getRange(1, 1, 1, headers.length)
      .setFontWeight('bold')
      .setBackground('#1E1D1B')
      .setFontColor('#FAF4E6');
  }
  return sheet;
}

function doGet() {
  return jsonResponse({ ok: true, service: 'thrive-sheets-webhook' });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var raw = e && e.postData && e.postData.contents ? e.postData.contents : '{}';
    var data = JSON.parse(raw);

    var expectedSecret = PropertiesService.getScriptProperties().getProperty('WEBHOOK_SECRET');
    if (expectedSecret && data.secret !== expectedSecret) {
      return jsonResponse({ ok: false, error: 'Unauthorized' });
    }

    var tabName = ALLOWED_TABS[data.tabName] ? data.tabName : 'All Inquiries & Leads';
    var values = Array.isArray(data.values) ? data.values : [];
    if (!values.length) {
      return jsonResponse({ ok: false, error: 'Empty row values' });
    }

    var ss = data.spreadsheetId
      ? SpreadsheetApp.openById(data.spreadsheetId)
      : SpreadsheetApp.getActiveSpreadsheet();
    var sheet = getOrCreateTab(ss, tabName);
    sheet.appendRow(values);

    return jsonResponse({ ok: true, tabName: tabName, row: sheet.getLastRow() });
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  } finally {
    lock.releaseLock();
  }
}

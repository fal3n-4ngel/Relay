/**
 * Google Apps Script bridge for relay.
 *
 * Expected Row 1 headers (case-insensitive, any order):
 *   timestamp | event_type | title | message | url | severity | source | status
 *
 * Script Properties (Project Settings -> Script Properties):
 *   RELAY_URL    = https://your-relay.vercel.app/events
 *   RELAY_SECRET = your shared RELAY_SECRET
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('Relay')
    .addItem('Send Pending Rows', 'processPendingRows')
    .addItem('Retry Failed Rows', 'retryFailedRows')
    .addItem('Test Connection', 'testRelayConnection')
    .addToUi();
}

function testRelayConnection() {
  const props = PropertiesService.getScriptProperties();
  const relayUrl = props.getProperty('RELAY_URL');
  if (!relayUrl) {
    SpreadsheetApp.getUi().alert('Missing RELAY_URL in Script Properties.');
    return;
  }

  const healthUrl = relayUrl.replace(/\/events\/?$/, '/health');
  const res = UrlFetchApp.fetch(healthUrl, { muteHttpExceptions: true });
  SpreadsheetApp.getUi().alert('HTTP ' + res.getResponseCode() + '\n\n' + res.getContentText());
}

function retryFailedRows() {
  const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
  const data = sheet.getDataRange().getValues();
  if (data.length < 2) return;

  const headers = data[0].map((h) => String(h).trim().toLowerCase());
  const statusIdx = headers.indexOf('status');
  if (statusIdx === -1) {
    throw new Error('Sheet must have a "status" column.');
  }

  for (let r = 1; r < data.length; r++) {
    const rawStatus = String(data[r][statusIdx] ?? '').trim().toUpperCase();
    if (rawStatus.startsWith('ERROR')) {
      sheet.getRange(r + 1, statusIdx + 1).setValue('PENDING');
    }
  }

  processPendingRows();
}

function processPendingRows() {
  const lock = LockService.getScriptLock();
  if (!lock.tryLock(10000)) {
    Logger.log('Skipped: another relay run is in progress.');
    return;
  }

  try {
    const props = PropertiesService.getScriptProperties();
    const relayUrl = props.getProperty('RELAY_URL');
    const relaySecret = props.getProperty('RELAY_SECRET');

    if (!relayUrl || !relaySecret) {
      throw new Error('Missing RELAY_URL or RELAY_SECRET in Script Properties.');
    }

    const sheet = SpreadsheetApp.getActiveSpreadsheet().getActiveSheet();
    const data = sheet.getDataRange().getValues();
    if (data.length < 2) return;

    const headers = data[0].map((h) => String(h).trim().toLowerCase());
    const statusIdx = headers.indexOf('status');
    const tsIdx = headers.indexOf('timestamp');

    if (statusIdx === -1) {
      throw new Error('Sheet must have a "status" column.');
    }

    for (let r = 1; r < data.length; r++) {
      const row = data[r];
      const rawStatus = String(row[statusIdx] ?? '').trim().toUpperCase();

      if (rawStatus !== '' && rawStatus !== 'PENDING') {
        continue;
      }

      const record = {};
      headers.forEach((key, idx) => {
        if (key && key !== 'status' && row[idx] !== '' && row[idx] !== null && row[idx] !== undefined) {
          record[key] = row[idx];
        }
      });

      const eventType = String(record.event_type || 'alert').trim();
      delete record.event_type;

      // Skip completely empty rows
      if (!record.title && !record.message && !record.items && !record.sections) {
        continue;
      }

      const rowNum = r + 1;
      if (!record.idempotencyKey) {
        const keySuffix = String(record.timestamp || record.title || '').replace(/[^a-zA-Z0-9_-]/g, '_').slice(0, 40);
        const contentLen = String(record.sections || record.items || record.message || '').length;
        record.idempotencyKey = 'sheet-' + sheet.getSheetId() + '-r' + rowNum + '-' + keySuffix + '-' + contentLen;
      }

      try {
        const res = UrlFetchApp.fetch(relayUrl, {
          method: 'post',
          contentType: 'application/json',
          headers: {
            'x-relay-secret': relaySecret,
          },
          payload: JSON.stringify({
            event_type: eventType,
            payload: record,
          }),
          muteHttpExceptions: true,
        });

        const code = res.getResponseCode();
        let resBody = {};
        try {
          resBody = JSON.parse(res.getContentText() || '{}');
        } catch (_) {}

        if (code >= 200 && code < 300) {
          sheet.getRange(rowNum, statusIdx + 1).setValue(resBody.skipped ? 'SKIPPED' : 'SENT');
          if (tsIdx !== -1 && !row[tsIdx]) {
            sheet.getRange(rowNum, tsIdx + 1).setValue(new Date().toISOString());
          }
        } else {
          sheet.getRange(rowNum, statusIdx + 1).setValue('ERROR ' + code + ': ' + res.getContentText().slice(0, 120));
        }

        // Respect Resend's 2 req/sec rate limit when multiple rows are queued together
        Utilities.sleep(600);
      } catch (err) {
        sheet.getRange(rowNum, statusIdx + 1).setValue('ERROR: ' + String(err.message || err).slice(0, 120));
      }
    }
  } finally {
    lock.releaseLock();
  }
}

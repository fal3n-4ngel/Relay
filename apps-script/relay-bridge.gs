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
    .addToUi();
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
      if (!record.title && !record.message) {
        continue;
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
        const rowNum = r + 1;

        if (code >= 200 && code < 300) {
          sheet.getRange(rowNum, statusIdx + 1).setValue('SENT');
          if (tsIdx !== -1 && !row[tsIdx]) {
            sheet.getRange(rowNum, tsIdx + 1).setValue(new Date().toISOString());
          }
        } else {
          sheet.getRange(rowNum, statusIdx + 1).setValue('ERROR ' + code + ': ' + res.getContentText().slice(0, 120));
        }
      } catch (err) {
        sheet.getRange(r + 1, statusIdx + 1).setValue('ERROR: ' + String(err.message || err).slice(0, 120));
      }
    }
  } finally {
    lock.releaseLock();
  }
}

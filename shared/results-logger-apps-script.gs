/*
 * We Talk — student results receiver (Google Apps Script Web App).
 *
 * WHAT THIS DOES
 * Every time a student answers a quiz question on any "We Talk" lesson
 * page, the page sends that answer here. This script:
 *   1. Appends a row to a Google Sheet (auto-created on first run, called
 *      "We Talk — Результаты студентов", living in your own Google Drive).
 *   2. Emails you (the account that deployed this script) about that one
 *      answer.
 *
 * ONE-TIME SETUP
 *   1. Go to https://script.google.com/ and click "New project".
 *   2. Delete any placeholder code in the editor, paste this whole file in.
 *   3. Click "Deploy" → "New deployment".
 *      - Click the gear icon next to "Select type" → choose "Web app".
 *      - Description: anything, e.g. "We Talk results".
 *      - Execute as: "Me".
 *      - Who has access: "Anyone".
 *   4. Click "Deploy". The first time, Google will ask you to authorize the
 *      script (it needs permission to create a sheet and send email from
 *      your account) — click through "Advanced" → "Go to ... (unsafe)" if
 *      you see a warning screen; this warning appears only because the
 *      script isn't published in the Play Store, it's completely normal
 *      for a personal script you wrote yourself.
 *   5. Copy the "Web app URL" it gives you (ends in /exec).
 *   6. Send that URL back — it gets pasted into shared/results-logger.js
 *      once, and every lesson page starts working automatically.
 *
 * You never need to touch this file again unless you want to change what
 * gets logged or emailed.
 */

function doPost(e) {
  try {
    var data = JSON.parse(e.postData.contents);
    var sheet = getOrCreateSheet_(data.name || 'Без имени');

    var correctText = data.correct === true ? 'верно' : (data.correct === false ? 'неверно' : '');

    sheet.appendRow([
      new Date(),
      data.lesson || '',
      data.name || '',
      data.kind || '',
      data.phrase || '',
      data.chosen || '',
      data.answer || '',
      correctText,
      data.page || ''
    ]);

    var subject = '📝 ' + (data.name || 'Студент') + ' — ' + (data.lesson || 'урок') +
      (data.correct === true ? ' ✅' : (data.correct === false ? ' ❌' : ''));

    var body =
      'Урок: ' + (data.lesson || '') + '\n' +
      'Студент: ' + (data.name || '') + '\n' +
      (data.kind ? 'Упражнение: ' + data.kind + '\n' : '') +
      'Вопрос: ' + (data.phrase || '') + '\n' +
      'Ответила: ' + (data.chosen || '') + '\n' +
      'Правильный ответ: ' + (data.answer || '') + '\n' +
      'Результат: ' + (correctText || '—') + '\n' +
      'Время (МСК): ' + Utilities.formatDate(new Date(), 'Europe/Moscow', 'dd.MM.yyyy HH:mm:ss');

    MailApp.sendEmail(Session.getActiveUser().getEmail(), subject, body);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function getOrCreateFolder_() {
  var props = PropertiesService.getScriptProperties();
  var folderId = props.getProperty('RESULTS_FOLDER_ID');
  var folder = null;
  if (folderId) {
    try { folder = DriveApp.getFolderById(folderId); } catch (e) { folder = null; }
  }
  if (!folder) {
    folder = DriveApp.createFolder('We Talk — Результаты студентов');
    props.setProperty('RESULTS_FOLDER_ID', folder.getId());
  }
  return folder;
}

function getOrCreateSheet_(studentName) {
  // Several quiz answers can arrive within the same second (a student
  // clicking through questions quickly). Without a lock, two concurrent
  // executions can both see "no sheet yet" and each create their own —
  // leaving empty duplicate spreadsheets. The lock forces one execution
  // at a time through the create-or-reuse check below.
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var props = PropertiesService.getScriptProperties();
    var key = 'SHEET_ID__' + studentName;
    var ssId = props.getProperty(key);
    var ss = null;

    if (ssId) {
      try { ss = SpreadsheetApp.openById(ssId); } catch (e) { ss = null; }
    }

    if (!ss) {
      ss = SpreadsheetApp.create('We Talk — ' + studentName);
      var file = DriveApp.getFileById(ss.getId());
      var folder = getOrCreateFolder_();
      folder.addFile(file);
      DriveApp.getRootFolder().removeFile(file);
      props.setProperty(key, ss.getId());

      var first = ss.getSheets()[0];
      first.setName('Ответы');
      first.appendRow(['Время', 'Урок', 'Студент', 'Упражнение', 'Вопрос', 'Ответ студента', 'Правильный ответ', 'Результат', 'Страница']);
      first.setFrozenRows(1);
      first.autoResizeColumns(1, 9);
    }

    return ss.getSheetByName('Ответы') || ss.getSheets()[0];
  } finally {
    lock.releaseLock();
  }
}

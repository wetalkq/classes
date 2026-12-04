/*
 * We Talk — student results receiver (Google Apps Script Web App).
 *
 * WHAT THIS DOES
 * Every time a student answers a quiz question on any "We Talk" lesson
 * page, the page sends that answer here. This script:
 *   1. Commits that answer straight into the wetalkq/results GitHub repo
 *      (one JSON file per student per lesson, auto-created the first time
 *      each one is seen — no Google Sheet, no Google Drive involved).
 *   2. Emails you (the account that deployed this script) about that one
 *      answer.
 *
 * ONE-TIME SETUP (Script Properties)
 *   Project Settings (gear icon) → Script Properties → Add script property:
 *     GITHUB_TOKEN = <a fine-grained GitHub token, Contents: Read & write,
 *                      scoped to the wetalkq/results repo only>
 *
 * You never need to touch this file again unless you want to change what
 * gets logged or emailed.
 */

var GITHUB_OWNER = 'wetalkq';
var GITHUB_REPO = 'results';
var GITHUB_BRANCH = 'main';

function doPost(e) {
  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    var data = JSON.parse(e.postData.contents);
    var studentName = data.name || 'Без имени';
    var lessonName = data.lesson || 'Без названия';

    var correctText = data.correct === true ? 'верно' : (data.correct === false ? 'неверно' : '');

    var record = {
      time: Utilities.formatDate(new Date(), 'Europe/Moscow', 'dd.MM.yyyy HH:mm:ss'),
      lesson: lessonName,
      name: studentName,
      kind: data.kind || '',
      phrase: data.phrase || '',
      chosen: data.chosen || '',
      answer: data.answer || '',
      correct: correctText,
      page: data.page || ''
    };

    appendResult_(studentName, lessonName, record);
    updateIndex_(studentName, lessonName);

    var subject = '📝 ' + studentName + ' — ' + lessonName +
      (data.correct === true ? ' ✅' : (data.correct === false ? ' ❌' : ''));

    var body =
      'Урок: ' + lessonName + '\n' +
      'Студент: ' + studentName + '\n' +
      (data.kind ? 'Упражнение: ' + data.kind + '\n' : '') +
      'Вопрос: ' + (data.phrase || '') + '\n' +
      'Ответила: ' + (data.chosen || '') + '\n' +
      'Правильный ответ: ' + (data.answer || '') + '\n' +
      'Результат: ' + (correctText || '—') + '\n' +
      'Время (МСК): ' + record.time;

    MailApp.sendEmail(Session.getActiveUser().getEmail(), subject, body);

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true }))
      .setMimeType(ContentService.MimeType.JSON);
  } catch (err) {
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: String(err) }))
      .setMimeType(ContentService.MimeType.JSON);
  } finally {
    lock.releaseLock();
  }
}

/* ---------- helpers ---------- */

function sanitizePathPart_(s) {
  // Keep names human-readable (Cyrillic etc. untouched) but safe as a
  // file/folder name. Must match sanitizePathPart() in results/index.html.
  var cleaned = String(s)
    .trim()
    .replace(/[\\\/:*?"<>|]/g, '_')
    .replace(/\s+/g, ' ')
    .slice(0, 100);
  return cleaned || 'Без имени';
}

function githubToken_() {
  var token = PropertiesService.getScriptProperties().getProperty('GITHUB_TOKEN');
  if (!token) throw new Error('GITHUB_TOKEN не задан в Script Properties');
  return token;
}

function githubGetFile_(path) {
  var url = 'https://api.github.com/repos/' + GITHUB_OWNER + '/' + GITHUB_REPO +
    '/contents/' + encodeURI(path) + '?ref=' + GITHUB_BRANCH;
  var resp = UrlFetchApp.fetch(url, {
    method: 'get',
    headers: {
      Authorization: 'Bearer ' + githubToken_(),
      Accept: 'application/vnd.github+json'
    },
    muteHttpExceptions: true
  });
  var code = resp.getResponseCode();
  if (code === 200) {
    var json = JSON.parse(resp.getContentText());
    var bytes = Utilities.base64Decode(json.content.replace(/\n/g, ''));
    var text = Utilities.newBlob(bytes).getDataAsString('UTF-8');
    return { sha: json.sha, data: JSON.parse(text) };
  }
  if (code === 404) {
    return { sha: null, data: null };
  }
  throw new Error('GitHub GET ' + path + ' failed: ' + code + ' ' + resp.getContentText());
}

function githubPutFile_(path, dataObj, sha, message) {
  var url = 'https://api.github.com/repos/' + GITHUB_OWNER + '/' + GITHUB_REPO +
    '/contents/' + encodeURI(path);
  var body = {
    message: message,
    content: Utilities.base64Encode(JSON.stringify(dataObj, null, 2), Utilities.Charset.UTF_8),
    branch: GITHUB_BRANCH
  };
  if (sha) body.sha = sha;

  var resp = UrlFetchApp.fetch(url, {
    method: 'put',
    contentType: 'application/json',
    headers: {
      Authorization: 'Bearer ' + githubToken_(),
      Accept: 'application/vnd.github+json'
    },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  var code = resp.getResponseCode();
  if (code !== 200 && code !== 201) {
    throw new Error('GitHub PUT ' + path + ' failed: ' + code + ' ' + resp.getContentText());
  }
}

function appendResult_(studentName, lessonName, record) {
  var student = sanitizePathPart_(studentName);
  var lesson = sanitizePathPart_(lessonName);
  var path = 'results/' + student + '/' + lesson + '.json';

  var existing = githubGetFile_(path);
  var list = existing.data || [];
  list.push(record);

  githubPutFile_(path, list, existing.sha, 'Add answer: ' + studentName + ' — ' + lessonName);
}

function updateIndex_(studentName, lessonName) {
  var path = 'results/index.json';
  var existing = githubGetFile_(path);
  var index = existing.data || {};

  if (!index[studentName]) index[studentName] = [];
  if (index[studentName].indexOf(lessonName) === -1) {
    index[studentName].push(lessonName);
    githubPutFile_(path, index, existing.sha, 'Update index: ' + studentName + ' — ' + lessonName);
  }
}

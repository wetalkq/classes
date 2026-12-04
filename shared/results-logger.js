/*
 * We Talk — universal student-results logger.
 *
 * Include this file in any lesson page BEFORE the page's own <script> block:
 *   <script src="shared/results-logger.js"></script>
 *
 * It exposes window.logStudentResult(payload), which the lesson's own
 * reportActivity() function calls once per quiz answer. Every call is sent
 * to a single Google Apps Script Web App (set up once in Дина's own Google
 * account), which appends a row to a Google Sheet and emails her about that
 * one answer. This file needs no per-lesson edits — the lesson identifies
 * itself automatically via document.title.
 *
 * ONE-TIME SETUP (done once, not per lesson):
 *   1. Deploy the companion Apps Script (see results-logger-apps-script.gs
 *      in this same folder) as a Web App.
 *   2. Paste the resulting URL below, replacing the placeholder.
 */

window.WT_RESULTS_ENDPOINT = 'https://script.google.com/macros/s/AKfycbwByEOdSPguZ-zcSoMjC-1P_htfNM7nTpw2jb_5-f-du8qY0E1vTXmb2DVmAGkdD0it/exec';

/*
 * window.wtGetStudentName() — resolves a stable name for the person viewing
 * the page, so every lesson she opens logs into the SAME personal Google
 * Sheet (one sheet per student name, created automatically server-side).
 *
 * Priority:
 *   1. ?name=... in the URL (teacher can still hand out a named link)
 *   2. a name already saved on this device (localStorage) — asked once
 *   3. otherwise: ask once via a prompt, then remember it for next time
 *
 * Teacher view (?teacher=1) always returns teacherName and never prompts.
 */
window.wtGetStudentName = function (teacherName) {
  try {
    var params = new URLSearchParams(location.search);
    if (params.get('teacher') === '1') return teacherName || 'Дина';

    var fromUrl = params.get('name');
    if (fromUrl && fromUrl.trim()) {
      localStorage.setItem('wt_student_name', fromUrl.trim());
      return fromUrl.trim();
    }

    var saved = localStorage.getItem('wt_student_name');
    if (saved && saved.trim()) return saved.trim();

    var entered = prompt('Как тебя зовут? (чтобы твои ответы сохранялись в твою личную табличку)');
    if (entered && entered.trim()) {
      localStorage.setItem('wt_student_name', entered.trim());
      return entered.trim();
    }
    return 'Без имени';
  } catch (e) {
    return 'Без имени';
  }
};

window.logStudentResult = function (payload) {
  var endpoint = window.WT_RESULTS_ENDPOINT;
  if (!endpoint || endpoint.indexOf('PASTE_') === 0) return; // not configured yet — silently skip
  try {
    var body = Object.assign(
      { lesson: document.title || location.pathname, page: location.pathname },
      payload
    );
    fetch(endpoint, {
      method: 'POST',
      // text/plain avoids a CORS preflight; Apps Script still reads the
      // raw JSON string from e.postData.contents regardless of this header.
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify(body)
    }).catch(function () {});
  } catch (e) {}
};

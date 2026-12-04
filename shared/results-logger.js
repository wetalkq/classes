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
 * window.wtGetStudentName(teacherName) — resolves a stable name for the
 * person viewing the page SYNCHRONOUSLY whenever possible (teacher view,
 * ?name= in the URL, or a name already saved on this device), so every
 * lesson she opens logs into the SAME personal result store.
 *
 * On a brand-new device with no saved name yet, this returns a placeholder
 * ('Без имени') AND immediately shows an on-page (not browser-native) name
 * form. Call sites should treat the name as potentially updated afterwards —
 * see window.wtEnsureStudentName below, which every lesson page should call
 * once at startup right after declaring VIEWER_NAME with `let` (not `const`).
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

    return 'Без имени';
  } catch (e) {
    return 'Без имени';
  }
};

/*
 * window.wtEnsureStudentName(teacherName, onResolved) — call this once at
 * page startup, right after:
 *   let VIEWER_NAME = window.wtGetStudentName ? window.wtGetStudentName('Дина') : '...';
 *   if (window.wtEnsureStudentName) {
 *     window.wtEnsureStudentName('Дина', function (name) { VIEWER_NAME = name; });
 *   }
 *
 * If a name is already known (teacher view, ?name=, or saved on this
 * device), onResolved fires immediately and nothing is shown on screen.
 * Otherwise it shows a branded on-page overlay (no browser-native prompt())
 * asking for the student's name, blocking interaction with the lesson until
 * she submits it; onResolved then fires with the entered name, which is
 * also saved to localStorage for every future lesson on this device.
 */
window.wtEnsureStudentName = function (teacherName, onResolved) {
  try {
    var params = new URLSearchParams(location.search);
    if (params.get('teacher') === '1') { onResolved(teacherName || 'Дина'); return; }

    var fromUrl = params.get('name');
    if (fromUrl && fromUrl.trim()) { onResolved(fromUrl.trim()); return; }

    var saved = localStorage.getItem('wt_student_name');
    if (saved && saved.trim()) { onResolved(saved.trim()); return; }

    wtShowNamePrompt(onResolved);
  } catch (e) {
    onResolved('Без имени');
  }
};

function wtShowNamePrompt(onResolved) {
  var overlay = document.createElement('div');
  overlay.setAttribute('style',
    'position:fixed; inset:0; z-index:999999; background:rgba(38,42,70,0.55);' +
    'display:flex; align-items:center; justify-content:center; padding:20px;' +
    'font-family:\'Times New Roman\', Times, serif;');

  var card = document.createElement('div');
  card.setAttribute('style',
    'background:#fffdf8; border:1px solid #ded2bd; border-radius:14px;' +
    'max-width:360px; width:100%; padding:26px 22px; text-align:center;' +
    'box-shadow:0 12px 32px rgba(38,42,70,0.25);');

  var title = document.createElement('div');
  title.textContent = 'Как тебя зовут?';
  title.setAttribute('style', 'font-size:19px; font-weight:bold; color:#262a46; margin-bottom:8px;');

  var hint = document.createElement('div');
  hint.textContent = 'Чтобы твои ответы сохранялись в твою личную папку с результатами';
  hint.setAttribute('style', 'font-size:13.5px; color:#8a8378; margin-bottom:16px; line-height:1.4;');

  var input = document.createElement('input');
  input.type = 'text';
  input.placeholder = 'Введи своё имя';
  input.setAttribute('style',
    'width:100%; box-sizing:border-box; font-family:inherit; font-size:16px;' +
    'padding:10px 12px; border:1px solid #ded2bd; border-radius:8px;' +
    'background:#ffffff; color:#2b2b2b; margin-bottom:14px;');

  var warn = document.createElement('div');
  warn.setAttribute('style', 'font-size:12.5px; color:#b5433a; margin-bottom:10px; min-height:16px;');

  var button = document.createElement('button');
  button.textContent = 'Продолжить';
  button.setAttribute('style',
    'font-family:inherit; font-size:15px; font-weight:bold; color:#fffdf8;' +
    'background:#b07f31; border:none; border-radius:8px; padding:10px 20px;' +
    'cursor:pointer; width:100%;');

  function submit() {
    var name = (input.value || '').trim();
    if (!name) {
      warn.textContent = 'Пожалуйста, введи имя';
      input.focus();
      return;
    }
    localStorage.setItem('wt_student_name', name);
    document.body.removeChild(overlay);
    onResolved(name);
  }

  button.addEventListener('click', submit);
  input.addEventListener('keydown', function (e) {
    if (e.key === 'Enter') submit();
  });

  card.appendChild(title);
  card.appendChild(hint);
  card.appendChild(input);
  card.appendChild(warn);
  card.appendChild(button);
  overlay.appendChild(card);
  document.body.appendChild(overlay);
  setTimeout(function () { input.focus(); }, 50);
}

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

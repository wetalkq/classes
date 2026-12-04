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

/* ==================================================================
   Visit counting. One row per page view: the page, where the visitor
   came from, and the time. No IP address, no cookie, no name.

   It starts from the day it was installed — there is no record of
   anything before that, and the counter says so rather than guessing.
   ================================================================== */
(() => {
  const SB = 'https://qbzpyhsbrjagyqsruzcb.supabase.co';
  const SK = 'sb_publishable_fD1zz60o4p8oEDmWDKJeNg_wd-IAhbs';
  const H  = { apikey: SK, Authorization: 'Bearer ' + SK, 'Content-Type': 'application/json' };

  const page = location.pathname.split('/').pop() || 'index.html';

  // one visit per page per 30 minutes, so a refresh does not inflate it
  const stamp = 'visited_' + page;
  let recent = false;
  try {
    const last = Number(sessionStorage.getItem(stamp) || 0);
    recent = Date.now() - last < 30 * 60 * 1000;
    if (!recent) sessionStorage.setItem(stamp, String(Date.now()));
  } catch (e) { /* private browsing — just log it */ }

  if (!recent) {
    fetch(SB + '/rest/v1/visits', {
      method: 'POST',
      headers: Object.assign({ Prefer: 'return=minimal' }, H),
      body: JSON.stringify({
        page,
        // where they came from, without any query string that might carry data
        referrer: document.referrer ? document.referrer.split('?')[0].slice(0, 200) : null
      })
    }).catch(() => { /* never let a counter break the page */ });
  }

  /* Show the total, and say honestly when counting actually began.

     The date is read from the oldest row rather than written into the
     page, because a hardcoded date goes on claiming to have counted a
     period it never counted. For a month this footer said "visits since
     25 November" while the table did not exist and the count was zero.
     If there is nothing to report, the line stays hidden. */
  const out  = document.getElementById('visit-count');
  const line = document.getElementById('visit-line');
  const since = document.getElementById('visit-since');
  if (!out) return;

  const show = (total, firstISO) => {
    out.textContent = Number(total).toLocaleString();
    if (since && firstISO) {
      since.textContent = ' since ' + new Date(firstISO).toLocaleDateString('en-GB',
        { day: 'numeric', month: 'long', year: 'numeric' });
    }
    if (line) line.style.display = '';
  };

  // oldest row first: gives the count and the real start date in one request
  fetch(SB + '/rest/v1/visits?select=created_at&order=created_at.asc&limit=1', {
    headers: Object.assign({ Prefer: 'count=exact' }, H)
  }).then(async r => {
    if (!r.ok) return;                       // table missing - leave the line hidden
    const range = r.headers.get('content-range');
    const total = range ? range.split('/')[1] : null;
    if (!total || total === '*' || Number(total) === 0) return;
    const rows = await r.json();
    show(total, rows[0] && rows[0].created_at);
  }).catch(() => {});
})();

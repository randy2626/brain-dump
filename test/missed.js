// Brain Dump TEST v40 (finished and committed Nov 29 2026)
/* Voice test log (Nov 29 2026): only after the tester turns it on in Settings > Feedback, saves every phrase the phone heard and what the app made of it,
   and marks the ones changed afterward. Text only, on this phone. It leaves only inside a feedback note the tester sends. Turning it off erases it. */
(function () {
  'use strict';
  var KEY = 'bd-missed', ON = 'bd-missed-on', VERSION = 'test v40', MAX = 500, LONG = 1000, WATCH_MS = 24 * 60 * 60 * 1000;
  var depth = 0;

  function read(k, fallback) { try { var v = JSON.parse(localStorage.getItem(k)); return v === null || v === undefined ? fallback : v; } catch (e) { return fallback; } }
  function write(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); return true; } catch (e) { return false; } }
  function isOn() { return read(ON, false) === true; }
  function entries() { var a = read(KEY, []); return Array.isArray(a) ? a : []; }
  function phone() {
    var ua = (navigator && navigator.userAgent) || '';
    var kind = /iPhone|iPad|iPod/.test(ua) ? 'iPhone or iPad' : /Android/.test(ua) ? 'Android' : 'computer or other';
    var os = ua.match(/(?:OS|Android) (\d+[._]?\d*)/);
    return kind + (os ? ' ' + os[1].replace('_', '.') : '');
  }
  function live() { return items.filter(function (i) { return !i.deleted; }); }
  function shape(i) { return { id: i.id, text: i.text, page: i.category || '' }; }
  function words(m) { return (m.page ? '[' + m.page + '] ' : '') + m.text; }
  function after(ms) { var m = Math.round(ms / 60000); return m < 1 ? 'right away' : m < 60 ? m + ' min later' : Math.round(m / 60) + ' hr later'; }

  /* Marks anything made from speech that gets reworded, moved or removed within a day. Finishing it is not a change. */
  function check(now, said) {
    if (!isOn()) return;
    now = now || Date.now();
    var byId = {};
    items.forEach(function (i) { byId[i.id] = i; });
    var all = entries(), dirty = false;
    all.forEach(function (e) {
      var age = now - Date.parse(e.when);
      if (!e.watch || !e.watch.length) return;
      if (age > WATCH_MS) { e.watch = []; dirty = true; return; }
      e.watch = e.watch.filter(function (m) {
        var it = byId[m.id];
        if (it && it.ghosted && !it.deleted) { dirty = true; return false; }
        var change = !it || it.deleted ? 'removed' : it.text !== m.text ? 'reworded' : (it.category || '') !== m.page ? 'moved' : '';
        if (!change) return true;
        e.fixes.push(change + ' ' + after(age) + (said ? ' by saying "' + said + '"' : '') + ': ' + words(m) + (change === 'removed' ? '' : ' -> ' + words(shape(it))));
        dirty = true;
        return false;
      });
    });
    if (dirty) write(KEY, all);
  }

  function noteHeard(raw, before) {
    var made = live().filter(function (i) { return before.indexOf(i.id) < 0; }).map(shape).reverse();
    var all = entries();
    all.push({ when: new Date().toISOString(), phone: phone(), version: VERSION, heard: raw.slice(0, LONG), made: made.map(words), watch: made, fixes: [] });
    write(KEY, all.slice(-MAX));
  }

  var original = handleVoice;
  handleVoice = function (raw) {
    if (!isOn()) return original.apply(this, arguments);
    if (depth === 0) check();   // changes made by hand since the last look
    var before = live().map(function (i) { return i.id; });
    depth += 1;
    try { return original.apply(this, arguments); }
    finally {
      depth -= 1;
      var said = String(raw || '').trim();
      if (depth === 0 && said) { check(0, said.slice(0, 200)); noteHeard(said, before); }
    }
  };

  function entryText(e) {
    var lines = [e.when + ' | ' + e.phone + ' | ' + e.version, 'Phone heard: ' + e.heard, 'App made: ' + ((e.made || []).join(' / ') || '(nothing new)')];
    (e.fixes || []).forEach(function (f) { lines.push('Changed: ' + f); });
    return lines.join('\n');
  }
  /* Changed phrases first, newest first in each group, so a short email still carries the likely mistakes. */
  function report(max) {
    if (!isOn()) return '';
    check();
    var newest = entries().reverse();
    var changed = newest.filter(function (e) { return (e.fixes || []).length; });
    var all = changed.concat(newest.filter(function (e) { return !(e.fixes || []).length; })).map(entryText);
    var out = 'Voice log (' + VERSION + '): ' + newest.length + ' phrases, ' + changed.length + ' changed afterward', used = 0;
    while (used < all.length && (!max || out.length + all[used].length + 2 <= max)) out += '\n\n' + all[used++];
    if (used < all.length) out += '\n\n' + (all.length - used) + ' more left out. Tap Copy to get all of them.';
    return out;
  }

  window.BDMissed = {
    isOn: isOn,
    setOn: function (v) { write(ON, v === true); if (v !== true) write(KEY, []); },
    entries: entries, check: check, count: function () { return isOn() ? entries().length : 0; }, report: report
  };
  setInterval(function () { check(); }, 3000);
})();

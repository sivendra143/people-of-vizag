#!/usr/bin/env node
/*
 * Fills the first view of public/people/index.html from the story list, so the page is complete
 * before any JavaScript runs. The page keeps its own renderAll() for switching stories; this only
 * writes the same values into the markup that is already there.
 *
 * Run after adding or editing a story:
 *   node scripts/prerender-people.mjs
 *   node scripts/prerender-people.mjs --check   # exit 1 if the file is out of date
 */
import fs from "node:fs";

const FILE = "public/people/index.html";
const MON = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
const shotcap = "No photograph yet - we publish only our own, or one the person gives us";
const note = "Most stories here are about a person, built from a published article with the source named, and each one waits for that person's own yes. A few are about a place instead: a road, a market, a junction, written from published reporting or from the city register, with the source named on every page, and naming no private person at all.";

const src = fs.readFileSync(FILE, "utf8");
const m = src.match(/<script type="application\/json" id="stories">([\s\S]*?)<\/script>/);
if (!m) throw new Error("no story list found");
const all = JSON.parse(m[1]).sort((a, b) => (a.date < b.date ? 1 : -1));

const now = new Date();
const todayISO = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0");
const current = Math.max(0, all.findIndex((s) => s.date <= todayISO));
const t = all[current];

const shortDate = (iso) => { const p = iso.split("-"); return Number(p[2]) + " " + MON[Number(p[1]) - 1]; };
const initials = (n) => n.trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("");
const paragraphs = (text) => text.split("\n\n").map((p) => "<p>" + p + "</p>").join("");

// Replace the inner HTML of the first element carrying this id. `open` un-hides its container.
function setInner(html, id, inner) {
  const re = new RegExp('(<([a-z0-9]+)[^>]*\\bid="' + id + '"[^>]*>)([\\s\\S]*?)(</\\2>)');
  if (!re.test(html)) throw new Error("element not found: " + id);
  return html.replace(re, (_, open, _tag, _old, close) => open + inner + close);
}
function setHidden(html, id, hidden) {
  const re = new RegExp('(<[a-z0-9]+[^>]*\\bid="' + id + '"[^>]*?)(\\s+hidden)?(\\s*>)');
  return html.replace(re, (_, head, _h, tail) => head + (hidden ? " hidden" : "") + tail);
}
function setText(html, id, text) {
  const re = new RegExp('(<([a-z0-9]+)[^>]*\\bid="' + id + '"[^>]*>)([\\s\\S]*?)(</\\2>)');
  return html.replace(re, (_, open, _tag, _old, close) => open + text + close);
}
function unhideSection(html, id) {
  const re = new RegExp('<section id="' + id + '" hidden>');
  return html.replace(re, '<section id="' + id + '">');
}

let out = src;
out = setText(out, "kicker-date", shortDate(t.date));
out = setText(out, "kicker-n", String(all.length - current));
out = setText(out, "t-name", t.name);
out = setText(out, "t-role", t.role);
out = setText(out, "t-area", t.area);
out = setText(out, "t-initials", initials(t.name));
out = setText(out, "t-area-badge", t.area);
out = setInner(out, "t-story", paragraphs(t.story));
out = setHidden(out, "t-chip", !t.sample);

if (t.photo) {
  out = setHidden(out, "t-photo", false);
  out = setHidden(out, "t-initials", true);
  out = setHidden(out, "t-shotcap", true);
  out = out.replace(/(<img id="t-photo" alt=")[^"]*(")/, "$1" + t.name + ", " + t.area + "$2");
  out = out.replace(/(<img id="t-photo"[^>]*?)src="[^"]*"/, '$1src="' + t.photo + '"');
  out = out.replace(/(<img id="t-photo"(?![^>]*\bsrc=)[^>]*?)(\s*\/?>)/, '$1 src="' + t.photo + '"$2');
} else {
  out = setHidden(out, "t-photo", true);
  out = setHidden(out, "t-initials", false);
  out = setHidden(out, "t-shotcap", false);
  out = setText(out, "t-shotcap", shotcap);
}

if (t.quote) {
  out = setInner(out, "t-quote-text", "\u201c" + t.quote + "\u201d");
  out = setInner(out, "t-quote-cite", "\u2014 " + t.name + ", " + t.area);
  out = setHidden(out, "t-quote", false);
} else {
  out = setHidden(out, "t-quote", true);
}

if (t.source) {
  const inner = "Source: " + (t.sourceUrl
    ? '<a href="' + t.sourceUrl + '" target="_blank" rel="noopener">' + t.source + "</a>"
    : t.source);
  out = setInner(out, "t-source", inner);
  out = setHidden(out, "t-source", false);
} else {
  out = setInner(out, "t-source", "");
  out = setHidden(out, "t-source", true);
}

out = setHidden(out, "t-note", !all.some((s) => s.sample));

const rest = all.filter((s) => s !== t);
if (rest.length) {
  const rows = rest.slice(0, 10).map((s) =>
    '<a class="row" href="#today" data-i="' + all.indexOf(s) + '">' +
      '<span class="row-date">' + shortDate(s.date) + "</span>" +
      "<span><span class=\"row-name\">" + s.name + "</span>" +
      '<span class="row-sub">' + s.role + " \u00b7 " + s.area + "</span></span></a>"
  ).join("") + (rest.length > 10
    ? '<a class="row" href="#index"><span class="row-date">A\u2013Z</span>' +
      '<span><span class="row-name">' + (rest.length - 10) + " more</span>" +
      '<span class="row-sub">everyone we have met, by name</span></span></a>'
    : "");
  out = unhideSection(out, "earlier");
  out = setInner(out, "earlier-list", rows);
  out = setText(out, "earlier-count", String(rest.length));
}

const sorted = all.slice().sort((a, b) => a.name.localeCompare(b.name));
if (sorted.length) {
  out = unhideSection(out, "index");
  out = setInner(out, "az", sorted.map((s) => '<a href="#today" data-i="' + all.indexOf(s) + '">' + s.name + "</a>").join(""));
  out = setText(out, "index-count", String(sorted.length));
}

if (process.argv.includes("--check")) {
  if (out !== src) { console.error("people/index.html first view is out of date; run node scripts/prerender-people.mjs"); process.exit(1); }
  console.log("first view is up to date");
} else {
  fs.writeFileSync(FILE, out);
  console.log("prerendered " + t.name + " (" + shortDate(t.date) + ") into " + FILE);
}

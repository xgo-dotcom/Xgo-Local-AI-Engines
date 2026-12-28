// Xgo Local AI Engines v1000.0 — thorough local test suite.
// Run: NODE_PATH=/tmp/node_modules node test.js   (jsdom used when available;
// without jsdom the static structure/spec/honesty checks still run and the
// DOM checks are reported as skipped, not passed. The Ollama setup check is
// never clicked here — no network call is made by this suite.)
"use strict";
const fs = require("fs");
const path = require("path");
const html = fs.readFileSync(path.join(__dirname, "local-ai-engines.html"), "utf8");
const readme = fs.readFileSync(path.join(__dirname, "README.md"), "utf8");
const apiMd = fs.readFileSync(path.join(__dirname, "API.md"), "utf8");
const config = JSON.parse(fs.readFileSync(path.join(__dirname, "config.example.json"), "utf8"));

let pass = 0, fail = 0, skipped = 0;
const failures = [];
function check(name, ok) {
  if (ok) { pass++; console.log("PASS  " + name); }
  else { fail++; failures.push(name); console.log("FAIL  " + name); }
}

// ---- Static structure / spec / honesty checks ----
check("title says v1000.0", /<title>Xgo Local AI Engines v1000\.0/.test(html));
check("visible version badge v1000.0", /class="version-badge">v1000\.0</.test(html));
check("meta version is 1000.0", /<meta name="version" content="1000\.0">/.test(html));
check("footer says v1000.0", /<footer>Xgo Local AI Engines v1000\.0/.test(html));
check("no stale v1.3.2 label in HTML", !/v1\.3\.2/.test(html));
check("viewport meta (phone-first)", /name="viewport" content="width=device-width, initial-scale=1"/.test(html));
check("left icon rail present", /id="xgo-rail"/.test(html) && /class="xgo-rail-btn"/.test(html));
check("rail CSS fixed left + vertical scrolling",
  /\.xgo-rail\{position:fixed;left:0/.test(html) && /overflow-y:auto/.test(html));
check("no-overflow guard + 390px-covering phone breakpoint",
  /overflow-x:hidden/.test(html) && /body\{padding-left:56px\}/.test(html) &&
  /@media \(max-width:480px\)/.test(html));
check("spec banner present with v1000.0", /id="xgo-spec"/.test(html) && /Xgo Local AI Engines · v1000\.0/.test(html));
check("banner honest limits: guide only, no install/models/keys, no monitoring/facial recognition",
  /does not install any engine/i.test(html) && /no model files and no API keys/i.test(html) &&
  /no real network viewing, monitoring or blocking/i.test(html) && /no facial recognition/i.test(html));
check("banner local/offline privacy + localhost-only Ollama check note",
  /works offline/i.test(html) && /localhost/.test(html) && /nothing leaves your computer/i.test(html));
check("only fetch target in page is localhost Ollama",
  (html.match(/fetch\(/g) || []).length === 1 &&
  /fetch\("http:\/\/localhost:11434\/api\/tags"/.test(html));
check("no external http(s) resources loaded",
  !/<(script|link|img)[^>]+(src|href)=["']https?:\/\//i.test(html));
check("no inline onclick handlers", !/onclick=/.test(html));
check("8 pages + 8 top-nav buttons in HTML",
  (html.match(/<section class="page/g) || []).length === 8 &&
  (html.match(/<button type="button" data-page=/g) || []).length === 8);
check("comparison table lists 12 engines + header",
  (html.match(/<tr><td>/g) || []).length === 12);
check("chooser controls present",
  ["hardware", "users", "skill", "findEngineBtn", "resetChooserBtn", "chooserResult"]
    .every(id => html.includes('id="' + id + '"')));
check("setup controls present (not clicked by tests)",
  ["checkSetupBtn", "setupResult", "detectHardwareBtn"].every(id => html.includes('id="' + id + '"')));
check("README current version v1000.0", /\*\*Version: v1000\.0/.test(readme));
check("API.md current version v1000.0", /\*\*Version: v1000\.0/.test(apiMd));
check("config.example.json version 1000.0", config.version === "1000.0");
check("README New specifications v1000.0 section", /## New specifications v1000\.0/.test(readme));
check("README how-to-use steps", /How to use \(steps\)/.test(readme));
check("README honest limits + local/offline privacy",
  /Honest limits/.test(readme) && /Local \/ offline privacy/.test(readme));
check("README guide.png + promo.mp4 refs", /guide\.png/.test(readme) && /promo\.mp4/.test(readme));
check("README ask-first / PR-only / moelzy-merges / All Rights Reserved",
  /[Aa]sk first/.test(readme) && /pull request only/i.test(readme) &&
  /moelzy merges/.test(readme) && /All Rights Reserved/.test(readme));

// ---- DOM behaviour checks (jsdom when available) ----
let JSDOM = null;
try { ({ JSDOM } = require("jsdom")); }
catch (e) {
  for (const p of ["/tmp/node_modules/jsdom", "/tmp/xgo-test/node_modules/jsdom"]) {
    try { ({ JSDOM } = require(p)); break; } catch (e2) { /* keep looking */ }
  }
}
if (!JSDOM) {
  skipped = 1;
  console.log("SKIP  DOM checks (jsdom not installed — set NODE_PATH to a folder with jsdom)");
} else {
  const dom = new JSDOM(html, { runScripts: "dangerously", pretendToBeVisual: true, url: "http://localhost/" });
  const d = dom.window.document;
  check("home page active by default", d.getElementById("home").classList.contains("active"));
  check("engine list rendered", d.getElementById("engineList").children.length >= 10);
  const railBtns = Array.from(d.querySelectorAll("#xgo-rail .xgo-rail-btn"));
  check("rail has 9 labelled buttons", railBtns.length === 9 &&
    railBtns.every(b => b.getAttribute("aria-label")));
  check("every rail page target exists as a page or section", railBtns.every(b => {
    const p = b.getAttribute("data-rail-page"), s = b.getAttribute("data-rail-scroll");
    return (!p || !!d.getElementById(p)) && (!s || !!d.getElementById(s));
  }));
  // Rail navigation opens real pages.
  d.querySelector('#xgo-rail [data-rail-page="chooser"]').click();
  check("rail Chooser button opens chooser + aria-current",
    d.getElementById("chooser").classList.contains("active") &&
    !d.getElementById("home").classList.contains("active") &&
    d.querySelector('#xgo-rail [data-rail-page="chooser"]').getAttribute("aria-current") === "page");
  check("top nav active state follows rail navigation",
    d.querySelector('#nav button[data-page="chooser"]').classList.contains("active"));
  // Chooser logic: Mac + just me + easy -> a named pick with a backup.
  d.getElementById("hardware").value = "mac";
  d.getElementById("users").value = "one";
  d.getElementById("skill").value = "easy";
  d.getElementById("findEngineBtn").click();
  const pick = d.getElementById("chooserResult").textContent;
  check("chooser gives a pick + backup for Mac/one/easy",
    /Your pick:/.test(pick) && /Backup:/.test(pick));
  // Server + many + speed -> server-class pick.
  d.getElementById("hardware").value = "server";
  d.getElementById("users").value = "many";
  d.getElementById("skill").value = "speed";
  d.getElementById("findEngineBtn").click();
  check("chooser gives a pick for server/many/speed",
    /Your pick:/.test(d.getElementById("chooserResult").textContent));
  d.getElementById("resetChooserBtn").click();
  check("chooser reset clears the result", d.getElementById("chooserResult").innerHTML === "");
  // Rail back home; help page reachable.
  d.querySelector('#xgo-rail [data-rail-page="help"]').click();
  check("rail Help button opens help page", d.getElementById("help").classList.contains("active"));
  d.querySelector('#xgo-rail [data-rail-page="home"]').click();
  check("rail Home button returns home", d.getElementById("home").classList.contains("active"));
  dom.window.close();
}

console.log("\n" + pass + " passed, " + fail + " failed" +
  (skipped ? ", DOM checks skipped (no jsdom)" : ""));
if (fail) { console.log("Failures: " + failures.join("; ")); process.exit(1); }

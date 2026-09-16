/*
 * Paste this into the browser console on EACH of the three prototype pages,
 * in EVERY browser profile you have used them in, and keep every file it
 * downloads. Then hand them all to `scripts/import-localstorage.ts`.
 *
 * Two things silently cost you most of the data if you skip them, which is
 * why this prints warnings rather than assuming you know:
 *
 * 1. Job state is ONE KEY PER JOB, not one blob. `arsh.jobs.v1.jobs` does
 *    not exist — the real keys are `arsh.jobs.v1.s:<company>|<title>`
 *    (`jobs.html:1066-1067`). Anything that reads a single key finds
 *    nothing and reports success.
 * 2. `file://` localStorage is partitioned per BROWSER, and historically per
 *    FILE in Safari. Chrome has shared one bucket across local files. So
 *    `jobs.html` in Chrome and `jobs.html` in Safari are two different
 *    stores, and neither can see the other. That partitioning is the whole
 *    reason the rebuild exists.
 *
 * It dumps RAW STRINGS and never parses. A corrupt value is preserved for
 * inspection rather than dropped, because "it did not parse" is something
 * you want to see in the report, not a silent omission.
 */
(function exportLegibleState() {
  var PREFIX = /^arsh\.(jobs|skillgap|social)\.v1\./;
  var entries = {};
  var counts = { jobs: 0, skillgap: 0, social: 0 };
  var total = 0;

  for (var i = 0; i < localStorage.length; i++) {
    var key = localStorage.key(i);
    if (!PREFIX.test(key)) continue;
    // Raw string, deliberately unparsed.
    entries[key] = localStorage.getItem(key);
    total++;
    var ns = key.split(".")[1];
    if (counts[ns] !== undefined) counts[ns]++;
  }

  var payload = {
    exportedAt: new Date().toISOString(),
    // Which file and which browser this came from — the import report groups
    // by these, so a missing profile is visible rather than assumed.
    page: location.pathname.split("/").pop() || location.href,
    href: location.href,
    userAgent: navigator.userAgent,
    keyCount: total,
    entries: entries,
  };

  var name =
    "ls-export-" +
    (payload.page || "page").replace(/[^a-z0-9.-]+/gi, "-") +
    "-" +
    payload.exportedAt.slice(0, 19).replace(/[:T]/g, "") +
    ".json";

  var blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  var a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);

  console.log(
    "%cexported " + total + " key(s) to " + name,
    "font-weight:bold",
    "\n  jobs:     " + counts.jobs + "  (one key per job, not one blob)" +
      "\n  skillgap: " + counts.skillgap +
      "\n  social:   " + counts.social
  );
  if (total === 0) {
    console.warn(
      "Nothing found under arsh.*.v1. — either you have no saved progress in " +
        "THIS browser for THIS file, or you are on a different origin than the " +
        "one you used. Both are normal; run this in your other browsers too."
    );
  }
  console.warn(
    "Run this on all three pages (jobs.html, dashboard.html, social.html) in " +
      "EVERY browser profile you have used, and keep every file. file:// " +
      "storage does not cross browsers, so no single export is the whole picture."
  );
  return payload;
})();

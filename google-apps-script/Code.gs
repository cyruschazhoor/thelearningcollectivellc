/**
 * The Learning Collective: saves website forms to this Google Sheet.
 * Booking requests go to the "Bookings" tab, contact messages to the "Messages" tab.
 * Setup steps are in README.md.
 */

// Optional: an email address to get a short email for every new form. Leave "" for none.
const NOTIFY_EMAIL = "thelearningcollective.inc@gmail.com";

const TABS = {
  booking: {
    name: "Bookings",
    columns: [
      ["Reference", "id"], ["Date", "_date"], ["Time", "_time"], ["Parent or guardian", "name"], ["Email", "email"], ["Phone", "phone"],
      ["Child", "child"], ["Age", "age"], ["Subjects", "subjects"], ["Preferred days", "days"], ["Preferred time", "time"],
      ["City or area", "area"], ["Referred by", "referredBy"], ["Notes", "notes"]
    ]
  },
  message: {
    name: "Messages",
    columns: [["Reference", "id"], ["Date", "_date"], ["Time", "_time"], ["Name", "name"], ["Email", "email"], ["Phone", "phone"], ["Message", "message"]]
  }
};

function doPost(e) {
  const p = (e && e.parameter) || {};
  const tab = TABS[p.kind];
  if (!tab) return reply({ ok: false, error: "unknown form" });

  const lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    const sheet = getSheet(tab);
    const now = new Date();
    const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
    const row = tab.columns.map(function (c) {
      if (c[1] === "_date") return Utilities.formatDate(now, tz, "yyyy-MM-dd");
      if (c[1] === "_time") return Utilities.formatDate(now, tz, "h:mm a");
      const v = String(p[c[1]] || "").slice(0, 2000);
      return /^[=+\-@]/.test(v) ? "'" + v : v; // stop text being run as a formula
    });
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_EMAIL) {
    const title = p.kind === "booking" ? "New booking request" : "New message";
    const tz2 = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
    const when = Utilities.formatDate(new Date(), tz2, "yyyy-MM-dd 'at' h:mm a");
    const body = "Received " + when + "\n\n" + tab.columns.filter(function (c) { return c[1].charAt(0) !== "_"; })
      .map(function (c) { return c[0] + ": " + (p[c[1]] || ""); }).join("\n");
    MailApp.sendEmail(NOTIFY_EMAIL, "The Learning Collective: " + title, body);
  }
  return reply({ ok: true });
}

// Run this once from the editor (choose "setup" in the menu next to Run).
// It asks for permission and creates the Bookings and Messages tabs.
function setup() {
  Object.keys(TABS).forEach(function (k) { getSheet(TABS[k]); });
  Logger.log("Ready: the Bookings and Messages tabs are set up.");
}

function doGet() {
  return reply({ ok: true, message: "The Learning Collective form receiver is running." });
}

function getSheet(tab) {
  if (!tab) throw new Error("Run the setup function instead. getSheet is used by the website forms.");
  const ss = SpreadsheetApp.getActiveSpreadsheet();
  let sheet = ss.getSheetByName(tab.name);
  if (!sheet) sheet = ss.insertSheet(tab.name);
  const headers = tab.columns.map(function (c) { return c[0]; });
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(headers);
  } else if (sheet.getRange(1, 1, 1, headers.length).getValues()[0].join("|") !== headers.join("|")) {
    sheet.getRange(1, 1, 1, headers.length).setValues([headers]); // headings from an older version of this script
  }
  sheet.getRange(1, 1, 1, headers.length).setFontWeight("bold");
  sheet.setFrozenRows(1);
  return sheet;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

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
      ["Reference", "id"], ["Sent", "createdAt"], ["Parent or guardian", "name"], ["Email", "email"], ["Phone", "phone"],
      ["Child", "child"], ["Age", "age"], ["Subjects", "subjects"], ["Preferred days", "days"], ["Preferred time", "time"],
      ["City or area", "area"], ["Referred by", "referredBy"], ["Notes", "notes"]
    ]
  },
  message: {
    name: "Messages",
    columns: [["Reference", "id"], ["Sent", "createdAt"], ["Name", "name"], ["Email", "email"], ["Phone", "phone"], ["Message", "message"]]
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
    const row = tab.columns.map(function (c) {
      const v = String(p[c[1]] || "").slice(0, 2000);
      if (c[1] === "createdAt") return v ? new Date(v) : new Date();
      return /^[=+\-@]/.test(v) ? "'" + v : v; // stop text being run as a formula
    });
    sheet.appendRow(row);
  } finally {
    lock.releaseLock();
  }

  if (NOTIFY_EMAIL) {
    const title = p.kind === "booking" ? "New booking request" : "New message";
    const body = tab.columns.map(function (c) { return c[0] + ": " + (p[c[1]] || ""); }).join("\n");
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
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(tab.columns.map(function (c) { return c[0]; }));
    sheet.getRange(1, 1, 1, tab.columns.length).setFontWeight("bold");
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function reply(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}

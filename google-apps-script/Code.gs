/**
 * The Learning Collective: saves website forms to this Google Sheet.
 * Booking requests go to the "Bookings" tab, contact messages to the "Messages" tab.
 * Setup steps are in README.md.
 */

// The business inbox: gets an alert for every new form, and customers' replies go here. Leave "" for none.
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

  sendEmails(p, tab);
  return reply({ ok: true });
}

// Run this once from the editor (choose "setup" in the menu next to Run).
// It asks for permission and creates the Bookings and Messages tabs.
function setup() {
  Object.keys(TABS).forEach(function (k) { getSheet(TABS[k]); });
  Logger.log("Ready: the Bookings and Messages tabs are set up.");
}

// ---------- emails ----------
const BRAND = { name: "The Learning Collective", tagline: "Learn. Grow. Succeed. Together.", sage: "#5F7161", ink: "#2D3A30", cream: "#FAF9F6", peach: "#FBEFE4" };
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function sendEmails(p, tab) {
  const tz = SpreadsheetApp.getActiveSpreadsheet().getSpreadsheetTimeZone();
  const when = Utilities.formatDate(new Date(), tz, "EEEE, MMMM d, yyyy 'at' h:mm a");
  const rows = tab.columns.filter(function (c) { return c[1].charAt(0) !== "_" && p[c[1]]; })
    .map(function (c) { return [c[0], String(p[c[1]])]; });
  const isBooking = p.kind === "booking";
  const customer = String(p.email || "").trim();

  // 1. Alert to the business, with Reply going straight to the customer.
  if (NOTIFY_EMAIL) {
    const title = isBooking ? "New booking request" : "New message";
    const who = isBooking ? (p.name + " for " + p.child + ", age " + p.age) : p.name;
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      subject: title + ": " + who + " (" + p.id + ")",
      replyTo: EMAIL_RE.test(customer) ? customer : NOTIFY_EMAIL,
      name: BRAND.name + " website",
      htmlBody: emailHtml(title, "Received " + when + ". Press Reply to answer " + esc(p.name) + " directly.", rows, ""),
      body: title + "\nReceived " + when + "\n\n" + rows.map(function (r) { return r[0] + ": " + r[1]; }).join("\n")
    });
  }

  // 2. Confirmation to the customer.
  if (EMAIL_RE.test(customer)) {
    const title = isBooking ? "We received your booking request" : "We received your message";
    const intro = isBooking
      ? "Hi " + esc(p.name) + ", thank you for your booking request for " + esc(p.child) + ". We will contact you soon by email or phone to agree on a date and time. Nothing is booked until we confirm."
      : "Hi " + esc(p.name) + ", thank you for getting in touch. We will reply to this email address soon.";
    const mine = isBooking
      ? rows.filter(function (r) { return ["Reference", "Child", "Age", "Subjects", "Preferred days", "Preferred time", "City or area", "Notes"].indexOf(r[0]) >= 0; })
      : rows.filter(function (r) { return ["Reference", "Message"].indexOf(r[0]) >= 0; });
    MailApp.sendEmail({
      to: customer,
      subject: title + " - " + BRAND.name,
      replyTo: NOTIFY_EMAIL || undefined,
      name: BRAND.name,
      htmlBody: emailHtml(title, intro, mine, "Questions? Just reply to this email." + (NOTIFY_EMAIL ? " Or write to " + NOTIFY_EMAIL + "." : "")),
      body: title + "\n\n" + intro.replace(/&[^;]+;/g, "") + "\n\n" + mine.map(function (r) { return r[0] + ": " + r[1]; }).join("\n") + "\n\n" + BRAND.name + "\n" + BRAND.tagline
    });
  }
}

function emailHtml(title, intro, rows, footer) {
  const table = rows.map(function (r) {
    return '<tr><td style="padding:8px 12px;font-weight:bold;color:' + BRAND.ink + ';vertical-align:top;white-space:nowrap;border-bottom:1px solid #E6E2D3">' + esc(r[0]) +
      '</td><td style="padding:8px 12px;color:' + BRAND.ink + ';border-bottom:1px solid #E6E2D3">' + esc(r[1]).replace(/\n/g, "<br>") + '</td></tr>';
  }).join("");
  return '<div style="background:' + BRAND.cream + ';padding:24px 12px;font-family:Arial,Helvetica,sans-serif">' +
    '<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid #E6E2D3;border-radius:14px;overflow:hidden">' +
    '<div style="background:' + BRAND.sage + ';color:#fff;padding:18px 24px"><div style="font-size:20px;font-weight:bold">' + BRAND.name + '</div>' +
    '<div style="font-size:13px;opacity:.9">' + BRAND.tagline + '</div></div>' +
    '<div style="padding:24px"><h2 style="margin:0 0 10px;font-size:20px;color:' + BRAND.ink + '">' + esc(title) + '</h2>' +
    '<p style="margin:0 0 18px;color:#59605A;line-height:1.5">' + intro + '</p>' +
    (table ? '<table style="width:100%;border-collapse:collapse;font-size:14px;background:' + BRAND.peach + ';border-radius:8px">' + table + '</table>' : '') +
    (footer ? '<p style="margin:18px 0 0;color:#59605A;font-size:14px">' + esc(footer) + '</p>' : '') +
    '</div><div style="padding:12px 24px;background:' + BRAND.cream + ';color:#59605A;font-size:12px">Home tutoring for ages 4 to 12 · Instagram @thelearningcollectivellc</div></div></div>';
}

function esc(v) {
  return String(v == null ? "" : v).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; });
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

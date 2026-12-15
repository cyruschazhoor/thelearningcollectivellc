/**
 * The Learning Collective: saves website forms to this Google Sheet.
 * Booking requests go to the "Bookings" tab, contact messages to the "Messages" tab.
 * Setup steps are in README.md.
 */

// The business inbox: gets an alert for every new form, and customers' replies go here. Leave "" for none.
const NOTIFY_EMAIL = "thelearningcollective.inc@gmail.com";

// Details shown in the customer's confirmation email. Fill in or change any of these.
const SITE_URL = "https://the-learning-collective-txrt.netlify.app"; // used to show your logo; change if you add your own domain
const SIGN_OFF_NAME = "Celestine Wilson";
const SIGN_OFF_TITLE = "Tutor, The Learning Collective";
const REPLY_TIME = "soon";            // for example "within 1 to 2 working days"
const PHONE = "";                     // for example "+1 416 555 0100"; leave "" to hide
const ADDRESS = "";                   // leave "" to hide
const COUNTRY_CODE = "1";             // added to 10-digit phone numbers for WhatsApp links (1 = Canada and US)

const TABS = {
  booking: {
    name: "Bookings",
    columns: [
      ["Reference", "id"], ["Date", "_date"], ["Time", "_time"], ["Parent or guardian", "name"], ["Email", "email"], ["Phone", "phone"],
      ["Child", "child"], ["Age", "age"], ["Subjects", "subjects"], ["Session date", "date"], ["Session time", "time"],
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
    p._num = sheet.getLastRow() - 1;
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
  const when = Utilities.formatDate(new Date(), tz, "EEE, d MMM yyyy 'at' h:mm a z");
  const rows = tab.columns.filter(function (c) { return c[1].charAt(0) !== "_" && p[c[1]]; })
    .map(function (c) { return [c[0], String(p[c[1]])]; });
  const isBooking = p.kind === "booking";
  const customer = String(p.email || "").trim();

  // 1. Alert to the business, with Reply going straight to the customer.
  if (NOTIFY_EMAIL) {
    const label = isBooking ? "New booking request" : "New website enquiry";
    MailApp.sendEmail({
      to: NOTIFY_EMAIL,
      subject: label + ": " + p.name + (isBooking ? " for " + p.child + ", age " + p.age : "") + " (#" + p._num + ")",
      replyTo: EMAIL_RE.test(customer) ? customer : NOTIFY_EMAIL,
      name: BRAND.name + " website",
      htmlBody: businessHtml(p, rows, label, when, isBooking),
      body: label + "\nReceived " + when + " · #" + p._num + "\n\n" + rows.map(function (r) { return r[0] + ": " + r[1]; }).join("\n") +
        "\n\nAll entries: " + SpreadsheetApp.getActiveSpreadsheet().getUrl()
    });
  }

  // 2. Confirmation to the customer.
  if (EMAIL_RE.test(customer)) {
    const what = isBooking ? "booking request" : "message";
    const quote = isBooking
      ? rows.filter(function (r) { return ["Child", "Age", "Subjects", "Session date", "Session time", "City or area", "Notes"].indexOf(r[0]) >= 0; })
          .map(function (r) { return r[0] + ": " + r[1]; }).join("\n")
      : String(p.message || "");
    MailApp.sendEmail({
      to: customer,
      subject: "Thank you for contacting " + BRAND.name,
      replyTo: NOTIFY_EMAIL || undefined,
      name: BRAND.name,
      htmlBody: customerHtml(p.name, what, isBooking, quote, p.id, p),
      body: "Thank you, " + p.name + ".\n\nWe've received your " + what + " and will get back to you " + REPLY_TIME +
        (isBooking ? " to confirm " + p.child + "'s session on " + p.date + " at " + p.time + ". Nothing is booked until we confirm." : ".") +
        "\n\nYour " + what + " (" + p.id + "):\n" + quote + "\n\nWarm regards,\n" + SIGN_OFF_NAME + "\n" + SIGN_OFF_TITLE
    });
  }
}

function customerHtml(name, what, isBooking, quote, ref, p) {
  const green = "#5F7161", ink = "#2D3A30", muted = "#59605A", sand = "#E6E2D3";
  return '<div style="background:#FAF9F6;padding:24px 10px;font-family:Arial,Helvetica,sans-serif">' +
  '<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid ' + sand + ';border-radius:14px;overflow:hidden">' + headerHtml() +
    // body
    '<div style="padding:28px 28px 8px">' +
      '<h1 style="margin:0 0 16px;font:30px Georgia,\'Times New Roman\',serif;color:' + ink + '">Thank you, ' + esc(name) + '.</h1>' +
      '<p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:' + ink + '">We\'ve received your ' + what + ' and will get back to you <strong>' + esc(REPLY_TIME) + '</strong>' +
        (isBooking ? ' to confirm the session on ' + esc(p.date) + ' at ' + esc(p.time) + '. Nothing is booked until we confirm with you.' : '.') + '</p>' +
      '<p style="margin:0 0 22px;font-size:16px;line-height:1.6;color:' + ink + '">' +
        (isBooking ? 'We look forward to meeting your family and helping your child learn, grow and succeed.' : 'Everything you share with us is kept private and used only to reply to you.') + '</p>' +
      '<div style="font-size:12px;letter-spacing:.14em;color:' + muted + ';margin-bottom:8px">YOUR ' + what.toUpperCase() + ' &middot; ' + esc(ref) + '</div>' +
      '<div style="border-left:4px solid ' + green + ';background:#FBEFE4;border-radius:6px;padding:14px 18px;font-size:15px;line-height:1.6;color:' + ink + '">' + esc(quote).replace(/\n/g, "<br>") + '</div>' +
      '<p style="margin:22px 0 0;font-size:16px;line-height:1.6;color:' + ink + '">Have a question in the meantime? Just reply to this email' +
        (PHONE ? ' or call us on <strong style="color:' + green + '">' + esc(PHONE) + '</strong>' : '') + '.</p>' +
      '<p style="margin:22px 0 24px;font-size:16px;line-height:1.5;color:' + ink + '">Warm regards,<br><strong>' + esc(SIGN_OFF_NAME) + '</strong><br>' +
        '<span style="color:' + muted + '">' + esc(SIGN_OFF_TITLE) + '</span></p>' +
    '</div>' +
    footerHtml() +
  '</div></div>';
}

function headerHtml() {
  const green = "#5F7161", ink = "#2D3A30", muted = "#59605A";
  const logo = SITE_URL
    ? '<img src="' + SITE_URL + '/logo.png" width="64" alt="" style="display:block;border:0;width:64px;height:auto">'
    : '<div style="width:52px;height:52px;border-radius:50%;background:' + green + ';color:#fff;font:22px Georgia,serif;line-height:52px;text-align:center">L</div>';
  return '<table role="presentation" width="100%" style="border-collapse:collapse;background:#EEF1EE"><tr>' +
      '<td style="padding:22px 0 22px 24px;width:70px;vertical-align:middle">' + logo + '</td>' +
      '<td style="padding:22px 24px 22px 14px;vertical-align:middle">' +
        '<div style="font:22px Georgia,\'Times New Roman\',serif;color:' + ink + ';letter-spacing:.04em">THE LEARNING COLLECTIVE</div>' +
        '<div style="font-size:12px;color:' + muted + ';letter-spacing:.18em;margin-top:4px">LEARN. GROW. SUCCEED. TOGETHER.</div></td></tr></table>' +
    '<div style="height:5px;background:linear-gradient(90deg,#A25B5B 0 33%,#E7AB79 33% 66%,' + green + ' 66% 100%);background-color:' + green + '"></div>';
}

function footerHtml() {
  const contact = [NOTIFY_EMAIL, PHONE, "Instagram @thelearningcollectivellc"].filter(String).map(esc).join(" &middot; ");
  return '<div style="background:#EEF1EE;padding:18px 28px;font-size:13px;line-height:1.6;color:#59605A">' +
    '<strong style="color:#2D3A30">The Learning Collective</strong><br>Home tutoring for ages 4 to 12' +
    (ADDRESS ? '<br>' + esc(ADDRESS) : '') + '<br>' + contact + '</div>';
}

function businessHtml(p, rows, label, when, isBooking) {
  const green = "#5F7161", ink = "#2D3A30", muted = "#59605A", sand = "#E6E2D3";
  const first = String(p.name || "").split(" ")[0];
  const msgKey = isBooking ? "Notes" : "Message";
  const table = rows.filter(function (r) { return r[0] !== msgKey; }).map(function (r) {
    const linkish = r[0] === "Email" || r[0] === "Phone";
    return '<tr><td style="padding:12px 12px 12px 0;font-size:12px;letter-spacing:.12em;color:' + muted + ';vertical-align:top;border-bottom:1px solid ' + sand + ';width:38%">' + esc(r[0]).toUpperCase() +
      '</td><td style="padding:12px 0;font-size:16px;font-weight:bold;color:' + (linkish ? green : ink) + ';border-bottom:1px solid ' + sand + ';word-break:break-word">' + esc(r[1]) + '</td></tr>';
  }).join("");
  const msg = String(p[isBooking ? "notes" : "message"] || "");
  const phone = String(p.phone || "").trim(), digits = phone.replace(/[^\d+]/g, "");
  const btn = function (href, text, solid) {
    return '<a href="' + href + '" style="display:inline-block;margin:0 8px 8px 0;padding:12px 20px;border-radius:999px;border:2px solid ' + green + ';font-weight:bold;font-size:15px;text-decoration:none;' +
      (solid ? 'background:' + green + ';color:#fff' : 'background:#fff;color:' + green) + '">' + text + '</a>';
  };
  const buttons = (EMAIL_RE.test(String(p.email || "")) ? btn("mailto:" + encodeURIComponent(p.email) + "?subject=" + encodeURIComponent("Re: your " + (isBooking ? "booking request" : "message") + " (" + p.id + ")"), "Reply by email", true) : "") +
    (digits ? btn("tel:" + digits, "Call", false) + btn("https://wa.me/" + (digits.charAt(0) === "+" ? digits.slice(1) : (digits.length === 10 ? COUNTRY_CODE + digits : digits)), "WhatsApp", false) : "");
  return '<div style="background:#FAF9F6;padding:24px 10px;font-family:Arial,Helvetica,sans-serif">' +
  '<div style="max-width:560px;margin:0 auto;background:#fff;border:1px solid ' + sand + ';border-radius:14px;overflow:hidden">' + headerHtml() +
    '<div style="padding:28px">' +
      '<div style="font-size:13px;font-weight:bold;letter-spacing:.16em;color:' + green + '">' + esc(label).toUpperCase() + '</div>' +
      '<h1 style="margin:8px 0 8px;font:28px/1.25 Georgia,\'Times New Roman\',serif;color:' + ink + '">' +
        esc(p.name) + (isBooking ? ' would like to book a session for ' + esc(p.child) : ' would like to get in touch') + '</h1>' +
      '<div style="font-size:14px;color:' + muted + ';margin-bottom:18px">Received ' + esc(when) + ' &middot; ' + (isBooking ? 'Booking' : 'Enquiry') + ' #' + esc(p._num) + ' &middot; ' + esc(p.id) + '</div>' +
      '<table role="presentation" width="100%" style="border-collapse:collapse">' + table + '</table>' +
      (msg ? '<div style="font-size:12px;letter-spacing:.12em;color:' + muted + ';margin:22px 0 8px">' + msgKey.toUpperCase() + '</div>' +
        '<div style="border-left:4px solid ' + green + ';background:#FBEFE4;border-radius:6px;padding:14px 18px;font-size:15px;line-height:1.6;color:' + ink + '">' + esc(msg).replace(/\n/g, "<br>") + '</div>' : '') +
      '<div style="margin-top:22px">' + buttons + '</div>' +
      '<p style="margin:10px 0 0;font-size:14px;line-height:1.6;color:' + muted + '">Tip: just hit <strong>Reply</strong> to answer ' + esc(first) + ' directly. ' +
        '<a href="' + SpreadsheetApp.getActiveSpreadsheet().getUrl() + '" style="color:' + green + '">Open all entries in Google Sheets &rarr;</a></p>' +
    '</div>' + footerHtml() +
  '</div></div>';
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

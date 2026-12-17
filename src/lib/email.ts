import "server-only";
import { COMPANY } from "@/content/company";

import nodemailer from "nodemailer";

// Sends emails (plain text + branded HTML) through the IONOS mailbox, like the contact form of the website (decision 25.11.2026).
// SMTP_USER / SMTP_PASS only in the hosting settings. Without them nothing is sent and the portal keeps working.
// Links in emails: in a Netlify preview to the preview itself (set at build time in next.config.ts),
// otherwise to the live portal
const SITE = process.env.PREVIEW_SITE_URL || process.env.NEXT_PUBLIC_SITE_URL || "https://portal.bionostix-germany.de";
const FROM_NAME = "Bionostix Germany Partner Portal";
const REPLY_TO = process.env.EMAIL_REPLY_TO ?? "info@bionostix-germany.de";

export function adminEmails() {
  return (process.env.ADMIN_NOTIFY_EMAILS ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
}

// Branded HTML version of every email (11.12.2026): logo, greeting by name, button for the main link, signature.
// The plain-text templates below stay the single source; the HTML is built from them.
const LOGO_URL = `${SITE}/brand/email-logo.png`;
const BLUE = "#1245bb";
const FOOTER_START = "\n\nBionostix Germany · The European trading arm";
const LEGAL_PATHS = ["/terms", "/buyer-terms", "/commission-agreement", "/subscription-terms", "/privacy", "/referral-terms"];
const URL_RE = /https?:\/\/[^\s<>"]+[^\s<>".,;:!?)]/g;

const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const isLegal = (url: string) => LEGAL_PATHS.some((p) => url.startsWith(`${SITE}${p}`));
const buttonLabel = (url: string) =>
  url.includes("/newsletter/confirm") ? "Confirm subscription"
    : url.includes("/newsletter/unsubscribe") ? "Unsubscribe"
    : url.endsWith("/portal/refer") ? "Open Refer a partner"
    : url.endsWith("/portal/sell") ? "Review and accept the seller terms"
    : url.includes("/portal/sourcing?tab=market&similar=1") ? "See similar search requests"
    : url.includes("/portal/sourcing?tab=market") ? "See search requests from buyers"
    : url.includes("/admin") ? "Open in the admin area"
      : "Open the partner portal";
const linkify = (s: string) => {
  let out = "", last = 0;
  for (const m of s.matchAll(URL_RE)) {
    out += esc(s.slice(last, m.index)) + `<a href="${esc(m[0])}" style="color:${BLUE};">${esc(m[0].replace(/^https?:\/\//, ""))}</a>`;
    last = m.index! + m[0].length;
  }
  return out + esc(s.slice(last));
};
const button = (url: string) =>
  `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;"><tr><td style="background:${BLUE};border-radius:4px;">` +
  `<a href="${esc(url)}" style="display:inline-block;padding:12px 24px;color:#ffffff;font-weight:bold;text-decoration:none;font-size:15px;">${esc(buttonLabel(url))}</a></td></tr></table>`;

// One paragraph of the text template as HTML. The first portal link becomes a button, legal pages stay links.
function paragraphHtml(par: string, state: { button: boolean }) {
  const lines = par.split("\n");
  if (lines.some((l) => l.startsWith("- "))) {
    // Text lines and "- " list lines mixed: list lines become a bullet list
    let html = "", items: string[] = [];
    const flush = () => { if (items.length) html += `<ul style="margin:0 0 16px;padding-left:20px;">${items.join("")}</ul>`; items = []; };
    for (const l of lines) {
      if (l.startsWith("- ")) items.push(`<li style="margin:0 0 6px;">${linkify(l.slice(2))}</li>`);
      else { flush(); html += `<p style="margin:0 0 8px;">${linkify(l)}</p>`; }
    }
    flush();
    return html;
  }
  const urls = [...par.matchAll(URL_RE)].map((m) => m[0]);
  const main = !state.button ? urls.find((u) => !isLegal(u)) : undefined;
  if (main) {
    state.button = true;
    const rest = par.replace(main, "").replace(/[ \t]*:?[ \t]*$/gm, (m) => (m.includes(":") ? ":" : "")).trim();
    const text = rest ? `<p style="margin:0 0 12px;">${rest.split("\n").map(linkify).join("<br>")}</p>` : "";
    return text + button(main);
  }
  return `<p style="margin:0 0 16px;">${lines.map(linkify).join("<br>")}</p>`;
}

export function renderEmailHtml(subject: string, body: string) {
  const state = { button: false };
  const content = body.trim().split(/\n{2,}/).map((p) => paragraphHtml(p, state)).join("");
  return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${esc(subject)}</title></head>
<body style="margin:0;padding:0;background:#f5f5f5;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f5f5f5;"><tr><td align="center" style="padding:24px 12px;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:6px;font-family:Montserrat,Helvetica,Arial,sans-serif;color:#1e293b;font-size:15px;line-height:1.55;">
<tr><td style="padding:28px 32px 8px;"><a href="${SITE}"><img src="${LOGO_URL}" width="176" height="60" alt="Bionostix Germany" style="display:block;border:0;"></a></td></tr>
<tr><td style="padding:0 32px;"><div style="border-top:3px solid #5ea249;width:48px;margin:12px 0 20px;"></div></td></tr>
<tr><td style="padding:0 32px 12px;">${content}</td></tr>
<tr><td style="padding:16px 32px 28px;border-top:1px solid #e2e8f0;font-size:12px;line-height:1.5;color:#64748b;">
<strong style="color:#1e293b;">Bionostix Germany</strong> · Partner Portal<br>
${esc(`${COMPANY.owner}, trading as ${COMPANY.name}`)} · ${esc(`${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}`)}<br>
<a href="mailto:${esc(COMPANY.email)}" style="color:#64748b;">${esc(COMPANY.email)}</a> · <a href="${SITE}" style="color:#64748b;">${esc(SITE.replace(/^https?:\/\//, ""))}</a>
</td></tr></table></td></tr></table></body></html>`;
}

// Greeting by name (from the profile; needs the service role key) and signature for customers.
// Internal notifications to the Bionostix team stay short.
async function recipientNames(recipients: string[]) {
  const names = new Map<string, string>();
  try {
    const { createAdminClient } = await import("@/lib/supabase/admin");
    const admin = createAdminClient();
    if (!admin) return names;
    const { data } = await admin.from("profiles").select("email, full_name").in("email", recipients);
    for (const r of (data ?? []) as { email: string | null; full_name: string | null }[]) {
      if (r.email && r.full_name?.trim()) names.set(r.email.toLowerCase(), r.full_name.trim());
    }
  } catch (err) {
    console.error("[email] name lookup failed", err);
  }
  return names;
}

export function personalise(text: string, name: string | undefined, internal: boolean) {
  const cut = text.indexOf(FOOTER_START);
  const body = cut >= 0 ? text.slice(0, cut) : text;
  if (internal) return body;
  const greeting = /^(Dear|Hello)\b/.test(body) ? "" : `${name ? `Dear ${name}` : "Hello"},\n\n`;
  return `${greeting}${body}\n\nKind regards\nYour Bionostix Germany team`;
}

export type EmailAttachment = { filename: string; content: Buffer; contentType?: string };

export async function sendEmail({ to, subject, text, attachments }: { to: string[]; subject: string; text: string; attachments?: EmailAttachment[] }) {
  const recipients = [...new Set(to.filter(Boolean))];
  const user = process.env.SMTP_USER;
  const pass = process.env.SMTP_PASS;
  if (!user || !pass || recipients.length === 0) {
    console.info(`[email skipped${user && pass ? "" : ": no SMTP_USER/SMTP_PASS"}] ${subject} -> ${recipients.join(", ")}`);
    return;
  }
  try {
    const port = Number(process.env.SMTP_PORT ?? 587);
    const transport = nodemailer.createTransport({
      host: process.env.SMTP_HOST ?? "smtp.ionos.de", port, secure: port === 465, auth: { user, pass },
    });
    const admins = new Set(adminEmails().map((a) => a.toLowerCase()));
    const names = await recipientNames(recipients.filter((r) => !admins.has(r.toLowerCase())));
    const cleanSubject = subject.replace(/[\r\n]+/g, " ");
    // The mailbox sends; each recipient gets the mail separately, so nobody sees the other addresses
    for (const recipient of recipients) {
      const internal = admins.has(recipient.toLowerCase());
      const body = personalise(text, names.get(recipient.toLowerCase()), internal);
      const cut = text.indexOf(FOOTER_START);
      const plain = body + (cut >= 0 ? text.slice(cut) : "");
      await transport.sendMail({
        from: `${FROM_NAME} <${user}>`, replyTo: REPLY_TO, to: recipient, subject: cleanSubject,
        text: plain, html: renderEmailHtml(cleanSubject, body), attachments,
      });
    }
  } catch (err) {
    // A failed email must never break the action the user took
    console.error(`[email failed] ${subject}`, err);
  }
}

// Admin: opens the company card directly (02.12.2026)
const adminCompany = (id: string) => `${SITE}/admin?open=${id}#company-${id}`;

const footer = `\n\nBionostix Germany · The European trading arm of the Bionostix Group\n${COMPANY.owner}, trading as ${COMPANY.name} · ${COMPANY.street}, ${COMPANY.city}, ${COMPANY.country}\n${SITE}`;

// Marketplace orders. Texts never name the other side: buyers and sellers stay anonymous until acceptance / invoice.
const orderLink = (side: "buyer" | "seller", id: string) => `${SITE}${side === "buyer" ? "/portal/requests/" : "/portal/sell/orders/"}${id}`;
export const orderEmails = {
  requested: (n: string, product: string, qty: number, id: string, proposal: string | null = null) => ({
    subject: `New binding request ${n}: ${qty} × ${product}${proposal ? ` (price proposal ${proposal})` : ""}`,
    text: `A verified buyer sent you a binding request for ${qty} packs of ${product}.${proposal ? ` The buyer proposes a price of ${proposal} per pack.` : ""}\n\nPlease accept, decline or make a counter-offer: ${orderLink("seller", id)}${footer}`,
  }),
  countered: (n: string, product: string, id: string) => ({
    subject: `Counter-offer for your request ${n}`,
    text: `The seller made a counter-offer for your request ${n} (${product}).\n\nPlease accept or decline it: ${orderLink("buyer", id)}${footer}`,
  }),
  acceptedBuyer: (n: string, product: string, id: string) => ({
    subject: `Your request ${n} was accepted`,
    text: `Good news: the seller accepted your request ${n} (${product}). The contract is concluded.\n\nThe seller will now send you the invoice or order confirmation through the portal: ${orderLink("buyer", id)}${footer}`,
  }),
  acceptedSeller: (n: string, product: string, id: string) => ({
    subject: `Order ${n} concluded – buyer details available`,
    text: `The order ${n} (${product}) is concluded. You can now see the buyer's company details and licences in the portal.\n\nPlease issue your invoice or order confirmation to this company and upload it there: ${orderLink("seller", id)}${footer}`,
  }),
  requestedAdmin: (n: string, product: string, qty: number, id: string) => ({
    subject: `New binding request ${n}: ${qty} × ${product}`,
    text: `A buyer sent the binding request ${n} for ${qty} packs of ${product}. The seller has been notified.\n\n${SITE}/admin/requests/${id}${footer}`,
  }),
  acceptedAdmin: (n: string, product: string, total: string, commission: string, id: string) => ({
    subject: `Order ${n} concluded – commission ${commission}`,
    text: `Order ${n} (${product}) was concluded. Order value ${total}, commission ${commission}.\n\n${SITE}/admin/requests/${id}${footer}`,
  }),
  declined: (n: string, product: string, id: string) => ({
    subject: `Your request ${n} was declined`,
    text: `The seller declined your request ${n} (${product}).\n\nDetails: ${orderLink("buyer", id)}\nLooking for alternatives? ${SITE}/portal/catalog${footer}`,
  }),
  counterDeclined: (n: string, product: string, id: string) => ({
    subject: `Counter-offer for ${n} declined`,
    text: `The buyer declined your counter-offer for ${n} (${product}).\n\n${orderLink("seller", id)}${footer}`,
  }),
  withdrawn: (n: string, product: string, id: string) => ({
    subject: `Request ${n} withdrawn`,
    text: `The buyer withdrew the request ${n} (${product}). No action needed.\n\n${orderLink("seller", id)}${footer}`,
  }),
  document: (n: string, kind: string, id: string) => ({
    subject: `New document for order ${n}: ${kind}`,
    text: `A new document (${kind}) was added to order ${n}.\n\n${orderLink("buyer", id)}${footer}`,
  }),
  documentForSeller: (n: string, kind: string, id: string) => ({
    subject: `New document for order ${n}: ${kind}`,
    text: `The buyer added a document (${kind}) to order ${n}.\n\n${orderLink("seller", id)}${footer}`,
  }),
  progress: (n: string, status: string, tracking: string | null, id: string) => ({
    subject: `Order ${n}: ${status}`,
    text: `Your order ${n} has a new status: ${status}.${tracking ? `\nTracking: ${tracking}` : ""}\n\n${orderLink("buyer", id)}${footer}`,
  }),
};

// Next step for a newly approved seller (11.12.2026): accept the seller terms in the portal. The commission is shown
// there with the terms, not in the email.
const sellerTermsStep = `Before you can publish listings and sell through the portal, please sign in and accept the seller terms: ${SITE}/portal/sell`;

export const emails = {
  newRequest: (number: string, company: string, lines: number, id: string) => ({
    subject: `New order request ${number} from ${company}`,
    text: `${company} sent order request ${number} with ${lines} line(s).\n\nOpen it: ${SITE}/admin/requests/${id}${footer}`,
  }),
  customerResponded: (number: string, company: string, accepted: boolean, id: string) => ({
    subject: accepted
      ? `${company} accepted the changes for ${number}: please send the proforma`
      : `${company} cancelled ${number}`,
    text: `${company} ${accepted ? "accepted the proposed changes for" : "cancelled"} request ${number}.\n\nOpen it: ${SITE}/admin/requests/${id}${footer}`,
  }),
  statusChanged: (number: string, statusLabel: string, hint: string, message: string | null, id: string) => ({
    subject: `Request ${number}: ${statusLabel}`,
    text: `Your request ${number} is now: ${statusLabel}.\n${hint}${message ? `\n\nMessage from Bionostix Germany:\n${message}` : ""}\n\nView your request: ${SITE}/portal/requests/${id}${footer}`,
  }),
  counterOffer: (number: string, changes: string, message: string | null, id: string) => ({
    subject: `Request ${number}: please accept the changes`,
    text: `We can supply your order request ${number} with the following changes:\n\n${changes}\n\nAll other lines are confirmed as requested.${message ? `\n\nMessage from Bionostix Germany:\n${message}` : ""}\n\nPlease accept the changes or cancel the request in the portal. After your acceptance we send the proforma invoice, which confirms your order.\n\nOpen your request: ${SITE}/portal/requests/${id}${footer}`,
  }),
  documentAdded: (number: string, docLabel: string, id: string) => ({
    subject: `Request ${number}: new document`,
    text: `A new document (${docLabel}) is available for your request ${number}.\n\nView it: ${SITE}/portal/requests/${id}${footer}`,
  }),
  accessApproved: (company: string, roles: { buyer: boolean; seller: boolean }) => ({
    subject: "Your access to the Bionostix Germany partner portal is active",
    text: `Your access for ${company} has been approved${roles.buyer && roles.seller ? " for buying and selling" : ""}.` +
      (roles.buyer ? ` You can now sign in, browse current availability and prices and send requests.` : "") +
      (roles.seller ? `\n\n${sellerTermsStep}` : `\n\nSign in: ${SITE}/portal`) + footer,
  }),
  // Selling approved later for a company that was already active (e.g. buyer first)
  sellerApproved: (company: string) => ({
    subject: "Selling approved – please accept the seller terms – Bionostix Germany partner portal",
    text: `Selling through the partner portal has been approved for ${company}.\n\n${sellerTermsStep}${footer}`,
  }),
  // Copy for the seller after accepting the seller terms in the portal, with the terms as PDF attachment
  sellerTermsAccepted: (company: string, pct: number, version: string, acceptedAt: string) => ({
    subject: "Your accepted seller terms – Bionostix Germany partner portal",
    text: `On ${acceptedAt} you accepted the seller terms (version ${version}) for ${company}, with a commission of ${pct} % ` +
      `of the net order value. The full text is attached to this email as PDF.\n\n` +
      `You can now publish listings: ${SITE}/portal/sell\n\nPlease keep this email and the attachment for your records.${footer}`,
  }),
  // Commission changed by Bionostix for an active seller (02.12.2026): confirm again before publishing
  commissionChanged: (company: string, pct: number) => ({
    subject: "Please confirm your new commission – Bionostix Germany partner portal",
    text: `As agreed, the commission for ${company} is now ${pct} % of the net order value for contracts concluded through the portal.\n\n` +
      `Please confirm it once after signing in; until then you cannot publish new listings: ${SITE}/portal/sell\n` +
      `Seller terms: ${SITE}/commission-agreement${footer}`,
  }),
  // New offer matching a buyer's search request (02.12.2026). Never names the seller.
  requestMatches: (items: { number: string; product: string; offer: string; kind: "exact" | "similar" | "direct" }[]) => ({
    subject: items.length === 1
      ? `New listing for your search request ${items[0].number}: ${items[0].offer}`
      : `${items.length} new listings for your search requests`,
    text: `A verified seller published ${items.length === 1 ? "a listing" : "listings"} matching your search request${items.length === 1 ? "" : "s"}:\n\n` +
      items.map((i) => `- ${i.number} ${i.product}: ${i.offer} (${i.kind === "direct" ? "made for your search request – you can confirm the order directly" : i.kind === "exact" ? "exact match" : "similar listing"})`).join("\n") +
      `\n\nView the listings and order: ${SITE}/portal/sourcing${footer}`,
  }),
  accessRejected: (company: string) => ({
    subject: "Your application for the Bionostix Germany partner portal",
    text: `Thank you for your interest. Unfortunately we cannot approve the access for ${company} at this time.\n\nIf you have questions or can provide further documents, please reply to this email.${footer}`,
  }),
  categoriesApproved: (company: string, list: string) => ({
    subject: "New product categories approved – Bionostix Germany partner portal",
    text: `For ${company} we approved: ${list}.\n\nSign in to use them: ${SITE}/portal${footer}`,
  }),
  // New search requests of a buyer (02.12.2026): to Bionostix with the company, to sellers of the category anonymously
  newProductRequestsAdmin: (company: string, products: string[]) => ({
    subject: `New search request(s) from ${company}: ${products.slice(0, 3).join(", ")}${products.length > 3 ? " …" : ""}`,
    text: `${company} is looking for:\n${products.map((p) => `- ${p}`).join("\n")}\n\nOpen them: ${SITE}/admin/sourcing${footer}`,
  }),
  newProductRequestsSeller: (products: string[]) => ({
    subject: `A buyer is looking for: ${products.slice(0, 3).join(", ")}${products.length > 3 ? " …" : ""}`,
    text: `A verified buyer published new search request(s) in your categories:\n${products.map((p) => `- ${p}`).join("\n")}\n\nSee the details and create a listing: ${SITE}/portal/sourcing?tab=market${footer}`,
  }),
  requestDeletedSeller: (items: { number: string; product: string; listing: string; ended: boolean }[]) => ({
    subject: `Search request closed: ${[...new Set(items.map((i) => i.number))].join(", ")}`,
    text:
      `The buyer has closed the following search request(s) and no longer needs the product. Thank you for your listing.\n` +
      items.map((i) => `- ${i.number} ${i.product}: your listing "${i.listing}" ` +
        (i.ended ? "was only visible to this buyer and has been ended." : "stays active and visible to all buyers.")).join("\n") +
      `\n\nOther buyers may be looking for the same or similar products. See all current search requests in your categories and create a listing: ${SITE}/portal/sourcing?tab=market&similar=1${footer}`,
  }),
  addressChanged: (company: string, address: string, id: string) => ({
    subject: `Address changed: ${company}`,
    text: `${company} changed its company address to:\n${address}\n\nReview it: ${adminCompany(id)}${footer}`,
  }),
  licenceUploaded: (company: string, fileName: string, id: string) => ({
    subject: `New licence uploaded: ${company}`,
    text: `${company} uploaded a new licence (${fileName}).\n\nPlease check it and enter the new validity date: ${adminCompany(id)}${footer}`,
  }),
  newSourcing: (number: string, company: string, product: string) => ({
    subject: `New sourcing request ${number} from ${company}`,
    text: `${company} is looking for: ${product}\n\nOpen it: ${SITE}/admin/sourcing${footer}`,
  }),
  sourcingUpdate: (number: string, product: string, statusLabel: string, reply: string | null) => ({
    subject: `Sourcing request ${number}: ${statusLabel}`,
    text: `Your sourcing request ${number} (${product}) is now: ${statusLabel}.${reply ? `\n\nMessage from Bionostix Germany:\n${reply}` : ""}\n\nView it: ${SITE}/portal/sourcing${footer}`,
  }),
  newApplication: (company: string, country: string, roles: string, id: string, referrer?: string | null) => ({
    subject: `New access request: ${company}`,
    text: `${company} (${country}) requested access as ${roles} and uploaded its documents.${referrer ? `\nReferred by: ${referrer}` : ""}\n\nReview it: ${adminCompany(id)}${footer}`,
  }),
  // Copy of what the applicant accepted (proof of consent, SPEC.md Registrierung)
  agreementsAccepted: (name: string, version: string, acceptedAt: string, buyer: boolean, seller: boolean) => ({
    subject: "Your application and accepted agreements – Bionostix Germany partner portal",
    text:
      `Dear ${name},\n\nthank you for your application. We are now verifying your company and will inform you by email.\n\n` +
      `On ${acceptedAt} you accepted the following agreements (version ${version}). The full texts are attached to this email as PDF:\n` +
      `- Terms of use, including the confidentiality and non-circumvention agreement\n` +
      (buyer ? `- Buyer terms\n` : "") +
      (seller ? `\nSelling: after verifying your company, we agree the seller terms with you; you accept them in the portal at your first sign-in after approval.\n` : "") +
      `\nPlease keep this email and the attachments for your records.${footer}`,
  }),
  offersPrepared: (count: number) => ({
    subject: `Bionostix prepared ${count} listing(s) for you – please check and publish`,
    text:
      `Bionostix Germany uploaded your stock list for you and prepared ${count} listing(s). They are not visible to buyers yet.\n\n` +
      `Please check them and publish: ${SITE}/portal/sell${footer}`,
  }),
  requestsPrepared: (count: number) => ({
    subject: `Bionostix prepared ${count} search request(s) for you – please confirm`,
    text:
      `Bionostix Germany uploaded your list of wanted products and prepared ${count} search request(s).\n\n` +
      `Please check and confirm them: ${SITE}/portal/sourcing${footer}`,
  }),
  // Referral programme (17.12.2026): reward ready after the commission for the first transaction was received
  referralRewardReady: (company: string, reward: string, hasBankDetails: boolean) => ({
    subject: `Your referral reward of ${reward} is ready – Bionostix Germany partner portal`,
    text:
      `Thank you for referring ${company}. Its first transaction through the partner portal is completed, and your ` +
      `referral reward of ${reward} (net) is ready for payout.\n\n` +
      (hasBankDetails
        ? `We will settle it by credit note to the bank account you entered. You can check it here: ${SITE}/portal/refer`
        : `Please enter the bank account for the payout: ${SITE}/portal/refer`) +
      `\n\nReferral terms: ${SITE}/referral-terms${footer}`,
  }),
  // Credit note (Gutschrift) for a referral reward, PDF attached
  referralCreditNote: (number: string, total: string, method: "transfer" | "offset") => ({
    subject: `Credit note ${number} for your referral reward – Bionostix Germany partner portal`,
    text:
      `Attached is our credit note ${number} for your referral reward. Amount: ${total}.\n\n` +
      (method === "transfer"
        ? "We will transfer the amount to the bank account you entered in the portal within the next days."
        : "As agreed, we set the amount off against your next commission invoice.") +
      `\n\nYou can download the credit note at any time on Refer a partner: ${SITE}/portal/refer\n\n` +
      `Please let us know without delay if anything in the credit note is incorrect.${footer}`,
  }),
  // Commission invoice to the seller (text approved by Jan 17.12.2026), PDF attached
  commissionInvoice: (v: {
    number: string; orderNumber: string; product: string; date: string; orderValue: string; pct: string;
    commission: string; vat: string; total: string; due: string; holder: string; iban: string | null; bic: string | null;
  }) => ({
    subject: `Commission invoice ${v.number} for order ${v.orderNumber} – Bionostix Germany partner portal`,
    text:
      `Order ${v.orderNumber} (${v.product}) was concluded through the partner portal. Attached is our commission invoice as PDF.\n\n` +
      `- Invoice number: ${v.number}\n- Invoice date: ${v.date}\n- Order value (net): ${v.orderValue}\n` +
      `- Commission (${v.pct} %): ${v.commission}\n- VAT: ${v.vat}\n- Amount due: ${v.total}\n- Due date: ${v.due} (14 days)\n\n` +
      `Please transfer the amount to:\n- Account holder: ${v.holder}\n` +
      (v.iban ? `- IBAN: ${v.iban}\n` : "") + (v.bic ? `- BIC: ${v.bic}\n` : "") + `- Reference: ${v.number}\n\n` +
      `You can also find this invoice and all earlier ones in the portal under My company → Invoices: ${SITE}/portal/company?tab=invoices${footer}`,
  }),
  // Cancellation invoice (Stornorechnung), PDF attached
  cancellationInvoice: (number: string, cancels: string, orderNumber: string) => ({
    subject: `Cancellation invoice ${number} for invoice ${cancels} – Bionostix Germany partner portal`,
    text:
      `Attached is our cancellation invoice ${number}. It cancels our commission invoice ${cancels} for order ${orderNumber} in full. ` +
      `No payment is due for the cancelled invoice; if you have already paid it, we will refund the amount.\n\n` +
      `All your invoices: ${SITE}/portal/company?tab=invoices${footer}`,
  }),
  newsletterConfirm: (name: string, token: string) => ({
    subject: "Please confirm your newsletter subscription – Bionostix Germany",
    text:
      `Dear ${name},\n\nthank you for your interest in news and offers from Bionostix Germany. ` +
      `To protect your email address, we only send the newsletter after you confirm the subscription (double opt-in).\n\n` +
      `Please confirm your subscription: ${SITE}/newsletter/confirm?token=${token}\n\n` +
      `You can unsubscribe at any time with the link in every newsletter or here: ${SITE}/newsletter/unsubscribe?token=${token}\n\n` +
      `If you did not ask for this, simply ignore this email: you will not receive any newsletter. ` +
      `This confirmation is separate from your access request to the partner portal.${footer}`,
  }),
};

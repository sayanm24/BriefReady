import type { ReviewItem } from '../types';

// Deterministic "What to build" hints: plain rules on the item text and the client's quotes.
// Hints never change status or quotes; they only describe what a stated fact implies.

export type HintInput = Pick<ReviewItem, 'text' | 'status'> &
  Partial<Pick<ReviewItem, 'quotes' | 'category'>>;

type Rule = (s: string) => string | null;

const NUMBER_WORDS: Record<string, number> = {
  one: 1,
  two: 2,
  three: 3,
  four: 4,
  five: 5,
  six: 6,
  seven: 7,
  eight: 8,
  nine: 9,
  ten: 10,
  twelve: 12,
  twenty: 20,
};
const NUM = `(\\d+|${Object.keys(NUMBER_WORDS).join('|')})`;

function toNumber(raw: string | undefined): number | null {
  if (!raw) return null;
  const n = /^\d+$/.test(raw) ? Number(raw) : NUMBER_WORDS[raw.toLowerCase()];
  return n ?? null;
}

const LANGUAGES = [
  'English',
  'Hindi',
  'Malayalam',
  'Odia',
  'Tamil',
  'Telugu',
  'Kannada',
  'Bengali',
  'Marathi',
  'Gujarati',
  'Punjabi',
  'Urdu',
  'Assamese',
];

function joinList(parts: string[]): string {
  if (parts.length <= 1) return parts.join('');
  return `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1] ?? ''}`;
}

const ROLE = '(staff|agents?|teachers?|admins?|partners?|owners?|managers?|editors?)';
const VERB = '(add|edit|upload|manage|delete|post|update|remove)(?:s|es|ed|ing)?';
const STOP = new Set([
  'from',
  'on',
  'at',
  'via',
  'in',
  'by',
  'with',
  'themselves',
  'himself',
  'herself',
  'myself',
  'ourselves',
  'like',
  'maybe',
  // A trailing clause ("without calling me", "so that ...") is not part of what they edit.
  'without',
  'so',
  'because',
  'since',
  'when',
  'whenever',
  'if',
  'but',
  'instead',
]);
const FILLER = new Set([
  'the',
  'their',
  'his',
  'her',
  'our',
  'my',
  'its',
  'own',
  'easily',
  'quickly',
  'directly',
  'also',
]);

function adminHint(s: string): string | null {
  const m = new RegExp(`(?:\\b${NUM}\\s+)?\\b${ROLE}\\b[^.;]*?\\b${VERB}\\b([^.;]*)`, 'i').exec(s);
  if (!m) return null;
  const count = toNumber(m[1]);
  const roleRaw = (m[2] ?? '').toLowerCase();
  const role = roleRaw === 'staff' ? 'staff' : roleRaw.replace(/s$/, '');
  const plural = roleRaw !== role || (count ?? 0) > 1;
  const words: string[] = [(m[3] ?? '').toLowerCase()];
  for (const w of (m[4] ?? '').split(/[\s,]+/).filter(Boolean)) {
    const lw = w.toLowerCase();
    if (STOP.has(lw)) break;
    if (FILLER.has(lw)) continue;
    const verb = /^(add|edit|upload|manage|delete|post|update|remove)(?:s|es|ed|ing)?$/.exec(lw);
    words.push(verb?.[1] ?? lw);
    if (words.length >= 5) break;
  }
  const who = `${count ? `${count} ` : ''}${role} login${plural ? 's' : ''}`;
  return `Admin panel with ${who} to ${words.join(' ')}`;
}

function messagingHint(s: string): string | null {
  if (!/\b(remind\w*|notif\w*|confirmation|alerts?|sent|send|receipts?|results?)\b/i.test(s))
    return null;
  const providers: string[] = [];
  if (/\bwhats\s?app\b/i.test(s)) providers.push('WhatsApp Business API');
  if (/\bsms\b|\btext message/i.test(s)) providers.push('an SMS provider');
  if (/\be-?mail(ed)?\b/i.test(s)) providers.push('an email service');
  if (providers.length === 0) return null;
  if (/\bremind|\bbefore\b|\bdays?\b|\bhours?\b/i.test(s))
    return `Scheduled reminders via ${joinList(providers)}`;
  return `Automatic messages via ${joinList(providers)}`;
}

function authHint(s: string): string | null {
  if (!/\blog\s?-?in\b|\blogs in\b|\bsign\s?-?in\b|\bsign up\b|\botp\b|\bpassword\b/i.test(s))
    return null;
  if (/\be-?mail\b[^.]{0,15}\botp\b|\botp\b[^.]{0,15}\be-?mail/i.test(s))
    return 'Login with a one-time code sent by email';
  if (/\botp\b/i.test(s)) return 'Login with mobile number and OTP, using an SMS OTP provider';
  if (/\bsso\b/i.test(s)) return 'Single sign-on through the named provider, no passwords stored';
  if (/\bgoogle\b/i.test(s)) return 'Google sign-in for user accounts';
  if (/\bpassword\b/i.test(s)) return 'Email and password login with a password reset flow';
  return null;
}

function integrationHint(s: string): string | null {
  const named: [RegExp, string][] = [
    [/\bzoho\b/i, 'Zoho CRM'],
    [/\bhubspot\b/i, 'HubSpot'],
    [/\bsalesforce\b/i, 'Salesforce'],
    [/\bstripe\b/i, 'Stripe'],
    [/\bgoogle calendar\b/i, 'Google Calendar'],
    [/\bgoogle sheets?\b/i, 'Google Sheets'],
  ];
  const tools = named.filter(([re]) => re.test(s)).map(([, name]) => name);
  if (tools.length === 0 && /\bcrm\b/i.test(s)) tools.push('the CRM');
  // Stripe alone is a payment, not a data integration.
  if (
    tools.length === 0 ||
    (tools.length === 1 && tools[0] === 'Stripe' && !/\bpull|\bsync|\bdata\b/i.test(s))
  )
    return null;
  const list = joinList(tools);
  if (/\blead|enquir/i.test(s)) return `Form that pushes each lead into ${list} via its API`;
  return `API integration${tools.length > 1 ? 's' : ''} with ${list}`;
}

function languageHint(s: string): string | null {
  const found = LANGUAGES.filter((l) => new RegExp(`\\b${l}\\b`, 'i').test(s));
  if (found.length >= 2 || (found.length === 1 && /\blanguages?\b/i.test(s)))
    return `Translations for ${joinList(found)}, with a language switch`;
  return null;
}

function qrHint(s: string): string | null {
  if (!/\bqr\b/i.test(s)) return null;
  const m = new RegExp(`\\b${NUM}\\s+tables\\b`, 'i').exec(s);
  const n = toNumber(m?.[1]);
  const target = /\bmenu\b/i.test(s) ? 'the menu page' : 'its page';
  if (/\btables?\b/i.test(s))
    return n
      ? `${n} QR codes, one per table, each linking to ${target}`
      : `One QR code per table, linking to ${target}`;
  return `One QR code per item, linking to ${target}`;
}

const RULES: Rule[] = [
  // Specific, high-signal rules first; first match wins.
  (s) =>
    /\bkitchen\b.*\b(tablet|screen|display)\b|\b(tablet|screen)\b.*\bkitchen\b/i.test(s)
      ? 'Live order screen for the kitchen that updates as orders arrive'
      : null,
  qrHint,
  (s) =>
    /\b(lms|recorded (lectures?|lessons?|classes)|video (lessons?|lectures?|courses?))\b/i.test(
      s,
    ) && /\b(tests?|quiz(zes)?|exams?)\b/i.test(s)
      ? 'Video lessons with student logins, plus a test engine with scoring'
      : null,
  (s) =>
    /\bmock tests?\b|\bnegative marking\b/i.test(s)
      ? 'Test engine with timer, scoring and negative marking'
      : null,
  (s) =>
    /\bmonthly\b.*\bdonat|\brecurring\b|\bsubscriptions?\b/i.test(s)
      ? 'Recurring payments (subscriptions) through the payment provider, plus one-time payments'
      : null,
  (s) =>
    /\bfcra\b/i.test(s)
      ? 'Separate FCRA bank account and foreign-currency payment flow, if added'
      : null,
  (s) =>
    /\b80\s?g\b/i.test(s)
      ? 'Auto-generated 80G receipt for each donation, emailed to the donor'
      : null,
  (s) => (/\brera\b/i.test(s) ? 'RERA number shown on every page, e.g. in the site footer' : null),
  (s) => {
    const m = /\b(GSTIN|PAN|GST number)\b/i.exec(s);
    return m ? `${m[1]} field on each record, with format validation` : null;
  },
  (s) => (/\bdpdp\b/i.test(s) ? 'Consent screen and data-deletion flow for DPDP compliance' : null),
  (s) =>
    /\bdata\b.*\bindia\b|\bindia\b.*\bdata\b/i.test(s)
      ? 'India-region hosting (e.g. AWS Mumbai) for all stored data'
      : null,
  (s) =>
    /\bandroid\b.*\b(iphone|ios)\b|\b(iphone|ios)\b.*\bandroid\b/i.test(s)
      ? /\b(browser|desktop|web)\b/i.test(s)
        ? 'Cross-platform app (React Native or Flutter) plus a web admin panel'
        : 'Cross-platform app built once with React Native or Flutter'
      : null,
  (s) =>
    /\bsame time\b|\bat once\b|\bconcurrent|\bpeak\b/i.test(s)
      ? 'Load testing and auto-scaling for peak traffic'
      : null,
  (s) =>
    /\b(too )?slow\b|\bfast\b/i.test(s) ? 'Fast pages: compressed images, caching and a CDN' : null,
  (s) =>
    /\b(download\w*|screen-?record\w*)\b/i.test(s) && /\bvideos?\b/i.test(s)
      ? 'Protected video streaming with expiring links; screen recording can only be discouraged'
      : null,
  (s) =>
    /\blive (classes|class|sessions?)\b/i.test(s)
      ? 'Live classes through a streaming tool like Zoom or YouTube Live'
      : null,
  (s) =>
    /\bexport\w*\b/i.test(s) && /\b(csv|excel|pdf|report)\b/i.test(s)
      ? 'Export button that downloads the data as a CSV file'
      : null,
  (s) =>
    /\bimport(ed|ing)?\b|\bexcel\b|\bcsv\b/i.test(s)
      ? 'Data import tool to load records from an Excel or CSV file'
      : null,
  languageHint,
  integrationHint,
  (s) =>
    /\bwordpress\b/i.test(s)
      ? 'Built inside the existing WordPress site as a plugin or page'
      : null,
  adminHint,
  (s) =>
    /\badmin (screen|panel|dashboard)\b/i.test(s)
      ? 'Admin panel with staff login and role-based access'
      : null,
  authHint,
  messagingHint,
  (s) =>
    /\b(upi|checkout|payment gateway|online payment|card payment|pay online|by card|deposit)\b/i.test(
      s,
    )
      ? `Payment gateway (e.g. ${/\b(upi|razorpay|rs\.?|inr|₹|lakh)\b/i.test(s) ? 'Razorpay' : /\bsquare\b/i.test(s) ? 'Square' : 'Stripe'}) with an order record for each payment`
      : null,
  (s) =>
    /\border(s|ing)? (online|from)\b/i.test(s)
      ? 'Order form with a cart that saves each order record'
      : null,
  (s) =>
    /\b\d+-minute\b/i.test(s) ? 'Slot length set per service type in the booking calendar' : null,
  (s) =>
    /\bblock(ing)? out\b|\bholidays?\b/i.test(s)
      ? 'Blocked-time entries in the booking calendar for breaks and holidays'
      : null,
  (s) =>
    /\bavailab/i.test(s) && /\b(doctors?|staff|slots?|day)\b/i.test(s)
      ? 'Daily availability per person, used to filter who can be booked'
      : null,
  (s) =>
    /\bwidget\b/i.test(s) && /\b(book\w*|appointments?)\b/i.test(s)
      ? 'Embed the existing booking widget on the site; no custom booking system'
      : null,
  (s) =>
    /\bwhatsapp\b/i.test(s) && /\bbook\w*/i.test(s)
      ? 'WhatsApp button that opens a chat with the owner for bookings; no booking system'
      : null,
  (s) =>
    /\bbook\w*/i.test(s) &&
    !/\b(?:slots?|availab\w*|calendar|appointments?|reschedul\w*)\b/i.test(s)
      ? 'Simple booking request form (name, date, time, number of guests) sent to the owner'
      : null,
  (s) =>
    /\b(book(ing|ings)?|appointments?|slots?|reschedul\w*)\b/i.test(s)
      ? 'Booking calendar with time slots and availability rules'
      : null,
  (s) =>
    /\brsvp\b/i.test(s) ? "RSVP form saving each guest's reply, with a list for the host" : null,
  (s) =>
    /\b(live|real[- ]time)\b/i.test(s) && /\bmap\b/i.test(s)
      ? 'Live map with positions refreshed from the tracking data'
      : null,
  (s) => (/\bmap\b/i.test(s) ? 'Embedded map (e.g. Google Maps) of the location' : null),
  (s) =>
    /\b(filters?|filtering|search)\b/i.test(s)
      ? 'Search and filters on the records, one field per filter'
      : null,
  (s) =>
    /\bfloor plans?\b/i.test(s)
      ? /\b(?:listings?|propert\w*|flats?|apartments?|real estate)\b/i.test(s)
        ? 'Image storage per listing for the photo gallery and floor plan'
        : 'Secure file upload with storage per client account'
      : null,
  (s) =>
    /\bvideos?\b|\brecorded lectures?\b/i.test(s)
      ? 'Video storage with streaming through a CDN'
      : null,
  (s) =>
    /\b(photos?|gallery|images?|pictures?)\b/i.test(s)
      ? 'Image upload and storage, shown as a gallery'
      : null,
  (s) =>
    /\buploads?\b/i.test(s) && /\b(invoices?|documents?|files?|pdfs?)\b/i.test(s)
      ? 'File upload with secure storage, linked to each record'
      : null,
  (s) =>
    /\blog(ged)?\b/i.test(s) && /\b(date|time)\b/i.test(s)
      ? 'Log table recording each event with date and time'
      : null,
];

// Items that only say who supplies, approves or pays, or when, carry nothing to build.
const NOT_BUILDABLE =
  /\b(provides?|supplies|supply|writes|signs? off|approves?|owns|milestones?|deadline)\b/i;

export function buildHint(item: HintInput): string | null {
  if (item.status === 'missing') return null;
  if (item.category && item.category !== 'features' && item.category !== 'deliverables')
    return null;
  if (/^Not included/i.test(item.text)) return null;
  if (NOT_BUILDABLE.test(item.text)) return null;
  if (/\bbudget\b/i.test(item.text) && !/\bfilters?\b/i.test(item.text)) return null;
  const source = [item.text, ...(item.quotes ?? []).map((q) => q.text)].join(' . ');
  for (const rule of RULES) {
    const hint = rule(source);
    if (hint) return hint;
  }
  return null;
}

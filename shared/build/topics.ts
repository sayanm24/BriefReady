import type { CategoryId, ItemStatus, Priority } from '../categories';
import type { EditableQuestion } from '../briefModel';
import { DATE_RE, DEADLINE_RE, MONEY_RE } from './patterns';

// A decision most projects need. The client has "covered" it when `present` matches what they wrote;
// it only applies to a project when `relevant` (if set) matches too. `asks` spots a question or open item
// that is already about this topic, so the same thing is never asked twice.
export interface Topic {
  id: string;
  category: CategoryId;
  priority: Priority;
  present: RegExp;
  relevant?: RegExp;
  asks: RegExp;
  // Covered without the wording when this many points in these categories are confirmed.
  confirmedEnough?: { categories: readonly CategoryId[]; count: number };
  missing: string;
  question: string;
  why: string;
}

export interface TopicItem {
  status: ItemStatus;
  category: CategoryId;
  text: string;
}

const SOFTWARE =
  /\b(apps?|application|web app|portal|platform|system|tool|software|dashboard|lms|crm|erp|booking|(?:online|kirana|grocery|general|medical|my|our|a|an|e-?commerce) stores?|shop|marketplace)\b/i;
const BUILT =
  /\b(website|web site|site|apps?|application|portal|platform|system|tool|software|dashboard|lms|(?:online|kirana|grocery|general|medical|my|our|a|an|e-?commerce) stores?|shop|landing page|marketplace)\b/i;

// Ordered by importance: Basic mode and question padding take topics from the top.
export const TOPICS: readonly Topic[] = [
  {
    id: 'budget',
    category: 'open_decisions',
    priority: 'high',
    present: new RegExp(`\\bbudget|${MONEY_RE.source}`, 'i'),
    asks: /\bbudget\b|how much (?:can|do|would|will) you (?:spend|pay)|most you can spend/i,
    missing: 'Budget not stated',
    question: 'What budget do you have in mind for this project?',
    why: 'The budget decides what can be built.',
  },
  {
    id: 'deadline',
    category: 'dates',
    priority: 'high',
    present: new RegExp(`${DATE_RE.source}|${DEADLINE_RE.source}`, 'i'),
    asks: /\bdeadline\b|ready by|(?:which|what)(?: exact)? date|\blaunch date|go[- ]live|\bwhen\b[^?]*\b(?:live|ready|launch|done|finished)\b|\burgent|\basap\b/i,
    missing: 'Deadline not stated',
    question: 'Is there a date this needs to be ready by?',
    why: 'A deadline shapes the plan and the price.',
  },
  {
    id: 'scope',
    category: 'deliverables',
    priority: 'high',
    relevant: BUILT,
    present:
      /\b(?:\d+|one|two|three|four|five|six|seven|eight|nine|ten|single)[- ](?:pages?|screens?|sections?|features?|modules?)\b|\bone[- ]pager?\b|\blanding page\b|following (?:pages|screens|features)/i,
    confirmedEnough: { categories: ['deliverables', 'features'], count: 3 },
    asks: /how many (?:pages|screens|features)|which features|what features|features (?:the app|it) (?:must|should)/i,
    missing: 'Number of pages or screens not stated',
    question:
      'Roughly how many pages or screens do you expect, and which features must be in the first version?',
    why: 'The size of the job sets the price and the timeline.',
  },
  {
    id: 'hipaa',
    category: 'constraints',
    priority: 'medium',
    relevant: /\bhipaa\b/i,
    present: /\bBAA\b|business associate/i,
    asks: /\bBAA\b|patient data is stored/i,
    missing: 'HIPAA details (BAA, where patient data is stored) not stated',
    question:
      'For HIPAA, should hosting be with a provider that signs a BAA, and are there rules on where patient data is stored or how access is logged?',
    why: 'HIPAA decides the hosting, data storage and audit work.',
  },
  {
    id: 'legal',
    category: 'constraints',
    priority: 'medium',
    relevant:
      /\bcredit cards?\b|\bloans?\b|\binterest rates?\b|\binsurance\b|\bmutual funds?\b|\binvestments?\b/i,
    present:
      /\blegal (?:text|copy|wording)|\bdisclaimers?\b|\bdisclosures?\b|\bterms and conditions\b|\bt&c/i,
    asks: /legal text|disclaimer|interest rates?/i,
    missing: 'Required legal text (fees, rates, terms) not stated',
    question:
      'Is there legal text that must appear on the page (fees, interest rates, terms), and who will provide it?',
    why: 'Financial products usually need approved legal wording on the page.',
  },
  {
    id: 'payments',
    category: 'features',
    priority: 'high',
    relevant:
      /\b(sell|selling|buy|buying|orders?|ordering|shop|online store|e-?commerce|checkout|cart|donat\w*|donors?|fees?|subscriptions?|tickets?|kirana|products?(?!\s+(?:owner|manager|hunt|team|designer))|delivery|swiggy|zomato|amazon|flipkart)\b/i,
    present:
      /\bpay(?:ments?|s)?\b|\bupi\b|razorpay|paytm|phonepe|stripe|paypal|gateway|cash on delivery|\bcod\b|net ?banking|\bcheckout\b/i,
    asks: /\bpay|\bupi\b|gateway|cash on delivery/i,
    missing: 'How customers pay not stated',
    question:
      'How should customers pay (UPI, cards, cash on delivery), and do you already have a payment gateway such as Razorpay?',
    why: 'Online payment needs a gateway account and changes the checkout work.',
  },
  {
    id: 'login',
    category: 'features',
    priority: 'medium',
    relevant: SOFTWARE,
    present:
      /\blog ?in|\blogins?\b|sign[- ]?(?:up|in)\b|\bregist(?:er|ration)\b|\baccounts?\b|password|\botp\b|authenticat\w*|\bauth\b|\bsso\b|\bmembers?\b|\bpatient portal\b|\bparent portal\b|\bclient portal\b/i,
    asks: /log ?in|sign[- ]?(?:up|in)|password|\botp\b/i,
    missing: 'Whether users need to log in not stated',
    question: 'Will users need to log in? If yes, with what (email + password, OTP, Google)?',
    why: 'Login and accounts add screens, security work and cost.',
  },
  {
    id: 'platforms',
    category: 'open_decisions',
    priority: 'medium',
    relevant: /\b(apps?|application|mobile)\b/i,
    present:
      /android|\bios\b|iphone|play store|app store|web[- ]based|web app|browser|website|\bsite\b|desktop|mobile site|\bpwa\b|landing page|dashboard|portal|mobile (?:view|version)|(?:no|not|don'?t|do not)\b[^.]{0,25}\b(?:mobile|native) app/i,
    asks: /android|iphone|\bios\b|platform/i,
    missing: 'Platforms (web, Android, iOS) not stated',
    question: 'Should this be a website, an Android app, an iPhone app, or a mix of these?',
    why: 'Each platform adds build and testing work.',
  },
  {
    id: 'content',
    category: 'responsibilities',
    priority: 'medium',
    relevant:
      /\b(website|web site|site|apps?|portal|store|shop|landing page|page|brand\w*|logo|catalogue|menu|blog)\b/i,
    present:
      /content|photos?|\bcopy\b|\btext\b|images?|logo|pictures?|videos?|wording|catalogue|\bdata\b|figma|brand kit|we(?:'ll| will) (?:send|provide|supply|write)/i,
    asks: /content|photos|who will (?:write|provide)/i,
    missing: 'Who provides the content is not stated',
    question: 'Who will provide the text, photos and other content?',
    why: 'Content is often the slowest part to arrive.',
  },
  {
    id: 'roles',
    category: 'features',
    priority: 'medium',
    relevant:
      /\b(portal|platform|system|tool|software|dashboard|lms|crm|erp|marketplace)\b|\b(staff|team|employees?|teachers?|doctors?|agents?|vendors?|sellers?)\b/i,
    present:
      /\broles?\b|permissions?|access levels?|\b(?:staff|admins?|teachers?|managers?|doctors?|front-desk staff) can\b|\badmin panel where\b|\bonly (?:the )?(?:\w+ )?(?:admins?|owners?|partners?|managers?|staff|teachers?|doctors?) (?:can|will|may)\b|\b(?:can|cannot|can't) (?:add|edit|delete|see|view|approve)\b/i,
    asks: /who should be able|roles?\b|permission/i,
    missing: 'Who can add, edit or delete records not stated',
    question:
      'Who on your side should be able to change things in the system (menu, prices, orders): everyone, or only certain people?',
    why: 'User roles change the screens and the security rules.',
  },
  {
    id: 'admin',
    category: 'responsibilities',
    priority: 'medium',
    relevant:
      /\b(apps?|website|site|portal|platform|store|shop|menu|catalogue|listings?|blog|products?|marketplace)\b/i,
    present:
      /\badmin|dashboard|\bcms\b|back[- ]?end|\bmanage\b|(?:add|edit|delete|update|upload|change)(?: or \w+)? (?:the |our |new )?(?:products?|items?|menu|prices?|listings?|content|videos?|posts?|photos?|clients?|records?)|(?:update|change) (?:it )?(?:ourselves|myself|themselves)|\b(?:staff|managers?|admins?|owners?|team|we|i|they)\s+(?:must|can|will|should|'ll)\s+(?:be able to\s+)?(?:edit|update|change)\b/i,
    asks: /admin|who will (?:add|update)|manage (?:the )?(?:content|products)/i,
    missing: 'Who manages the content day to day not stated',
    question:
      'Who will add and update products, prices or other content day to day, and do you need an admin panel for it?',
    why: 'Someone has to keep the content up to date after launch; this decides whether an admin panel is needed.',
  },
  {
    id: 'hosting',
    category: 'open_decisions',
    priority: 'low',
    relevant: BUILT,
    present:
      /\bhost(?:ing|ed|s)?\b|domain|server|\bdeploy|\baws\b|azure|\bgcp\b|cloud|godaddy|hostinger|vercel|netlify|siteground|shopify|squarespace|wix|firebase|\b[\w-]+\.(?:com|in|co\.uk|health|io|org|net)\b/i,
    asks: /hosting|domain/i,
    missing: 'Hosting not stated',
    question: 'Do you already have hosting and a domain, or should those be set up too?',
    why: 'Hosting affects cost and setup time.',
  },
  {
    id: 'approval',
    category: 'responsibilities',
    priority: 'medium',
    present:
      /signs?[- ]?off|approv\w*|decides?|project owner|product owner|final say|signs the contract|point of contact|in charge|(?:i|we)(?:'ll| will) (?:review|test)|\b(?:is|as|am) (?:the )?(?:\w+ )?owner\b|\(owner\)|\bowner:|final (?:call|decision)/i,
    asks: /approv|sign[- ]?off|final say|decision/i,
    missing: 'Who gives final approval not stated',
    question: 'Who gives the final approval on your side?',
    why: 'Knowing the decision maker avoids late changes.',
  },
  {
    id: 'integrations',
    category: 'features',
    priority: 'low',
    relevant:
      /\b(apps?|portal|platform|system|tool|booking|store|shop|orders?|lms|crm|appointments?|reminders?)\b/i,
    present:
      /\bsms\b|whatsapp|e-?mails?\b|notif\w*|alerts?|reminders?|\bpush\b|integrat\w*|\bapi\b|google|tally|zoho|razorpay|stripe|square|shopify|slack|airtable|hubspot|instagram|widget|dentally|calendar/i,
    asks: /notif|\bsms\b|whatsapp|integrat|connect (?:it )?to/i,
    missing: 'Notifications and integrations not stated',
    question:
      'Should it send notifications by SMS, WhatsApp or email, and does it need to connect to any tools you already use?',
    why: 'Messages and integrations have setup work and running costs.',
  },
  {
    id: 'languages',
    category: 'open_decisions',
    priority: 'low',
    relevant:
      /\b(customers?|students?|parents?|patients?|visitors?|public|users?|donors?|buyers?|guests?|tenants?|members?|apps?)\b/i,
    present:
      /hindi|english|tamil|telugu|marathi|bengali|bangla|gujarati|kannada|malayalam|punjabi|odia|urdu|languages?|multilingual|bilingual/i,
    asks: /language|hindi|english/i,
    missing: 'Languages not stated',
    question:
      'Which languages should it support: English only, or also Hindi or a regional language?',
    why: 'Each extra language adds translation and testing.',
  },
  {
    id: 'migration',
    category: 'open_decisions',
    priority: 'low',
    relevant:
      /\bexisting (?:data|records?|customers?|database|site|website|system)|\brecords?\b|excel|register|ledger|old (?:site|website|system)|\brevamp|\bredesign/i,
    present:
      /excel|spreadsheet|\bcsv\b|google sheets?|\bimport\w*|migrat\w*|transfer|move (?:over|our)|existing (?:data|records|database)|client data/i,
    asks: /existing data|import|migrat|excel|moved? (?:in|over)/i,
    missing: 'Moving existing data not stated',
    question:
      'Is there existing data (customers, products or records in Excel or an old system) that needs to be moved in?',
    why: 'Importing old data is extra work that is easy to miss.',
  },
  {
    id: 'maintenance',
    category: 'responsibilities',
    priority: 'low',
    relevant: BUILT,
    present:
      /mainten\w*|\bsupport\b|after (?:the )?(?:launch|go[- ]live|handover)|look after|\bamc\b|warranty|bug fix\w*|ongoing (?:help|changes)|first (?:month|year)/i,
    asks: /look after|mainten|fixes|backups/i,
    missing: 'Who looks after it after launch not stated',
    question:
      'Who will look after updates, fixes and backups once it is live, and should I quote for ongoing maintenance?',
    why: 'This affects hosting, updates and handover.',
  },
  {
    id: 'examples',
    category: 'open_decisions',
    priority: 'low',
    relevant:
      /\b(website|web site|site|apps?|(?:online|kirana|grocery|general|medical|my|our|a|an|e-?commerce) stores?|shop|brand\w*|logo|landing page|portfolio|look and feel)\b/i,
    present:
      /similar to|reference|inspir\w*|https?:\/\/|www\.|\b\w+\.(?:com|in|org|co)\b|\blike (?:the )?[A-Z][a-z]+|\blike (?:swiggy|zomato|amazon|flipkart|blinkit|zepto|uber|ola|airbnb|instagram|apple|nykaa|myntra)\b|\b[A-Z][a-z]+ (?:meets|x) [A-Z][a-z]+|\bvibes?\b|for example|e\.g\./,
    asks: /examples?\b|reference|look at|style you like|you like would help/i,
    missing: 'Reference examples not stated',
    question: 'Are there any apps or websites you like that I can look at for reference?',
    why: 'Examples make style preferences concrete.',
  },
];

// What kind of job this is, read from the message, so the standard questions fit it:
// no UPI or Hindi for a US clinic, no pages or hosting for a logo job, no app question when the
// client ruled the app out.
export interface Profile {
  india: boolean;
  branding: boolean;
  landing: boolean;
  internal: boolean;
  shop: boolean;
  webOnly: boolean;
  // A site of fixed pages: no accounts, records or admin panel.
  brochure: boolean;
  // A phone app with no website.
  app: boolean;
  // The client hosts it themselves (their own server, IT team or existing host).
  selfHosted: boolean;
  // The client wants it cheaper or low cost but named no figure.
  cheap: boolean;
}

const EXCLUDED_PHRASE_RE =
  /\b(?:no|not|nothing|without)\s+(?:a\s+|an\s+|any\s+)?[\w-]+(?:\s+[\w-]+)?|\b(?:don'?t|do not|doesn'?t)\s+(?:\w+\s+)?(?:need|want)\s+(?:a\s+|an\s+)?[\w-]+(?:\s+[\w-]+)?|\b[\w-]+\s+(?:view|version)\s+is not needed|\bnot doing (?:a\s+)?[\w-]+(?:\s+[\w-]+)?|\b(?:android|ios|web)\s+later\b[^.\n]*/gi;

export function profile(text: string): Profile {
  const kept = text.replace(EXCLUDED_PHRASE_RE, ' ');
  const india =
    /₹|\brs\.?\s?\d|\binr\b|lakhs?|\blacs?\b|crores?|\b\d+(?:\.\d+)?\s?l\b|\bupi\b|razorpay|paytm|\bindia|mumbai|delhi|bangalore|bengaluru|kolkata|chennai|hyderabad|pune|indore|bandra|jaipur|lucknow|ahmedabad|\.in\b|\bbhai\b|\bji\b/i.test(
      text,
    );
  const branding =
    /\b(logo|brand guide|brand identity|branding|business cards?|loyalty cards?|menu board|print-ready)\b/i.test(
      kept,
    ) && !/\b(website|web app|app|portal|store|dashboard|landing page|site)\b/i.test(kept);
  const landing = /\blanding page|one[- ]pager|\bwaitlist\b/i.test(kept);
  const internal =
    /\binternal\b|\bops (?:team|folks)\b|nothing customer-facing|for our (?:team|staff|ops)/i.test(
      text,
    );
  const shop =
    /\b(sell|selling|online store|e-?commerce|cart|checkout|catalog(?:ue)?|products?(?!\s+(?:owner|manager|hunt|team|designer))|shopify store|merch store)\b/i.test(
      kept,
    );
  const mobileOut =
    /\b(?:no|not|don'?t|do not)\b[^.]{0,30}\b(?:mobile|native|android|ios)\b|\bmobile (?:view|version)\b[^.]{0,15}\bnot\b|\bnot doing a mobile/i.test(
      text,
    );
  const webWords = /\b(website|site|landing page|dashboard|portal|web app)\b/i;
  const webOnly =
    mobileOut ||
    (!/\b(?:apps?|android|ios|iphone|mobile app)\b/i.test(kept) && webWords.test(kept));
  const brochure =
    /\b(website|web site|site|pages?)\b/i.test(kept) &&
    !/\b(portal|platform|system|web app|apps?|dashboard|store|shop|log ?ins?|(?:user|customer|member|patient|client) accounts?|(?<!newsletter )sign[- ]?ups?|members?|subscriptions?|marketplace|booking system)\b/i.test(
      kept,
    ) &&
    !shop &&
    !internal;
  const app =
    /\b(?:ios|android|iphone|mobile app|apps?)\b/i.test(kept) && !webWords.test(kept) && !branding;
  const selfHosted =
    /\b(?:we|our)\b[^.\n]{0,30}\bhost(?:s|ing|ed)?\b|\bhost(?:ed)? (?:on|with) (?!your)|\b(?:our )?it team\b[^.\n]{0,30}\bhosting\b/i.test(
      text,
    );
  const cheap =
    /\bcheap(?:er)?\b|\baffordable\b|\blow[- ]cost\b|\bbudget[- ]friendly\b/i.test(text) &&
    !new RegExp(MONEY_RE.source, 'i').test(text);
  return { india, branding, landing, internal, shop, webOnly, brochure, app, selfHosted, cheap };
}

// Which standard topics apply to which kind of job.
const APPLIES: Partial<Record<string, (p: Profile) => boolean>> = {
  scope: (p) => !p.branding,
  payments: (p) => !p.internal && !p.branding && !p.brochure,
  login: (p) => !p.branding && !p.landing && !p.brochure,
  platforms: (p) => !p.branding && !p.webOnly,
  roles: (p) => !p.branding && !p.landing && !p.internal && !p.brochure,
  admin: (p) => !p.branding && !p.landing && !p.internal && !p.brochure && !p.app,
  content: (p) => !p.app,
  hosting: (p) => !p.branding && !p.app,
  integrations: (p) => !p.branding && !p.landing,
  languages: (p) => p.india,
  migration: (p) => !p.branding && !p.landing,
  maintenance: (p) => !p.branding && !p.selfHosted,
};

// Who signed the message ("Thanks, Arjun (Operations Manager)"), to ask whether they approve.
export function signer(text: string): { name: string; role?: string } | null {
  const m =
    /(?:[Tt]hanks|[Tt]hank you|[Rr]egards|[Bb]est|[Cc]heers|[Ss]incerely)[,!]?\s*\n?\s*(?:Dr\.?\s+)?([A-Z][a-z]+)(?:\s+[A-Z][a-z]+)?\s*(?:\(([^)\n]+)\)|\n\s*([A-Z][\w ]{3,40}?)\s*(?:\n|$)|,\s*([A-Z][\w ]{3,40}?)(?:,|\n|$))?/.exec(
      text,
    );
  if (!m?.[1]) return null;
  const role = (m[2] ?? m[3] ?? m[4])?.trim();
  return {
    name: m[1],
    ...(role && /manager|director|founder|owner|head|lead|ceo|cto|coo/i.test(role) ? { role } : {}),
  };
}

// People the client mentions who might use the system, for the roles question.
const ACTORS_RE =
  /\b(parents?|teachers?|students?|patients?|doctors?|staff|customers?|members?|agents?|vendors?|sellers?|admins?|managers?)\b/gi;

// Question wording that depends on the job.
function fitted(topic: Topic, p: Profile, text: string): Topic {
  if (topic.id === 'payments') {
    const base = p.india
      ? topic.question
      : 'How should customers pay (card, Apple Pay or Google Pay, invoice), and do you already use a payment provider such as Stripe or Square?';
    if (/\bshopify\b/i.test(text))
      return {
        ...topic,
        priority: 'medium',
        question: `If it is not built on Shopify, how should customers pay, and do you already use a provider such as ${p.india ? 'Razorpay' : 'Stripe or Square'}?`,
      };
    return { ...topic, question: base };
  }
  if (topic.id === 'admin' && PLATFORM_RE.test(text))
    return {
      ...topic,
      question: 'Who will add and update the products and prices in the store day to day?',
    };
  if (topic.id === 'admin' && !p.shop)
    return {
      ...topic,
      question: 'Who will update the content day to day, and do you need an admin panel for it?',
    };
  if (topic.id === 'scope' && p.landing)
    return {
      ...topic,
      question: 'Which sections should the page have (for example hero, features, pricing, FAQ)?',
    };
  if (topic.id === 'hosting' && p.internal)
    return {
      ...topic,
      missing: 'Where it is hosted not stated',
      question: 'Where should it be hosted: on your own cloud account, or should I set that up?',
      why: 'Internal tools usually run on the company’s own cloud account.',
    };
  if (topic.id === 'budget' && p.cheap)
    return {
      ...topic,
      question: 'You said it should cost less. What budget do you have in mind, as one figure?',
      why: 'The client wants it cheaper but gave no figure; the budget decides what can be built.',
    };
  if (topic.id === 'login' && /\badmin panel\b/i.test(text)) {
    const who =
      /\b(patients?|customers?|parents?|students?|members?|users?)\b/i.exec(text)?.[1] ?? 'users';
    return {
      ...topic,
      missing: `Whether ${who.toLowerCase()} need their own accounts not stated`,
      question: `Apart from staff logging in to the admin panel, do ${who.toLowerCase()} need their own accounts, or can they use it as guests?`,
    };
  }
  if (topic.id === 'roles') {
    const actors = [
      ...new Set((text.match(ACTORS_RE) ?? []).map((a) => a.toLowerCase().replace(/s$/, '') + 's')),
    ];
    if (actors.length >= 2)
      return {
        ...topic,
        question: `What should each group be able to do (for example ${actors.slice(0, 3).join(', ')}): who can add, edit or delete records?`,
      };
  }
  if (topic.id === 'approval') {
    const who = signer(text);
    if (who)
      return {
        ...topic,
        missing: `Whether ${who.name} gives final approval not stated`,
        question: `Will you (${who.name}${who.role ? `, ${who.role}` : ''}) give the final approval, or someone else?`,
      };
  }
  return topic;
}

export function isRelevant(topic: Topic, text: string): boolean {
  const applies = APPLIES[topic.id];
  if (applies && !applies(profile(text))) return false;
  return !topic.relevant || topic.relevant.test(text);
}

// A store built on a hosted platform the client chose: its checkout, accounts, admin and hosting come with it.
// A store platform brings its own admin panel, but someone still has to add the products: the admin
// question stays open (worded for the store, see fitted).
const PLATFORM_COVERS = new Set(['payments', 'login', 'hosting', 'roles']);
const PLATFORM_RE = /\b(?:shopify|squarespace|wix|bigcommerce)\b/i;

// Covered when the client wrote about it, or enough confirmed points show it is settled.
export function isCovered(topic: Topic, text: string, items: readonly TopicItem[] = []): boolean {
  if (topic.present.test(text)) return true;
  // "Neha will update the menu": a named person keeps the content up to date.
  if (
    topic.id === 'admin' &&
    /\b(?!(?:It|This|That|The|App|Site|Page|Menu|Website)\b)[A-Z][a-z]+ (?:will|can|must|'ll) (?:update|edit|change|manage)\b/.test(
      text,
    )
  )
    return true;
  const confirmed = items.filter((i) => i.status === 'confirmed');
  if (confirmed.some((i) => topic.present.test(i.text))) return true;
  if (
    PLATFORM_COVERS.has(topic.id) &&
    confirmed.some((i) => i.category === 'deliverables' && PLATFORM_RE.test(i.text))
  )
    return true;
  const enough = topic.confirmedEnough;
  return (
    enough !== undefined &&
    confirmed.filter((i) => enough.categories.includes(i.category)).length >= enough.count
  );
}

// Topics a question (or open item) already asks about.
export function topicsAskedBy(text: string): Topic[] {
  return TOPICS.filter((t) => t.asks.test(text));
}

// Relevant topics the client has not covered and nobody has asked about yet, most important first.
export function openTopics(
  text: string,
  items: readonly TopicItem[],
  askedTexts: readonly string[],
  relevanceText: string = text,
): Topic[] {
  const asked = (t: Topic) =>
    askedTexts.some((s) => t.asks.test(s)) ||
    items.some((i) => i.status !== 'confirmed' && t.asks.test(i.text));
  const p = profile(text);
  const extra = [...(p.branding ? BRANDING_TOPICS : []), ...(p.app ? APP_TOPICS : [])];
  const open = [...TOPICS, ...extra].filter(
    (t) =>
      isRelevant(t, relevanceText) &&
      isRelevant(t, text) &&
      !isCovered(t, text, items) &&
      !asked(t),
  );
  // One roles question covers who edits what; a second "who manages content" would repeat it.
  const hasRoles = open.some((t) => t.id === 'roles');
  return open.filter((t) => !(hasRoles && t.id === 'admin')).map((t) => fitted(t, p, text));
}

// Only for phone apps.
const APP_TOPICS: readonly Topic[] = [
  {
    id: 'appstore',
    category: 'responsibilities',
    priority: 'medium',
    present: /developer account|app store account|play console|testflight|apple developer/i,
    asks: /developer account/i,
    missing: 'Whose App Store account the app is published under not stated',
    question:
      'Do you already have an Apple developer account to publish the app under, or should I help set one up?',
    why: 'Publishing needs a developer account in the client’s name, and review takes time.',
  },
  {
    id: 'analytics',
    category: 'features',
    priority: 'low',
    present: /analytics|mixpanel|amplitude|posthog|firebase|track(?:ing)? (?:usage|users)/i,
    asks: /analytics|which numbers/i,
    missing: 'Usage tracking not stated',
    question:
      'Which numbers do you want to track in the app (for example daily active users or streak length)?',
    why: 'Analytics needs setup and a privacy note in the app listing.',
  },
];

// Only for logo and brand jobs.
const BRANDING_TOPICS: readonly Topic[] = [
  {
    id: 'revisions',
    category: 'deliverables',
    priority: 'medium',
    present: /revision|rounds?\b|concepts?\b/i,
    asks: /revision|concepts?\b/i,
    missing: 'Number of concepts and revision rounds not stated',
    question: 'How many first concepts would you like, and how many rounds of revisions?',
    why: 'Concepts and revision rounds set most of the time on a brand job.',
  },
  {
    id: 'formats',
    category: 'deliverables',
    priority: 'low',
    present: /\b(?:files?|formats?|svg|png|pdf|ai file|print-ready|vector)\b/i,
    asks: /files?|formats?/i,
    missing: 'File formats not stated',
    question: 'Which files do you need at the end (for example SVG, PNG, print-ready PDF)?',
    why: 'Printers and websites need different file types.',
  },
];

export function topicQuestion(topic: Topic): EditableQuestion {
  return {
    id: `q-std-${topic.id}`,
    priority: topic.priority,
    question: topic.question,
    why: topic.why,
    source: 'client',
  };
}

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
    asks: /\bbudget\b|how much (?:can|do|would|will) you (?:spend|pay)/i,
    missing: 'Budget not stated',
    question: 'What budget do you have in mind for this project?',
    why: 'The budget decides what can be built.',
  },
  {
    id: 'deadline',
    category: 'dates',
    priority: 'high',
    present: new RegExp(`${DATE_RE.source}|${DEADLINE_RE.source}`, 'i'),
    asks: /\bdeadline\b|ready by|(?:which|what) date|\blaunch date|go[- ]live|\bwhen\b[^?]*\b(?:live|ready|launch|done|finished)\b/i,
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
    id: 'payments',
    category: 'features',
    priority: 'high',
    relevant:
      /\b(sell|selling|buy|buying|orders?|ordering|shop|online store|e-?commerce|checkout|cart|donat\w*|donors?|fees?|subscriptions?|bookings?|tickets?|kirana|products?|delivery|swiggy|zomato|amazon|flipkart)\b/i,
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
      /\blog ?in|\blogins?\b|sign[- ]?(?:up|in)\b|\bregist(?:er|ration)\b|\baccounts?\b|password|\botp\b|authenticat\w*|\bmembers?\b/i,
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
      /android|\bios\b|iphone|play store|app store|web[- ]based|web app|browser|website|desktop|mobile site|\bpwa\b/i,
    asks: /android|iphone|\bios\b|platform/i,
    missing: 'Platforms (web, Android, iOS) not stated',
    question: 'Should this be a website, an Android app, an iPhone app, or a mix of these?',
    why: 'Each platform adds build and testing work.',
  },
  {
    id: 'content',
    category: 'responsibilities',
    priority: 'medium',
    present:
      /content|photos?|\bcopy\b|\btext\b|images?|logo|pictures?|videos?|wording|catalogue|\bdata\b|we(?:'ll| will) (?:send|provide|supply|write)/i,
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
      /\broles?\b|permissions?|access levels?|\bonly (?:the )?(?:\w+ )?(?:admins?|owners?|partners?|managers?|staff|teachers?|doctors?) (?:can|will|may)\b|\b(?:can|cannot|can't) (?:add|edit|delete|see|view|approve)\b/i,
    asks: /who should be able|roles?\b|permission/i,
    missing: 'Who can add, edit or delete records not stated',
    question: 'Who should be able to add, edit or delete records: everyone, or only certain roles?',
    why: 'User roles change the screens and the security rules.',
  },
  {
    id: 'admin',
    category: 'responsibilities',
    priority: 'medium',
    relevant:
      /\b(apps?|website|site|portal|platform|store|shop|menu|catalogue|listings?|blog|products?|marketplace)\b/i,
    present:
      /\badmin|dashboard|\bcms\b|back[- ]?end|\bmanage\b|(?:add|edit|delete|update|upload|change)(?: or \w+)? (?:the |our |new )?(?:products?|items?|menu|prices?|listings?|content|videos?|posts?|photos?|clients?|records?)|(?:update|change) (?:it )?(?:ourselves|myself|themselves)/i,
    asks: /admin|who will (?:add|update)|manage (?:the )?(?:content|products)/i,
    missing: 'Who manages the content day to day not stated',
    question:
      'Who will add and update products, prices or other content day to day, and do you need an admin panel for it?',
    why: 'An admin panel is a feature of its own and is often forgotten.',
  },
  {
    id: 'hosting',
    category: 'open_decisions',
    priority: 'low',
    relevant: BUILT,
    present:
      /host(?:ing|ed)?\b|domain|server|\bdeploy|\baws\b|azure|\bgcp\b|cloud|godaddy|hostinger|vercel|netlify/i,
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
      /sign[- ]?off|approv\w*|decision|decides?|project owner|final say|point of contact|in charge|(?:i|we)(?:'ll| will) (?:review|test)/i,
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
      /\bsms\b|whatsapp|e-?mails?\b|notif\w*|alerts?|reminders?|\bpush\b|integrat\w*|\bapi\b|google (?:calendar|sheets|maps)|tally|zoho/i,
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
      /\bexisting\b|already (?:have|use|sell|run)|currently|records?|excel|register|ledger|old (?:site|website|system)/i,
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
      /mainten\w*|\bsupport\b|after (?:the )?(?:launch|go[- ]live|handover)|look after|\bamc\b|warranty|bug fix\w*|ongoing (?:help|changes)/i,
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
      /\b(website|web site|site|apps?|(?:online|kirana|grocery|general|medical|my|our|a|an|e-?commerce) stores?|shop|brand\w*|logo|design|landing page|portfolio|look and feel)\b/i,
    present:
      /similar to|reference|inspir\w*|https?:\/\/|www\.|\b\w+\.(?:com|in|org|co)\b|\blike (?:swiggy|zomato|amazon|flipkart|blinkit|zepto|uber|ola|airbnb|instagram|apple|nykaa|myntra)\b|for example|e\.g\./i,
    asks: /examples?\b|reference|look at/i,
    missing: 'Reference examples not stated',
    question: 'Are there any apps or websites you like that I can look at for reference?',
    why: 'Examples make style preferences concrete.',
  },
];

export function isRelevant(topic: Topic, text: string): boolean {
  return !topic.relevant || topic.relevant.test(text);
}

// Covered when the client wrote about it, or enough confirmed points show it is settled.
export function isCovered(topic: Topic, text: string, items: readonly TopicItem[] = []): boolean {
  if (topic.present.test(text)) return true;
  const confirmed = items.filter((i) => i.status === 'confirmed');
  if (confirmed.some((i) => topic.present.test(i.text))) return true;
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
  return TOPICS.filter(
    (t) => isRelevant(t, relevanceText) && !isCovered(t, text, items) && !asked(t),
  );
}

export function topicQuestion(topic: Topic): EditableQuestion {
  return {
    id: `q-std-${topic.id}`,
    priority: topic.priority,
    question: topic.question,
    why: topic.why,
    source: 'client',
  };
}

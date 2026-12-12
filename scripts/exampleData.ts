import type { AiItem, AiQuestion, AiResponse } from '../shared/types';

export interface ExampleSource {
  id: string;
  label: string;
  description: string;
  text: string;
  ai: AiResponse;
}

type Fields = Omit<AiItem, 'id'>;
const make = (id: string, f: Fields): AiItem => ({ id, ...f });
const q = (
  id: string,
  priority: AiQuestion['priority'],
  itemId: string | undefined,
  question: string,
  why: string,
): AiQuestion =>
  itemId ? { id, itemId, priority, question, why } : { id, priority, question, why };
const SAID = 'The client wrote this directly.';

const bakeryText =
  "Namaste! I'm Priya Sharma and we run a small mithai and bakery shop in Pune called Sharma Sweets & Bakes. " +
  'We need a website, something modern, nothing too complicated, just something nice and clean that shows our sweets and cakes. ' +
  "We'd like customers to be able to order online somehow, maybe some kind of form. " +
  'We want it done soon, ideally before Diwali. ' +
  "Our budget is affordable, we can't spend a fortune. Can you also make it user-friendly? Dhanyavaad!";

const bakery: ExampleSource = {
  id: 'bakery-website',
  label: 'Vague mithai & bakery website',
  description: 'A friendly but vague message from a Pune shop. Most points come back as unclear.',
  text: bakeryText,
  ai: {
    title: {
      text: 'Sharma Sweets & Bakes website',
      quote: 'a small mithai and bakery shop in Pune',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a website for their mithai and bakery shop',
        quotes: ['We need a website'],
        reason: SAID,
      }),
      make('i2', {
        category: 'features',
        status: 'confirmed',
        text: 'a place to show their sweets and cakes',
        quotes: ['shows our sweets and cakes'],
        reason: SAID,
      }),
      make('i3', {
        category: 'constraints',
        status: 'unclear',
        text: 'a modern, clean, uncomplicated look',
        quotes: ['something modern, nothing too complicated, just something nice and clean'],
        reason:
          '"Modern" means different things to different people; ask for 2–3 websites whose look they like.',
        vagueTerm: 'modern',
      }),
      make('i4', {
        category: 'features',
        status: 'unclear',
        text: 'some way to order online',
        quotes: ['order online somehow, maybe some kind of form'],
        reason:
          '"Some way to order online, maybe a form" leaves open whether customers just send a request or also pay online.',
        vagueTerm: 'somehow',
      }),
      make('i5', {
        category: 'dates',
        status: 'unclear',
        text: 'done soon, before Diwali',
        quotes: ['done soon, ideally before Diwali'],
        reason: '"Soon, before Diwali" is not a date; ask for the exact day the site must be live.',
        vagueTerm: 'soon',
      }),
      make('i6', {
        category: 'constraints',
        status: 'unclear',
        text: 'an affordable budget',
        quotes: ['Our budget is affordable'],
        reason:
          '"Affordable" gives no amount, so the work cannot be priced yet; ask for a ₹ range.',
        vagueTerm: 'affordable',
      }),
      make('i7', {
        category: 'constraints',
        status: 'unclear',
        text: 'a user-friendly site',
        quotes: ['make it user-friendly'],
        reason: '"User-friendly" is a goal every site has; it does not add a feature to build.',
        vagueTerm: 'user-friendly',
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Budget amount not stated',
        quotes: [],
        reason: "The request doesn't give a figure.",
      }),
      make('m2', {
        category: 'responsibilities',
        status: 'missing',
        text: 'Who provides the sweet and cake photos and prices not stated',
        quotes: [],
        reason: "The request doesn't say who supplies content.",
      }),
      make('m3', {
        category: 'open_decisions',
        status: 'missing',
        text: 'How online orders are paid not stated',
        quotes: [],
        reason: "The request doesn't mention payment.",
      }),
      make('m4', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Hosting and domain not stated',
        quotes: [],
        reason: "The request doesn't mention hosting.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'm1',
        'What budget do you have in mind for the website?',
        'The budget decides what can be built.',
      ),
      q(
        'q2',
        'high',
        'i5',
        'What exact date do you need the website live?',
        '"Soon, before Diwali" is not a fixed date, and Diwali orders are the busiest time to launch.',
      ),
      q(
        'q3',
        'high',
        'i4',
        'Should customers just send an order request, or pay online too?',
        '"Some kind of form" can mean very different amounts of work.',
      ),
      q(
        'q3b',
        'high',
        'm3',
        'If customers pay online, which options do you want: UPI, cards, or cash on pickup?',
        'Online payment needs a gateway, which changes cost and setup time.',
      ),
      q(
        'q4',
        'medium',
        'i3',
        'Can you share one or two websites whose style you like?',
        'Examples make "modern" and "clean" concrete.',
      ),
      q(
        'q5',
        'medium',
        'm2',
        'Who will provide the photos and the price list?',
        'Content is often the slowest part to arrive.',
      ),
      q(
        'q6',
        'medium',
        'm4',
        'Do you already have a domain name and hosting?',
        'Hosting affects cost and setup time.',
      ),
    ],
  },
};

const clinicText =
  "Namaste, I'm Dr. Arjun Mehta and I run Mehta Dental & Physio Clinic in Indiranagar, Bengaluru. " +
  'We need a patient booking app for our clinic with two dentists and one physiotherapist. ' +
  'Patients must be able to book, reschedule and cancel appointments from their phone, and see only the doctors available that day. ' +
  'Dental check-ups are 20 minutes and physiotherapy sessions are 45 minutes. ' +
  'The app must send a WhatsApp reminder 24 hours before each appointment and an SMS confirmation straight after booking. ' +
  "Reception staff need an admin screen that shows the day's schedule and lets them block out time for lunch or holidays. " +
  'Patients log in with their mobile number and an OTP. ' +
  'The app has to work on Android and iPhone, and the admin screen on a desktop browser. ' +
  'All patient data must stay in India, and we must follow the DPDP Act. Our budget is ₹1,50,000, fixed. ' +
  'We need the first version live by 1 November, with a trial at our Koramangala branch starting 15 October. ' +
  'We will provide the clinic logo, the doctor profiles and photos, and the reminder wording. ' +
  'Dr. Mehta will sign off on each milestone. We already use a Google Calendar for bookings but are open to replacing it.';

const clinic: ExampleSource = {
  id: 'clinic-booking',
  label: 'Detailed clinic booking app',
  description:
    'A well-written brief from a Bengaluru clinic. Most points are confirmed with exact quotes.',
  text: clinicText,
  ai: {
    title: {
      text: 'Patient booking app for Mehta Dental & Physio Clinic',
      quote: 'a patient booking app for our clinic',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a patient booking app for a clinic with two dentists and one physiotherapist',
        quotes: [
          'We need a patient booking app for our clinic with two dentists and one physiotherapist',
        ],
        reason: SAID,
      }),
      make('i2', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'an admin screen for reception staff',
        quotes: ["Reception staff need an admin screen that shows the day's schedule"],
        reason: SAID,
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'booking, rescheduling and cancelling appointments from a phone',
        quotes: [
          'Patients must be able to book, reschedule and cancel appointments from their phone',
        ],
        reason: SAID,
      }),
      make('i4', {
        category: 'features',
        status: 'confirmed',
        text: 'only doctors available that day shown',
        quotes: ['see only the doctors available that day'],
        reason: SAID,
      }),
      make('i5', {
        category: 'features',
        status: 'confirmed',
        text: '20-minute dental check-ups and 45-minute physiotherapy sessions',
        quotes: ['Dental check-ups are 20 minutes and physiotherapy sessions are 45 minutes'],
        reason: SAID,
      }),
      make('i6', {
        category: 'features',
        status: 'confirmed',
        text: 'a WhatsApp reminder 24 hours before each appointment',
        quotes: ['send a WhatsApp reminder 24 hours before each appointment'],
        reason: SAID,
      }),
      make('i7', {
        category: 'features',
        status: 'confirmed',
        text: 'an SMS confirmation straight after booking',
        quotes: ['an SMS confirmation straight after booking'],
        reason: SAID,
      }),
      make('i8', {
        category: 'features',
        status: 'confirmed',
        text: 'blocking out time for lunch or holidays',
        quotes: ['lets them block out time for lunch or holidays'],
        reason: SAID,
      }),
      make('i9', {
        category: 'features',
        status: 'confirmed',
        text: 'login with mobile number and an OTP',
        quotes: ['Patients log in with their mobile number and an OTP'],
        reason: SAID,
      }),
      make('i10', {
        category: 'constraints',
        status: 'confirmed',
        text: 'works on Android and iPhone, with the admin screen in a desktop browser',
        quotes: [
          'The app has to work on Android and iPhone, and the admin screen on a desktop browser',
        ],
        reason: SAID,
      }),
      make('i11', {
        category: 'constraints',
        status: 'confirmed',
        text: 'all patient data stays in India',
        quotes: ['All patient data must stay in India'],
        reason: SAID,
      }),
      make('i12', {
        category: 'constraints',
        status: 'confirmed',
        text: 'must follow the DPDP Act',
        quotes: ['we must follow the DPDP Act'],
        reason: SAID,
      }),
      make('i13', {
        category: 'constraints',
        status: 'confirmed',
        text: 'a fixed budget of ₹1,50,000',
        quotes: ['Our budget is ₹1,50,000, fixed'],
        reason: SAID,
      }),
      make('i14', {
        category: 'dates',
        status: 'confirmed',
        text: 'first version live by 1 November',
        quotes: ['the first version live by 1 November'],
        reason: SAID,
      }),
      make('i15', {
        category: 'dates',
        status: 'confirmed',
        text: 'a trial at the Koramangala branch starting 15 October',
        quotes: ['a trial at our Koramangala branch starting 15 October'],
        reason: SAID,
      }),
      make('i16', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'the clinic provides the logo, doctor profiles and photos, and reminder wording',
        quotes: [
          'We will provide the clinic logo, the doctor profiles and photos, and the reminder wording',
        ],
        reason: SAID,
      }),
      make('i17', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'Dr. Mehta signs off each milestone',
        quotes: ['Dr. Mehta will sign off on each milestone'],
        reason: SAID,
      }),
      make('i18', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'the existing Google Calendar may be replaced',
        quotes: ['We already use a Google Calendar for bookings but are open to replacing it'],
        reason: 'It is not clear whether the app must connect to Google Calendar or replace it.',
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Hosting not stated',
        quotes: [],
        reason: "The request doesn't mention hosting.",
      }),
      make('m2', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Languages the app must support not stated',
        quotes: [],
        reason: "The request doesn't mention languages.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i18',
        'Must the app stay in sync with your Google Calendar, or will it replace it?',
        'This changes the amount of work a lot.',
      ),
      q(
        'q2',
        'medium',
        'm1',
        'Do you already have hosting in India, or should that be arranged too?',
        'Patient data must stay in India.',
      ),
      q(
        'q3',
        'medium',
        'i6',
        'Can patients choose SMS instead of WhatsApp for reminders?',
        'It affects how reminders are built.',
      ),
      q(
        'q4',
        'medium',
        undefined,
        'Is there a cut-off time for cancelling or rescheduling an appointment?',
        'It decides what the app must allow.',
      ),
      q(
        'q5',
        'low',
        'm2',
        'Does the app need to work in more than one language, such as Kannada or Hindi?',
        'Extra languages add work to every screen.',
      ),
      q(
        'q6',
        'low',
        undefined,
        'Should one account be able to book for family members?',
        'It changes how patient accounts work.',
      ),
    ],
  },
};

const eventText =
  "Namaste, I'm Rohit Agarwal and we're organising the Agarwal family Sangeet and Diwali Milan in Jaipur and need a site to share the invitation and show the programme. " +
  "Budget around ₹50,000 to start with, but my father just told me we can't go over ₹40,000 in total. " +
  'The sangeet is on 8 November, though it might move to 15 November if the venue falls through. ' +
  'We need an RSVP page, a schedule page and a map of the venue. It has to look festive and be live quickly. ' +
  "My cousin Neha will write all the text. We haven't decided yet whether guests need to pay for the dinner. " +
  'Please also add a photo gallery, our last invite site was far too slow and guests gave up. Let me know what you need from us.';

const event: ExampleSource = {
  id: 'event-site',
  label: 'Contradictory sangeet event site',
  description: 'A Jaipur family event with two budgets and two dates. Both are kept side by side.',
  text: eventText,
  ai: {
    title: {
      text: 'Agarwal Sangeet and Diwali Milan website',
      quote: 'the Agarwal family Sangeet and Diwali Milan in Jaipur',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a site to share the invitation and show the programme',
        quotes: ['need a site to share the invitation and show the programme'],
        reason: SAID,
      }),
      make('i2', {
        category: 'features',
        status: 'confirmed',
        text: 'an RSVP page',
        quotes: ['an RSVP page'],
        reason: SAID,
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'a schedule page',
        quotes: ['a schedule page'],
        reason: SAID,
      }),
      make('i4', {
        category: 'features',
        status: 'confirmed',
        text: 'a map of the venue',
        quotes: ['a map of the venue'],
        reason: SAID,
      }),
      make('i5', {
        category: 'features',
        status: 'confirmed',
        text: 'a photo gallery',
        quotes: ['add a photo gallery'],
        reason: SAID,
      }),
      make('i6', {
        category: 'constraints',
        status: 'unclear',
        text: 'the budget is given as both ₹50,000 and ₹40,000',
        quotes: ['Budget around ₹50,000 to start with', "we can't go over ₹40,000 in total"],
        reason: 'Two different budget figures. The later one says ₹40,000 is the limit.',
        vagueTerm: 'around',
      }),
      make('i7', {
        category: 'dates',
        status: 'unclear',
        text: 'the sangeet is on 8 November, or possibly 15 November',
        quotes: [
          'The sangeet is on 8 November',
          'it might move to 15 November if the venue falls through',
        ],
        reason: 'Two dates are given and the second depends on the venue.',
      }),
      make('i8', {
        category: 'constraints',
        status: 'unclear',
        text: 'look festive and be live quickly',
        quotes: ['look festive and be live quickly'],
        reason: '"Festive" needs colours or examples, and "quickly" is not a date.',
        vagueTerm: 'quickly',
      }),
      make('i9', {
        category: 'constraints',
        status: 'unclear',
        text: 'the last invite site was far too slow',
        quotes: ['our last invite site was far too slow and guests gave up'],
        reason:
          'They say the old site was slow but give no target, such as pages loading in under 3 seconds.',
      }),
      make('i10', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'cousin Neha writes all the text',
        quotes: ['My cousin Neha will write all the text'],
        reason: SAID,
      }),
      make('i11', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'guests may or may not pay for the dinner',
        quotes: ["We haven't decided yet whether guests need to pay for the dinner"],
        reason: 'The client has not decided yet.',
      }),
      make('m1', {
        category: 'responsibilities',
        status: 'missing',
        text: 'Who provides photos and the guest list not stated',
        quotes: [],
        reason: "The request doesn't say who supplies these.",
      }),
      make('m2', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Hosting and domain not stated',
        quotes: [],
        reason: "The request doesn't mention hosting.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i6',
        'Which budget is correct: ₹50,000 or the ₹40,000 limit from your father?',
        'The two figures conflict.',
      ),
      q(
        'q2',
        'high',
        'i7',
        'Is the sangeet on 8 November or 15 November, and when will the venue be confirmed?',
        'The two dates conflict.',
      ),
      q(
        'q3',
        'high',
        'i11',
        'Will guests pay for the dinner, and should the site collect that?',
        'Payments need extra handling.',
      ),
      q(
        'q4',
        'medium',
        'i8',
        'By what date do you need the site live?',
        '"Quickly" does not give a real date.',
      ),
      q(
        'q5',
        'medium',
        'i9',
        'How fast should the site load, or is there a site you want it to match?',
        'The old site was too slow, but the target is unclear.',
      ),
      q(
        'q6',
        'medium',
        'm1',
        'Who will send the photos and the guest list?',
        'These are needed for the gallery and RSVPs.',
      ),
      q(
        'q7',
        'low',
        'm2',
        'Do you already have a domain name and hosting?',
        'Hosting affects cost and setup time.',
      ),
    ],
  },
};

const kiranaText =
  'Hi bhai, need an app like Swiggy but for my kirana store in Lucknow. How much will it cost?';

const kirana: ExampleSource = {
  id: 'kirana-app',
  label: 'Two-line kirana app request',
  description: 'Nearly empty WhatsApp message from a Lucknow shop. Almost everything is missing.',
  text: kiranaText,
  ai: {
    title: { text: 'Kirana store ordering app', quote: 'my kirana store in Lucknow' },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'unclear',
        text: 'an app like Swiggy for a kirana store',
        quotes: ['an app like Swiggy but for my kirana store'],
        reason: '"Like Swiggy" could mean a one-shop ordering app or a full delivery platform.',
        vagueTerm: 'like Swiggy',
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Budget amount not stated',
        quotes: [],
        reason: 'The client asks for a price but gives no figure.',
      }),
      make('m2', {
        category: 'deliverables',
        status: 'missing',
        text: 'Features and number of screens not stated',
        quotes: [],
        reason: 'The request names no features beyond "like Swiggy".',
      }),
      make('m3', {
        category: 'dates',
        status: 'missing',
        text: 'Deadline not stated',
        quotes: [],
        reason: "The request doesn't give a date.",
      }),
      make('m4', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Android, iPhone or website not stated',
        quotes: [],
        reason: "The request doesn't say where customers will use the app.",
      }),
      make('m5', {
        category: 'features',
        status: 'missing',
        text: 'How customers pay not stated',
        quotes: [],
        reason: "The request doesn't say how orders are paid.",
      }),
      make('m6', {
        category: 'features',
        status: 'missing',
        text: 'Whether customers log in not stated',
        quotes: [],
        reason: "The request doesn't say if customers need an account.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i1',
        'Should customers order only from your store or from many stores like on Swiggy, and who delivers: your own staff or a delivery partner?',
        'One shop versus a marketplace, and own versus partner delivery, is a very different amount of work.',
      ),
      q(
        'q2',
        'high',
        'm1',
        'What budget do you have in mind for the app?',
        'A price can only be given once the scope and budget are known.',
      ),
      q(
        'q3',
        'high',
        'm2',
        'Roughly how many screens or features do you need (product list, cart, order tracking, offers), and who will add products and prices?',
        'The feature list and catalogue size set the price.',
      ),
      q(
        'q4',
        'medium',
        'm3',
        'By which date do you need the app live?',
        'The deadline decides what fits in the first version.',
      ),
      q(
        'q5',
        'medium',
        'm4',
        'Should customers use an Android app, an iPhone app, a website, or all three?',
        'Each platform adds work.',
      ),
      q(
        'q6',
        'medium',
        'm5',
        'Should customers pay by UPI in the app, cash on delivery, or both? Do you already have a payment gateway such as Razorpay?',
        'Online payment needs a payment gateway.',
      ),
      q(
        'q7',
        'medium',
        'm6',
        'Will customers need to log in? If yes, with what (mobile number + OTP, email + password, Google)?',
        'Accounts add screens and are needed for order history and saved addresses.',
      ),
    ],
  },
};

const streetwearText =
  "Yo! I'm Kabir Malhotra, founder of Drip Theory, a D2C streetwear label out of Mumbai. " +
  "We need a website that's pure vibe, like lowkey aesthetic but the drip has to hit different. " +
  'Make it pop and make it go viral on Insta. ' +
  'We want it AI-powered with a seamless checkout, and the drops page should feel next-gen. ' +
  'Gen Z is our whole audience, so it has to be trendy, no cringe. ' +
  'Budget is flexible if the vibe is right. Launch before our next drop, which is soon-ish. ' +
  "We already sell on Instagram DMs. Let's cook!";

const streetwear: ExampleSource = {
  id: 'streetwear-site',
  label: 'Gen-Z streetwear brand website',
  description:
    'Slang and buzzwords from a Mumbai D2C label. Nearly every point comes back unclear.',
  text: streetwearText,
  ai: {
    title: {
      text: 'Drip Theory streetwear website',
      quote: 'a D2C streetwear label out of Mumbai',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a website for their streetwear label',
        quotes: ['We need a website'],
        reason: SAID,
      }),
      make('i2', {
        category: 'constraints',
        status: 'unclear',
        text: 'a look that is "pure vibe" and "lowkey aesthetic"',
        quotes: ['pure vibe, like lowkey aesthetic but the drip has to hit different'],
        reason:
          '"Pure vibe" and "lowkey aesthetic" describe a mood, not a design; ask for 2–3 sites or Instagram pages they like.',
        vagueTerm: 'vibe',
      }),
      make('i3', {
        category: 'constraints',
        status: 'unclear',
        text: 'a design that pops',
        quotes: ['Make it pop'],
        reason:
          '"Make it pop" does not say what should stand out: colours, product photos or motion.',
        vagueTerm: 'pop',
      }),
      make('i4', {
        category: 'constraints',
        status: 'unclear',
        text: 'go viral on Instagram',
        quotes: ['make it go viral on Insta'],
        reason:
          'Going viral depends on marketing, not the website; agree what the site itself must do, such as easy sharing.',
        vagueTerm: 'go viral',
      }),
      make('i5', {
        category: 'features',
        status: 'unclear',
        text: 'AI-powered features',
        quotes: ['We want it AI-powered'],
        reason:
          '"AI-powered" names no feature; ask what the AI should do, such as size suggestions or a chat assistant.',
        vagueTerm: 'AI-powered',
      }),
      make('i6', {
        category: 'features',
        status: 'confirmed',
        text: 'an online checkout on the website',
        quotes: ['a seamless checkout'],
        reason:
          'A checkout is a clear feature; "seamless" just means few steps. How customers pay is listed under Missing.',
      }),
      make('i7', {
        category: 'features',
        status: 'unclear',
        text: 'a drops page that feels next-gen',
        quotes: ['the drops page should feel next-gen'],
        reason:
          '"Next-gen" does not say what the drops page must do: countdown timer, waitlist or limited stock?',
        vagueTerm: 'next-gen',
      }),
      make('i8', {
        category: 'constraints',
        status: 'unclear',
        text: 'a trendy look for a Gen Z audience',
        quotes: ['Gen Z is our whole audience', 'it has to be trendy, no cringe'],
        reason:
          '"Trendy, no cringe" is personal taste; ask for examples of brands or sites the audience likes.',
        vagueTerm: 'trendy',
      }),
      make('i9', {
        category: 'constraints',
        status: 'unclear',
        text: 'a flexible budget',
        quotes: ['Budget is flexible if the vibe is right'],
        reason:
          '"Flexible if the vibe is right" shows they will pay for quality, but gives no amount or upper limit, so the work cannot be priced yet.',
        vagueTerm: 'flexible',
      }),
      make('i10', {
        category: 'dates',
        status: 'unclear',
        text: 'launch before the next drop',
        quotes: ['Launch before our next drop, which is soon-ish'],
        reason:
          '"Soon-ish" is not a date, and the next drop date is not given; ask for the exact launch day.',
        vagueTerm: 'soon',
      }),
      make('i11', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'they currently sell through Instagram DMs',
        quotes: ['We already sell on Instagram DMs'],
        reason: 'It is not clear whether the site must connect to Instagram or replace DM orders.',
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Payment options not stated',
        quotes: [],
        reason: "The request doesn't say how customers pay.",
      }),
      make('m2', {
        category: 'responsibilities',
        status: 'missing',
        text: 'Who provides product photos and size charts not stated',
        quotes: [],
        reason: "The request doesn't say who supplies content.",
      }),
      make('m3', {
        category: 'features',
        status: 'missing',
        text: 'Number of products not stated',
        quotes: [],
        reason: "The request doesn't say how big the catalogue is.",
      }),
      make('m4', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Shopify or custom build not stated',
        quotes: [],
        reason: "The request doesn't mention a platform.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i9',
        'What budget range in ₹ are you comfortable with?',
        '"Flexible" does not give a figure.',
      ),
      q(
        'q2',
        'high',
        'i10',
        'What date is your next product launch ("drop")?',
        'The site must be live before it, and "soon-ish" is not a fixed date.',
      ),
      q(
        'q3',
        'high',
        'i5',
        'What should the AI actually do: size suggestions, outfit picks, or a chat assistant?',
        'Each option is a very different amount of work.',
      ),
      q(
        'q4',
        'medium',
        'i2',
        'Can you share two or three websites or Instagram pages whose look you love?',
        'Examples make "vibe" and "aesthetic" concrete.',
      ),
      q(
        'q5',
        'medium',
        'm1',
        'Which payment options should checkout support: UPI, cards, cash on delivery?',
        '"Seamless" does not say what checkout includes.',
      ),
      q(
        'q6',
        'medium',
        'i11',
        'Should orders move from Instagram DMs to the website, or should both stay?',
        'Connecting Instagram adds work.',
      ),
      q(
        'q7',
        'medium',
        'm2',
        'Who will shoot the product photos and write the size charts?',
        'Content is often the slowest part to arrive.',
      ),
      q(
        'q8',
        'low',
        'i4',
        'What would count as success after launch: sales, sign-ups or followers?',
        'A website cannot promise to go viral, but it can track a goal.',
      ),
      q(
        'q9',
        'low',
        'm4',
        'Do you prefer Shopify or a custom-built site?',
        'The platform affects cost and running fees.',
      ),
    ],
  },
};

const gstText =
  "Hello, I'm CA Sneha Iyer, partner at Iyer & Rao Associates, a chartered accountancy firm in Chennai with 140 business clients. " +
  'We need a web-based GST and invoice reminder tool for our office. ' +
  'It must have exactly four pages: a login page, a client list, a due-dates calendar and a reminder log. ' +
  'Staff log in with their office email and password, and only the two partners can add or delete clients. ' +
  'For each client we store the GSTIN, contact name, mobile number and email. ' +
  'The tool must send an email and a WhatsApp reminder 7 days and 2 days before each GSTR-1 and GSTR-3B due date, and mark a reminder as done once the client uploads their invoices. ' +
  'Every reminder sent must appear in the reminder log with the date and time. ' +
  'It must be built in React with a Node.js backend and a PostgreSQL database, hosted on AWS Mumbai. ' +
  'Our budget is ₹2,40,000, paid in three equal milestones. ' +
  'The first milestone, the client list and login, is due on 15 January, and the full tool must be live by 31 March, before the new financial year. ' +
  'We will supply the client data as an Excel sheet and the reminder message wording. ' +
  'Mr. Vikram Rao is the project owner and will test and sign off each milestone. ' +
  'It is accepted when all 140 clients are imported and every test reminder reaches both email and WhatsApp.';

const gst: ExampleSource = {
  id: 'gst-reminder-tool',
  label: 'Clear CA firm GST reminder tool',
  description: 'Clear and complete brief from a Chennai CA firm. Almost every point is confirmed.',
  text: gstText,
  ai: {
    title: {
      text: 'GST and invoice reminder tool for Iyer & Rao Associates',
      quote: 'a web-based GST and invoice reminder tool',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a web-based GST and invoice reminder tool for the office',
        quotes: ['We need a web-based GST and invoice reminder tool for our office'],
        reason: SAID,
      }),
      make('i2', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'exactly four pages: login, client list, due-dates calendar and reminder log',
        quotes: [
          'It must have exactly four pages: a login page, a client list, a due-dates calendar and a reminder log',
        ],
        reason: SAID,
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'staff log in with office email and password',
        quotes: ['Staff log in with their office email and password'],
        reason: SAID,
      }),
      make('i4', {
        category: 'features',
        status: 'confirmed',
        text: 'only the two partners can add or delete clients',
        quotes: ['only the two partners can add or delete clients'],
        reason: SAID,
      }),
      make('i5', {
        category: 'features',
        status: 'confirmed',
        text: 'each client record holds GSTIN, contact name, mobile number and email',
        quotes: ['For each client we store the GSTIN, contact name, mobile number and email'],
        reason: SAID,
      }),
      make('i6', {
        category: 'features',
        status: 'confirmed',
        text: 'email and WhatsApp reminders 7 days and 2 days before each GSTR-1 and GSTR-3B due date',
        quotes: [
          'send an email and a WhatsApp reminder 7 days and 2 days before each GSTR-1 and GSTR-3B due date',
        ],
        reason: SAID,
      }),
      make('i7', {
        category: 'features',
        status: 'confirmed',
        text: 'a reminder is marked done once the client uploads invoices',
        quotes: ['mark a reminder as done once the client uploads their invoices'],
        reason: SAID,
      }),
      make('i8', {
        category: 'features',
        status: 'confirmed',
        text: 'every reminder sent is logged with date and time',
        quotes: ['Every reminder sent must appear in the reminder log with the date and time'],
        reason: SAID,
      }),
      make('i9', {
        category: 'constraints',
        status: 'confirmed',
        text: 'built in React with a Node.js backend and a PostgreSQL database',
        quotes: ['It must be built in React with a Node.js backend and a PostgreSQL database'],
        reason: SAID,
      }),
      make('i10', {
        category: 'constraints',
        status: 'confirmed',
        text: 'hosted on AWS Mumbai',
        quotes: ['hosted on AWS Mumbai'],
        reason: SAID,
      }),
      make('i11', {
        category: 'constraints',
        status: 'confirmed',
        text: 'a budget of ₹2,40,000 paid in three equal milestones',
        quotes: ['Our budget is ₹2,40,000, paid in three equal milestones'],
        reason: SAID,
      }),
      make('i12', {
        category: 'constraints',
        status: 'confirmed',
        text: 'accepted when all 140 clients are imported and every test reminder reaches email and WhatsApp',
        quotes: [
          'It is accepted when all 140 clients are imported and every test reminder reaches both email and WhatsApp',
        ],
        reason: SAID,
      }),
      make('i13', {
        category: 'dates',
        status: 'confirmed',
        text: 'first milestone (client list and login) due on 15 January',
        quotes: ['The first milestone, the client list and login, is due on 15 January'],
        reason: SAID,
      }),
      make('i14', {
        category: 'dates',
        status: 'confirmed',
        text: 'full tool live by 31 March',
        quotes: ['the full tool must be live by 31 March, before the new financial year'],
        reason: SAID,
      }),
      make('i15', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'the firm supplies client data as an Excel sheet and the reminder wording',
        quotes: [
          'We will supply the client data as an Excel sheet and the reminder message wording',
        ],
        reason: SAID,
      }),
      make('i16', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'Mr. Vikram Rao owns the project and tests and signs off each milestone',
        quotes: ['Mr. Vikram Rao is the project owner and will test and sign off each milestone'],
        reason: SAID,
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'WhatsApp Business account and message costs not stated',
        quotes: [],
        reason: "The request doesn't say who sets up or pays for WhatsApp messages.",
      }),
    ],
    questions: [
      q(
        'q1',
        'medium',
        'm1',
        'Do you already have a WhatsApp Business API account, or should we set one up?',
        'WhatsApp reminders need an approved account and have per-message costs.',
      ),
      q(
        'q2',
        'low',
        undefined,
        'If a due date falls on a Sunday or public holiday, should reminders follow the extended date?',
        'It decides how the due-dates calendar is filled.',
      ),
    ],
  },
};

const coachingText =
  'Hello sir, I am Rajesh Choudhary, director of Lakshya Classes in Kota. ' +
  'We coach around 1,200 students for JEE and NEET. ' +
  'We want an LMS where students can watch recorded lectures and take weekly mock tests. ' +
  'Tests should be like the real NTA pattern with negative marking. ' +
  'Parents must get each test result on WhatsApp. Teachers will upload videos themselves. ' +
  'We want it to be robust because all students log in at the same time on Sunday mornings. ' +
  'Should also work in Hindi and English. Videos should not be downloadable or screen-recorded. ' +
  'We were thinking of doing live classes also but not sure yet. ' +
  'Budget is 8 to 10 lakh. Need it before the new batch in April.';

const coaching: ExampleSource = {
  id: 'coaching-lms',
  label: 'Kota coaching institute LMS',
  description:
    'A mixed brief with a budget range, a load worry and an undecided live-class feature.',
  text: coachingText,
  ai: {
    title: { text: 'LMS for Lakshya Classes, Kota', quote: 'Lakshya Classes in Kota' },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'an LMS for recorded lectures and weekly mock tests',
        quotes: [
          'We want an LMS where students can watch recorded lectures and take weekly mock tests',
        ],
        reason: SAID,
      }),
      make('i2', {
        category: 'constraints',
        status: 'unclear',
        text: 'about 1,200 JEE and NEET students',
        quotes: ['We coach around 1,200 students for JEE and NEET'],
        reason:
          '"Around 1,200" is an estimate; growth over the year decides server size and running cost.',
        vagueTerm: 'around',
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'mock tests follow the official NTA exam pattern for JEE and NEET',
        quotes: ['Tests should be like the real NTA pattern'],
        reason:
          'NTA publishes a fixed pattern for JEE Main and NEET (sections, time and marks), so this is specific.',
      }),
      make('i4', {
        category: 'features',
        status: 'confirmed',
        text: 'negative marking in mock tests',
        quotes: ['with negative marking'],
        reason: SAID,
      }),
      make('i5', {
        category: 'features',
        status: 'confirmed',
        text: 'each test result sent to parents on WhatsApp',
        quotes: ['Parents must get each test result on WhatsApp'],
        reason: SAID,
      }),
      make('i6', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'teachers upload the videos themselves',
        quotes: ['Teachers will upload videos themselves'],
        reason: SAID,
      }),
      make('i7', {
        category: 'constraints',
        status: 'confirmed',
        text: 'handles all students logging in at the same time on Sunday mornings',
        quotes: [
          'We want it to be robust because all students log in at the same time on Sunday mornings',
        ],
        reason:
          'The client explained "robust": every student logging in at once on Sunday mornings.',
      }),
      make('i8', {
        category: 'constraints',
        status: 'confirmed',
        text: 'works in Hindi and English',
        quotes: ['Should also work in Hindi and English'],
        reason: SAID,
      }),
      make('i9', {
        category: 'constraints',
        status: 'confirmed',
        text: 'videos cannot be downloaded or screen-recorded',
        quotes: ['Videos should not be downloadable or screen-recorded'],
        reason: SAID,
      }),
      make('i10', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'live classes may be added',
        quotes: ['We were thinking of doing live classes also but not sure yet'],
        reason: 'The client has not decided yet.',
      }),
      make('i11', {
        category: 'constraints',
        status: 'unclear',
        text: 'a budget of 8 to 10 lakh',
        quotes: ['Budget is 8 to 10 lakh'],
        reason:
          '"8 to 10 lakh" is a range; the upper limit decides what fits in the first version.',
      }),
      make('i12', {
        category: 'dates',
        status: 'unclear',
        text: 'ready before the new batch in April',
        quotes: ['Need it before the new batch in April'],
        reason:
          '"Before the new batch in April" gives a month, not the exact day the platform must be ready.',
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Android app, iPhone app or website not stated',
        quotes: [],
        reason: "The request doesn't say where students use the LMS.",
      }),
      make('m2', {
        category: 'responsibilities',
        status: 'missing',
        text: 'Who writes the mock test questions not stated',
        quotes: [],
        reason: "The request doesn't say who supplies test content.",
      }),
      make('m3', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Hosting and video storage not stated',
        quotes: [],
        reason: "The request doesn't mention hosting.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i10',
        'Are live classes part of this project, or a later phase?',
        'Live classes are a large extra piece of work.',
      ),
      q(
        'q2',
        'high',
        'i12',
        'What is the exact start date of the April batch, and do you want a trial run before it?',
        '"Before the new batch" does not give a real date.',
      ),
      q(
        'q3',
        'high',
        'i11',
        'Your budget is "8 to 10 lakh". What is the maximum we should plan for?',
        'The range decides what fits in the first version.',
      ),
      q(
        'q4',
        'high',
        'm1',
        'Should students use an Android app, an iPhone app, a website, or all three?',
        'Each platform adds work.',
      ),
      q(
        'q-users',
        'medium',
        'i2',
        'How many students will use the platform at launch, and how many do you expect in a year?',
        'The number of users decides the server size and the monthly running cost.',
      ),
      q(
        'q7',
        'medium',
        'i9',
        'Is blocking downloads plus a watermark enough, since screen recording cannot be fully blocked on every phone?',
        'Full screen-record blocking is not possible everywhere.',
      ),
      q(
        'q8',
        'low',
        'm2',
        'Who will write and upload the mock test questions?',
        'Content is often the slowest part to arrive.',
      ),
      q(
        'q9',
        'low',
        'm3',
        'Do you already have hosting, or should video storage be arranged too?',
        'Video storage is a running cost.',
      ),
    ],
  },
};

const qrMenuText =
  'Hi, this is Thomas Varghese from Kayal Seafood Kitchen in Fort Kochi. ' +
  'We want a QR code menu for our 18 tables. ' +
  'Customers scan, see the menu in English and Malayalam, and order from the table. ' +
  'Orders should go straight to the kitchen tablet. Menu needs good photos of every dish. ' +
  'Prices change with the daily catch so I must be able to edit them myself from my phone. ' +
  'Payment by UPI at the table would be nice. Our budget is ₹60,000. Can we start before Onam?';

const qrMenu: ExampleSource = {
  id: 'qr-menu',
  label: 'Kochi restaurant QR menu',
  description: 'Short and mostly clear, with an optional payment and a festival instead of a date.',
  text: qrMenuText,
  ai: {
    title: {
      text: 'QR code menu for Kayal Seafood Kitchen',
      quote: 'Kayal Seafood Kitchen in Fort Kochi',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a QR code menu for 18 tables',
        quotes: ['We want a QR code menu for our 18 tables'],
        reason: SAID,
      }),
      make('i2', {
        category: 'features',
        status: 'confirmed',
        text: 'the menu in English and Malayalam',
        quotes: ['see the menu in English and Malayalam'],
        reason: SAID,
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'ordering from the table',
        quotes: ['order from the table'],
        reason: SAID,
      }),
      make('i4', {
        category: 'features',
        status: 'confirmed',
        text: 'orders go straight to the kitchen tablet',
        quotes: ['Orders should go straight to the kitchen tablet'],
        reason: SAID,
      }),
      make('i5', {
        category: 'features',
        status: 'unclear',
        text: 'good photos of every dish',
        quotes: ['Menu needs good photos of every dish'],
        reason:
          '"Good photos" does not say who shoots them or to what standard: phone photos or a professional shoot.',
        vagueTerm: 'good',
      }),
      make('i6', {
        category: 'features',
        status: 'confirmed',
        text: 'the owner edits prices himself from his phone',
        quotes: ['I must be able to edit them myself from my phone'],
        reason: SAID,
      }),
      make('i7', {
        category: 'features',
        status: 'unclear',
        text: 'UPI payment at the table',
        quotes: ['Payment by UPI at the table would be nice'],
        reason: 'It is not clear whether UPI payment is required or optional.',
        vagueTerm: 'would be nice',
      }),
      make('i8', {
        category: 'constraints',
        status: 'confirmed',
        text: 'a budget of ₹60,000',
        quotes: ['Our budget is ₹60,000'],
        reason: SAID,
      }),
      make('i9', {
        category: 'dates',
        status: 'unclear',
        text: 'start before Onam',
        quotes: ['Can we start before Onam'],
        reason: 'Onam is a festival, not a launch date, and it is asked as a question.',
      }),
      make('m1', {
        category: 'responsibilities',
        status: 'missing',
        text: 'Who takes the dish photos not stated',
        quotes: [],
        reason: "The request doesn't say who supplies photos.",
      }),
      make('m2', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Who provides the kitchen tablet not stated',
        quotes: [],
        reason: "The request doesn't say whether the tablet exists already.",
      }),
      make('m3', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Hosting not stated',
        quotes: [],
        reason: "The request doesn't mention hosting.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i9',
        'What exact date do you need the QR menu ready?',
        '"Before Onam" (a Kerala festival in Aug–Sep) is not a fixed date.',
      ),
      q(
        'q2',
        'high',
        'i7',
        'Must customers pay by UPI at the table, or is paying at the counter fine for now?',
        'Online payment needs a payment gateway.',
      ),
      q(
        'q3',
        'medium',
        'm1',
        'Will you supply the dish photos, or should a photographer be arranged?',
        'Photos for every dish take time to collect.',
      ),
      q(
        'q-photo-std',
        'medium',
        'i5',
        'What standard do the dish photos need: clear phone photos, or a professional shoot in one style?',
        '"Good photos" can mean anything from phone shots to a paid shoot.',
      ),
      q(
        'q4',
        'medium',
        'm2',
        'Do you already have the kitchen tablet, or should we suggest one?',
        'The tablet decides how orders are shown.',
      ),
      q(
        'q5',
        'low',
        undefined,
        "Should dishes be hidden once the day's catch runs out?",
        'It changes how the menu is edited.',
      ),
      q(
        'q6',
        'low',
        'm3',
        'Do you already have a domain name and hosting?',
        'Hosting affects cost and setup time.',
      ),
    ],
  },
};

const propertyText =
  "Good afternoon. I'm Ananya Khanna, I run Khanna Realty in Sector 54, Gurugram. " +
  'We list about 300 flats and builder floors for resale and rent at a time. ' +
  'We need a property listing website where buyers can filter by sector, budget, BHK and ready-to-move or under-construction. ' +
  "Every listing needs a photo gallery, floor plan and a 'Schedule site visit' button that sends the lead to our CRM, which is Zoho. " +
  'My three agents will add and edit listings. ' +
  'We also want something like 99acres, with owners posting their own properties, but maybe in phase 2. ' +
  'The site must be RERA compliant and show our RERA number on every page. ' +
  'Design should be premium, we deal in ₹2 crore plus homes. ' +
  'Target launch is 1 March. Budget we can discuss on call.';

const property: ExampleSource = {
  id: 'property-listing',
  label: 'Gurugram property listing site',
  description: 'Detailed features, but a "premium" look, a maybe-phase-2 feature and no budget.',
  text: propertyText,
  ai: {
    title: {
      text: 'Khanna Realty property listing website',
      quote: 'Khanna Realty in Sector 54, Gurugram',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a property listing website',
        quotes: ['We need a property listing website'],
        reason: SAID,
      }),
      make('i2', {
        category: 'features',
        status: 'confirmed',
        text: 'filters for sector, budget, BHK and ready-to-move or under-construction',
        quotes: [
          'buyers can filter by sector, budget, BHK and ready-to-move or under-construction',
        ],
        reason: SAID,
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'a photo gallery and floor plan on every listing',
        quotes: ['Every listing needs a photo gallery, floor plan'],
        reason: SAID,
      }),
      make('i4', {
        category: 'features',
        status: 'confirmed',
        text: 'a Schedule site visit button that sends the lead to Zoho CRM',
        quotes: ["a 'Schedule site visit' button that sends the lead to our CRM", 'which is Zoho'],
        reason: SAID,
      }),
      make('i5', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'three agents add and edit listings',
        quotes: ['My three agents will add and edit listings'],
        reason: SAID,
      }),
      make('i6', {
        category: 'constraints',
        status: 'confirmed',
        text: 'RERA compliant, with the RERA number on every page',
        quotes: ['The site must be RERA compliant and show our RERA number on every page'],
        reason: SAID,
      }),
      make('i7', {
        category: 'dates',
        status: 'confirmed',
        text: 'target launch on 1 March',
        quotes: ['Target launch is 1 March'],
        reason: SAID,
      }),
      make('i8', {
        category: 'constraints',
        status: 'unclear',
        text: 'about 300 flats and builder floors listed at a time',
        quotes: ['We list about 300 flats and builder floors for resale and rent at a time'],
        reason:
          '"About 300" is an estimate; the real number at peak affects search speed and hosting.',
        vagueTerm: 'about',
      }),
      make('i9', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'owners posting their own properties, like 99acres, maybe in phase 2',
        quotes: [
          'something like 99acres, with owners posting their own properties, but maybe in phase 2',
        ],
        reason: 'It is not clear whether owner posting is part of this project or a later phase.',
      }),
      make('i10', {
        category: 'constraints',
        status: 'unclear',
        text: 'a premium design for ₹2 crore plus homes',
        quotes: ['Design should be premium, we deal in ₹2 crore plus homes'],
        reason:
          '"Premium" is a feel, not a spec; ask for 2 property sites whose look they want to match.',
        vagueTerm: 'premium',
      }),
      make('i11', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'budget to be discussed on a call',
        quotes: ['Budget we can discuss on call'],
        reason: '"To be discussed on a call" gives no figure, so the work cannot be priced yet.',
      }),
      make('m1', {
        category: 'features',
        status: 'missing',
        text: 'Whether listings need a map view not stated',
        quotes: [],
        reason: "The request doesn't mention maps.",
      }),
      make('m2', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Hosting and domain not stated',
        quotes: [],
        reason: "The request doesn't mention hosting.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i11',
        'What budget range should we plan around before the call?',
        'The budget decides what can be built.',
      ),
      q(
        'q2',
        'high',
        'i9',
        'Should property owners be able to post their own listings now, or only in phase 2?',
        'Owner accounts and moderation are a large extra piece of work.',
      ),
      q(
        'q3',
        'medium',
        'i10',
        'Can you share two property websites whose look feels premium to you?',
        'Examples make "premium" concrete.',
      ),
      q(
        'q4',
        'medium',
        'i4',
        'Do you have Zoho CRM API access, and what should the site-visit form ask (name, phone, preferred date)?',
        'The Zoho link has to be set up on your account.',
      ),
      q(
        'q5',
        'medium',
        'i8',
        'What is the most listings you expect to show at once?',
        'Listing volume affects search and hosting.',
      ),
      q(
        'q6',
        'low',
        'm1',
        'Should listings show on a map of Gurugram sectors?',
        'Maps add setup work and may have usage costs.',
      ),
      q(
        'q7',
        'low',
        'm2',
        'Do you already have a domain name and hosting?',
        'Hosting affects cost and setup time.',
      ),
    ],
  },
};

const ngoText =
  'Namaskar. I am Subhashree Mohanty from Aashray Foundation, Bhubaneswar. ' +
  "We support girls' education in tribal districts of Odisha. " +
  'We need a donation page on our existing WordPress site. ' +
  'Donors should get an 80G receipt automatically by email. ' +
  'We want monthly donations as well as one-time. Please keep the page in English and Odia. ' +
  'We get FCRA funds also, so foreign donations may come later. ' +
  'Our trustee Mr. Bijay Das will approve the design. ' +
  'Small budget as we are an NGO, and the annual report launch is on 26 January.';

const ngo: ExampleSource = {
  id: 'ngo-donation',
  label: 'Bhubaneswar NGO donation page',
  description: 'Short request: features are clear, but the budget and deadline are not.',
  text: ngoText,
  ai: {
    title: {
      text: 'Donation page for Aashray Foundation',
      quote: 'Aashray Foundation, Bhubaneswar',
    },
    items: [
      make('i1', {
        category: 'deliverables',
        status: 'confirmed',
        text: 'a donation page on the existing WordPress site',
        quotes: ['We need a donation page on our existing WordPress site'],
        reason: SAID,
      }),
      make('i2', {
        category: 'features',
        status: 'confirmed',
        text: 'an 80G receipt emailed automatically to donors',
        quotes: ['Donors should get an 80G receipt automatically by email'],
        reason: SAID,
      }),
      make('i3', {
        category: 'features',
        status: 'confirmed',
        text: 'monthly and one-time donations',
        quotes: ['We want monthly donations as well as one-time'],
        reason: SAID,
      }),
      make('i4', {
        category: 'constraints',
        status: 'confirmed',
        text: 'the page in English and Odia',
        quotes: ['keep the page in English and Odia'],
        reason: SAID,
      }),
      make('i5', {
        category: 'responsibilities',
        status: 'confirmed',
        text: 'trustee Mr. Bijay Das approves the design',
        quotes: ['Our trustee Mr. Bijay Das will approve the design'],
        reason: SAID,
      }),
      make('i6', {
        category: 'open_decisions',
        status: 'unclear',
        text: 'foreign donations under FCRA may come later',
        quotes: ['We get FCRA funds also, so foreign donations may come later'],
        reason:
          'Foreign donations need a separate FCRA account; it is not clear if they are in scope.',
      }),
      make('i7', {
        category: 'constraints',
        status: 'unclear',
        text: 'a small NGO budget',
        quotes: ['Small budget as we are an NGO'],
        reason: '"Small NGO budget" gives no amount; ask for the most the foundation can spend.',
        vagueTerm: 'small',
      }),
      make('i8', {
        category: 'dates',
        status: 'unclear',
        text: 'the annual report launch is on 26 January',
        quotes: ['the annual report launch is on 26 January'],
        reason: 'It is not clear whether the page must be live by the report launch.',
      }),
      make('m1', {
        category: 'open_decisions',
        status: 'missing',
        text: 'Payment gateway not stated',
        quotes: [],
        reason: "The request doesn't say how donations are collected.",
      }),
      make('m2', {
        category: 'features',
        status: 'missing',
        text: 'Collecting donor PAN for 80G receipts not stated',
        quotes: [],
        reason: '80G receipts need the donor PAN, but the request does not mention it.',
      }),
      make('m3', {
        category: 'responsibilities',
        status: 'missing',
        text: 'Who supplies the 80G registration details not stated',
        quotes: [],
        reason: "The request doesn't say who provides them.",
      }),
    ],
    questions: [
      q(
        'q1',
        'high',
        'i8',
        'Must the donation page be live before the annual report launch on 26 January?',
        'The report launch is the only date given.',
      ),
      q(
        'q2',
        'high',
        'i7',
        'What budget in ₹ can the foundation set aside for this page?',
        '"Small" does not give a figure.',
      ),
      q(
        'q3',
        'high',
        'm1',
        'Which payment gateway do you use or prefer, such as Razorpay?',
        'Recurring donations need gateway support.',
      ),
      q(
        'q4',
        'medium',
        'i6',
        'Should the page accept foreign donations now, or only Indian donations for now?',
        'FCRA donations need a separate bank account and checks.',
      ),
      q(
        'q5',
        'medium',
        'm2',
        "Should the donation form collect the donor's PAN number?",
        "An 80G tax-exemption receipt is not valid without the donor's PAN.",
      ),
      q(
        'q6',
        'low',
        'm3',
        "Who will share the 80G tax-exemption registration number and the signatory's details?",
        'They must appear on every receipt.',
      ),
    ],
  },
};

export const EXAMPLE_SOURCES: ExampleSource[] = [
  bakery,
  clinic,
  event,
  kirana,
  streetwear,
  gst,
  coaching,
  qrMenu,
  property,
  ngo,
];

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
        reason: '"Modern" means different things to different people.',
        vagueTerm: 'modern',
      }),
      make('i4', {
        category: 'features',
        status: 'unclear',
        text: 'some way to order online',
        quotes: ['order online somehow, maybe some kind of form'],
        reason: 'They are not sure what the ordering should be.',
        vagueTerm: 'somehow',
      }),
      make('i5', {
        category: 'dates',
        status: 'unclear',
        text: 'done soon, before Diwali',
        quotes: ['done soon, ideally before Diwali'],
        reason: '"Soon" does not give a real date.',
        vagueTerm: 'soon',
      }),
      make('i6', {
        category: 'constraints',
        status: 'unclear',
        text: 'an affordable budget',
        quotes: ['Our budget is affordable'],
        reason: '"Affordable" does not say what the budget is.',
        vagueTerm: 'affordable',
      }),
      make('i7', {
        category: 'constraints',
        status: 'unclear',
        text: 'a user-friendly site',
        quotes: ['make it user-friendly'],
        reason: '"User-friendly" is a goal, not a requirement.',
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
        'By which date should the website be live ahead of Diwali?',
        '"Soon" does not give a real date.',
      ),
      q(
        'q3',
        'high',
        'i4',
        'Should customers just send an order request, or pay online too?',
        '"Some kind of form" can mean very different amounts of work.',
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
        reason: '"Festive" and "quickly" are not specific enough to build from.',
        vagueTerm: 'quickly',
      }),
      make('i9', {
        category: 'constraints',
        status: 'unclear',
        text: 'the last invite site was far too slow',
        quotes: ['our last invite site was far too slow and guests gave up'],
        reason: 'They do not say how fast the new site must be.',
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

export const EXAMPLE_SOURCES: ExampleSource[] = [bakery, clinic, event];

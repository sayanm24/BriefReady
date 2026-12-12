// Date and money wording shared by Basic mode and the topic-coverage check.
const MONTHS =
  'jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?';
const WEEKDAYS_FULL = 'monday|tuesday|wednesday|thursday|friday|saturday|sunday';
// Short forms only where they are unlikely to be ordinary words ("sun", "sat", "mon" and "wed" are left out).
const WEEKDAYS = `${WEEKDAYS_FULL}|tues?|thu(?:rs?)?|fri`;
const END_OF = 'eod|eow|eom|end of (?:the )?(?:day|week|month|year)';
export const DATE_RE = new RegExp(
  `\\b(deadline|due|launch|go[- ]live|opening(?!\\s+(?:hours?|times?|timings?))|opens?|ready (?:by|before)|before|until|diwali|holi|dussehra|navratri|eid|asap|as soon as possible|soon|next (?:week|month)|this (?:week|month)|weeks?|months?|days?|fortnights?|weekends?|today|tomorrow|tonight|${WEEKDAYS}|${END_OF}|quarter|q[1-4]|20\\d\\d|${MONTHS}|\\d{1,2}/\\d{1,2}|\\d{1,2}[-.]\\d{1,2}[-.]\\d{2,4}|\\d{1,2}(?:st|nd|rd|th))\\b`,
  'i',
);
const NUMBER =
  '\\d+|(?:a\\s+)?few|(?:a\\s+)?couple(?:\\s+of)?|an?|one|two|three|four|five|six|seven|eight|nine|ten|eleven|twelve';
const DAY_OF_MONTH = `\\d{1,2}(?:st|nd|rd|th)(?:\\s+(?:of\\s+)?(?:${MONTHS}))?|\\d{1,2}\\s+(?:${MONTHS})|(?:${MONTHS})\\s+\\d{1,2}(?:st|nd|rd|th)?`;
// A deadline phrase can become its own dates clause: "in 3 days", "by Friday", "before the 15th", "tomorrow".
export const DEADLINE_RE = new RegExp(
  [
    `\\b(?:in|within|by|before|after|under|next)\\s+(?:the\\s+)?(?:next\\s+)?(?:${NUMBER})\\s+(?:business\\s+|working\\s+)?(?:hours?|days?|weeks?|months?|years?|fortnights?)\\b`,
    `\\b(?:by|before|on|until|till)\\s+(?:the\\s+)?(?:today|tomorrow|tonight|${END_OF}|(?:next|this)\\s+(?:week|month|year|weekend|${WEEKDAYS_FULL})|${WEEKDAYS}|${DAY_OF_MONTH}|${MONTHS}|\\d{1,2}[-./]\\d{1,2}(?:[-./]\\d{2,4})?)\\b`,
    `\\b(?:next|this)\\s+(?:week|month|year|weekend|fortnight|${WEEKDAYS_FULL})\\b`,
    `\\b(?:today|tomorrow|tonight|${END_OF})\\b`,
  ].join('|'),
  'i',
);
export const MONEY_RE =
  /[$£€₹]\s?\d|\b(?:rs\.?|inr)\s?\d|\b\d[\d,.]*\s?(?:k|usd|eur|gbp|inr|rs|rupees|lakhs?|lacs?|crores?|dollars|pounds|euros)\b/i;

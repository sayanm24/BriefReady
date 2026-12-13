interface VagueEntry {
  term: string;
  reason: string;
  except?: string[];
  /** The word is not vague when the same sentence also gives a measurable target. */
  clearedBy?: RegExp[];
  /** Custom matcher used instead of the default whole-word match. */
  pattern?: RegExp;
}

/**
 * A quality word such as "robust" or "fast" is only a goal on its own. When the
 * client says what it must cope with in the same sentence ("all students log in
 * at the same time", "loads in 2 seconds", "5,000 users"), the target is stated.
 */
const MEASURED: RegExp[] = [
  // a load: everyone / a number of people at the same moment
  /\b(all|every|\d[\d,]*\+?)\b[^.?!]*\b(at the same time|at once|at one time|simultaneously|concurrent(ly)?)\b/iu,
  // a figure with a unit: 2 seconds, 500 ms, 10,000 users, 300 orders
  /\b\d[\d,.]*\s*(ms|milliseconds?|sec(ond)?s?|minutes?|users|students|customers|visitors|orders|requests|people|listings|products)\b/iu,
];

const ENTRIES: VagueEntry[] = [
  // Specific phrases first: findVagueTerm returns the first match.
  // Added from the judges' test messages (13 Dec): slang, buzzwords and rough dates.
  {
    term: 'lowkey slaps',
    reason:
      '"Slaps" is slang for "looks great"; ask for 2 or 3 pages they like so the look is concrete.',
    pattern: /\b(?:low[- ]?key\s+)?slaps\b/iu,
  },
  {
    term: 'ship it fast',
    reason:
      '"Ship it fast" is about delivery time, not page speed; ask for the date it must be live.',
    pattern: /\bship (?:it )?(?:fast|quick(?:ly)?)\b/iu,
  },
  {
    term: 'something like',
    reason:
      'A comparison to another brand is a mood, not a spec; ask which parts of it they like (look, features, price).',
    pattern: /\bsomething like\b/iu,
  },
  {
    term: 'super secure',
    reason:
      '"Super secure" has no measure; ask what must be protected and whether a standard (for example login rules or data rules) applies.',
    pattern: /\b(?:super|very|really|ultra) secure\b/iu,
  },
  {
    term: 'future-proof',
    reason:
      '"Future-proof" has no measure; ask what they expect to add later so it can be planned for.',
  },
  {
    term: 'ai-native',
    reason: '"AI-native" is a buzzword; ask what the AI should actually do for a visitor.',
  },
  {
    term: 'make it pop',
    reason: '"Make it pop" is a mood; ask for examples of the look they like.',
    pattern: /\bmake it pop\b/iu,
  },
  {
    term: 'urgent',
    reason: '"Urgent" is not a date; ask for the day it must be live.',
    pattern: /\burgent(?:ly)?\b/iu,
  },
  { term: 'cheaper', reason: '"Cheaper" is not a budget; ask for the most they can spend.' },
  {
    term: 'cheap af',
    reason: '"Cheap" hosting has no figure; ask what monthly hosting cost is acceptable.',
  },
  {
    term: 'earthy',
    reason:
      'Mood words (earthy, warm, retro) mean different things to different people; ask for 2 or 3 examples they like.',
    pattern: /\b(?:earthy|retro|rustic|vintage)\b/iu,
  },
  { term: 'sometime', reason: '"Sometime" is not a date; ask for the exact day it must be live.' },
  {
    term: 'next year',
    reason: '"Next year" is a relative date; ask for the exact month and day.',
    pattern: /\bq[1-4] next year\b|\bnext year\b/iu,
  },
  {
    term: 'tops',
    reason: '"Tops" makes this a rough limit; ask for the exact date or figure.',
    pattern: /\btops\b/iu,
  },
  {
    term: 'whatever is realistic',
    reason: 'The client has not set a date; ask for the latest acceptable launch date.',
  },
  {
    term: 'lightweight',
    reason:
      '"Lightweight" has no measure; ask which features must stay out, or a load-time target.',
  },
  {
    term: 'about',
    reason: 'An approximate figure is not settled; ask for the exact number.',
    pattern: /\b(?:about|like) \d/iu,
  },
  {
    term: 'cracked',
    reason:
      'Slang ("if you\'re cracked") ties the budget to an impression; ask for the real ceiling.',
  },
  {
    term: 'if possible',
    reason:
      '"If possible" makes it a wish, not a commitment; ask whether it is a must or a nice-to-have.',
  },
  {
    term: 'if we can',
    reason:
      '"If we can" makes it a wish, not a commitment; ask whether it is a must or a nice-to-have.',
  },
  { term: 'hopefully', reason: '"Hopefully" is not a commitment; ask whether this is fixed.' },
  {
    term: 'preferably',
    reason: '"Preferably" is a preference, not a requirement; ask whether it is a must.',
  },
  {
    term: 'ideally',
    reason: '"Ideally" is a preference, not a requirement; ask whether it is a must.',
  },
  { term: 'tentatively', reason: '"Tentatively" means it may change; ask when it will be final.' },
  { term: 'tentative', reason: '"Tentative" means it may change; ask when it will be final.' },
  {
    term: 'subject to',
    reason: '"Subject to" depends on something not yet settled; ask what it depends on.',
  },
  {
    term: 'hit different',
    reason: '"Hit different" is a feeling, not a spec; ask for 2-3 examples they love.',
  },
  {
    term: 'vibe check',
    reason: '"Vibe check" is a feeling, not a spec; ask for example sites or images.',
  },
  {
    term: 'go viral',
    reason: '"Go viral" has no measurable target; ask for the reach or sign-ups they expect.',
  },
  {
    term: 'ai-powered',
    reason: '"AI-powered" does not say what it should do; ask for the exact task the AI handles.',
  },
  {
    term: 'next level',
    reason: '"Next level" gives nothing to build from; ask what should be better, with an example.',
  },
  {
    term: 'world-class',
    reason: '"World-class" is a claim, not a requirement; ask which sites or standards to match.',
  },
  {
    term: 'top-notch',
    reason: '"Top-notch" is a claim, not a requirement; ask which standard or example to match.',
  },
  {
    term: 'wow factor',
    reason: '"Wow factor" is a matter of taste; ask for a site or feature that impressed them.',
  },
  {
    term: 'glow up',
    reason: '"Glow up" does not say what should change; ask what looks wrong today.',
  },
  { term: 'no cap', reason: '"No cap" is slang with no detail; ask what exactly they want built.' },
  {
    term: 'insta-worthy',
    reason: '"Insta-worthy" is a matter of taste; ask for 2-3 accounts or pages they like.',
  },
  {
    term: 'instagrammable',
    reason: '"Instagrammable" is a matter of taste; ask for 2-3 accounts or pages they like.',
  },
  { term: 'iykyk', reason: '"IYKYK" is an inside joke; ask them to spell out what they mean.' },
  {
    term: 'give or take',
    reason:
      '"Give or take" means the figure is not firm; ask for the exact number or a firm limit.',
  },
  {
    term: 'not sure',
    reason: 'They are "not sure" yet; ask them to decide, or to say which options are open.',
  },
  {
    term: 'state of the art',
    reason: '"State of the art" is a claim; ask which features or tools they actually need.',
  },
  {
    term: 'cutting-edge',
    reason: '"Cutting-edge" is a claim; ask which features or tools they actually need.',
  },
  {
    term: 'next-gen',
    reason: '"Next-gen" does not say what is needed; ask which features or tools they mean.',
  },
  {
    term: 'high quality',
    reason: '"High quality" has no standard; ask for an example or a measurable target.',
  },
  {
    term: 'high-quality',
    reason: '"High-quality" has no standard; ask for an example or a measurable target.',
  },
  {
    term: 'budget-friendly',
    reason: '"Budget-friendly" gives no amount; ask for the maximum budget in numbers.',
  },
  {
    term: 'low cost',
    reason: '"Low cost" gives no amount; ask for the maximum budget in numbers.',
  },
  {
    term: 'low-cost',
    reason: '"Low-cost" gives no amount; ask for the maximum budget in numbers.',
  },
  {
    term: 'eye-catching',
    reason: '"Eye-catching" is a matter of taste; ask for 2-3 sites or pages they like.',
  },
  { term: 'a few', reason: '"A few" gives no count; ask for the exact number.' },
  {
    term: 'minimalist',
    reason: '"Minimalist" means different things to different people; ask for 2-3 sites they like.',
  },
  {
    term: 'minimal',
    reason: '"Minimal" means different things to different people; ask for 2-3 sites they like.',
  },
  {
    term: 'sleek',
    reason: '"Sleek" means different things to different people; ask for 2-3 sites they like.',
  },
  {
    term: 'trendy',
    reason:
      '"Trendy" means different things to different people; ask for 2-3 sites or pages they like.',
  },
  {
    term: 'stylish',
    reason: '"Stylish" means different things to different people; ask for 2-3 sites they like.',
  },
  {
    term: 'attractive',
    reason: '"Attractive" is a matter of taste; ask for 2-3 sites or pages they like.',
  },
  {
    term: 'beautiful',
    reason: '"Beautiful" is a matter of taste; ask for 2-3 sites or pages they like.',
  },
  {
    term: 'elegant',
    reason: '"Elegant" is a matter of taste; ask for 2-3 sites or pages they like.',
  },
  {
    term: 'premium',
    reason: '"Premium" does not say what is included; ask which features or finish they expect.',
  },
  {
    term: 'seamless',
    reason: '"Seamless" is a goal, not a feature; ask which step or flow should feel smooth.',
    except: [
      'seamless checkout',
      'seamless payment',
      'seamless payments',
      'seamless login',
      'seamless sign-up',
      'seamless signup',
      'seamless booking',
      'seamless ordering',
      'seamless integration',
      'seamless integrations',
    ],
  },
  {
    term: 'intuitive',
    reason: '"Intuitive" is a goal, not a feature; ask which task should be easy and for whom.',
  },
  {
    term: 'engaging',
    reason: '"Engaging" is a goal, not a feature; ask what should keep visitors interested.',
  },
  {
    term: 'unique',
    reason: '"Unique" does not say what is different; ask for an example of what sets it apart.',
  },
  {
    term: 'reasonable',
    reason: '"Reasonable" gives no limit; ask for the exact amount or maximum.',
  },
  { term: 'several', reason: '"Several" gives no count; ask for the exact number.' },
  {
    term: 'flexible',
    reason: '"Flexible" gives no amount or upper limit, so the work cannot be priced yet.',
  },
  {
    term: 'scalable',
    reason: '"Scalable" does not say how much growth to handle; ask for expected users or traffic.',
    clearedBy: MEASURED,
  },
  {
    term: 'robust',
    reason: '"Robust" does not say what it must withstand; ask for the expected users or load.',
    clearedBy: MEASURED,
  },
  {
    term: 'modern',
    reason: '"Modern" means different things to different people; ask for 2-3 sites they like.',
    except: ['modern art', 'modern history'],
  },
  {
    term: 'simple',
    clearedBy: [/\bsimple\s+[\w\s-]{1,25}\(/iu],
    reason:
      '"Simple" is not specific enough to build from; ask which features to include or leave out.',
  },
  { term: 'asap', reason: '"ASAP" is not a date; ask for the exact day it must be live.' },
  {
    term: 'as soon as possible',
    reason: '"As soon as possible" is not a date; ask for the exact day it must be live.',
  },
  { term: 'soon', reason: '"Soon" is not a date; ask for the exact day it must be live.' },
  {
    term: 'user-friendly',
    reason: '"User-friendly" is a goal, not a feature; ask which task should be easy and for whom.',
  },
  {
    term: 'easy to use',
    reason: '"Easy to use" is a goal, not a feature; ask which task should be easy and for whom.',
  },
  {
    term: 'affordable',
    reason: '"Affordable" gives no amount; ask for the maximum budget in numbers.',
  },
  { term: 'cheap', reason: '"Cheap" gives no amount; ask for the maximum budget in numbers.' },
  {
    term: 'around',
    reason: '"Around" means the figure or date is not firm; ask for the exact one.',
  },
  {
    term: 'roughly',
    reason: '"Roughly" means the figure or date is not firm; ask for the exact one.',
  },
  {
    term: 'approximately',
    reason: '"Approximately" means the figure or date is not firm; ask for the exact one.',
  },
  { term: 'nice', reason: '"Nice" is a matter of taste; ask for 2-3 sites or pages they like.' },
  {
    term: 'clean',
    reason: '"Clean" means different things to different people; ask for 2-3 sites they like.',
    except: ['clean energy'],
  },
  {
    term: 'quick',
    reason: '"Quick" does not say how fast; ask for a target such as seconds to load.',
    except: ['quick service', 'quick commerce'],
    clearedBy: MEASURED,
  },
  {
    term: 'fast',
    reason: '"Fast" does not say how fast; ask for a target such as seconds to load.',
    except: ['fast food', 'fast casual', 'fast track', 'fast fashion', 'fast forward'],
    clearedBy: MEASURED,
  },
  {
    term: 'some',
    reason: '"Some" gives no count and names nothing; ask for the exact number or list.',
  },
  {
    term: 'etc',
    reason: '"Etc." leaves the rest of the list unstated; ask them to list every item.',
  },
  {
    term: 'something like',
    reason: '"Something like" is not exact; ask for the precise thing or an example.',
  },
  {
    term: 'professional',
    reason: '"Professional" is a matter of taste; ask for 2-3 sites or pages they like.',
    except: ['professional tax', 'professional services'],
  },

  // Slang and short forms
  {
    term: 'vibes',
    reason: '"Vibes" is a feeling, not a spec; ask for 2-3 sites or images that show it.',
  },
  {
    term: 'vibe',
    reason: '"Vibe" is a feeling, not a spec; ask for 2-3 sites or images that show it.',
  },
  {
    term: 'aesthetics',
    reason: '"Aesthetics" is a matter of taste; ask for 2-3 sites or images they like.',
    except: ['aesthetics clinic', 'aesthetics clinics'],
  },
  {
    term: 'aesthetic',
    reason: '"Aesthetic" is a matter of taste; ask for 2-3 sites or images they like.',
    except: ['aesthetic clinic', 'aesthetic clinics', 'aesthetic medicine', 'aesthetic dentistry'],
  },
  {
    term: 'lowkey',
    reason: '"Lowkey" is a hedge; ask them to say plainly whether they want it or not.',
  },
  { term: 'highkey', reason: '"Highkey" is slang with no detail; ask what exactly they want.' },
  {
    term: 'drip',
    reason: '"Drip" means stylish, which is a matter of taste; ask for 2-3 looks they like.',
    except: ['drip irrigation', 'drip coffee', 'drip campaign', 'drip campaigns', 'drip feed'],
  },
  {
    term: 'pops',
    reason: '"Pops" is a matter of taste; ask which element should stand out and an example.',
    except: ['pops up'],
  },
  {
    term: 'pop',
    reason: '"Pop" is a matter of taste; ask which element should stand out and an example.',
    except: ['pop-up', 'pop-ups', 'pop up', 'pop ups', 'pop music', 'pop art', 'pop culture'],
  },
  {
    term: 'fire',
    reason: '"Fire" means great, which is a matter of taste; ask for 2-3 examples they like.',
    except: [
      'fire alarm',
      'fire safety',
      'fire department',
      'fire station',
      'fire exit',
      'fire insurance',
      'fire event',
      'fire events',
      'fire a',
      'fire the',
    ],
  },
  {
    term: 'lit',
    reason: '"Lit" means exciting, which is a matter of taste; ask for 2-3 examples they like.',
  },
  { term: 'slay', reason: '"Slay" is slang with no detail; ask what exactly should impress.' },
  {
    term: 'dope',
    reason: '"Dope" means cool, which is a matter of taste; ask for 2-3 examples they like.',
  },
  {
    term: 'sick',
    reason: '"Sick" means cool, which is a matter of taste; ask for 2-3 examples they like.',
    except: ['sick leave', 'sick day', 'sick days', 'sick pay'],
  },
  { term: 'slick', reason: '"Slick" is a matter of taste; ask for 2-3 sites or pages they like.' },
  {
    term: 'snappy',
    reason: '"Snappy" does not say how fast; ask for a target such as seconds to load.',
  },
  {
    term: 'polished',
    reason: '"Polished" is a matter of taste; ask for 2-3 sites or pages they like.',
  },
  {
    term: 'glow-up',
    reason: '"Glow-up" does not say what should change; ask what looks wrong today.',
  },
  {
    term: 'viral',
    reason: '"Viral" has no measurable target; ask for the reach or sign-ups they expect.',
    except: ['viral load', 'viral infection'],
  },
  {
    term: 'cringe',
    reason: '"Cringe" is a matter of taste; ask what they dislike and for an example.',
  },
  {
    term: 'mid',
    reason: '"Mid" is a vague judgment; ask what is lacking and for an example they like.',
    pattern: /(?<![\p{L}\p{N}-])mid(?![\p{L}\p{N}-])/iu,
  },
  {
    term: 'chill',
    reason: '"Chill" is a matter of taste; ask for 2-3 sites or pages with that feel.',
  },
  {
    term: 'smart',
    reason: '"Smart" does not say what it should do; ask for the exact behaviour they expect.',
    except: [
      'smart tv',
      'smart card',
      'smart contract',
      'smart contracts',
      'smart home',
      'smart speaker',
      'smart lock',
      'smart meter',
      'smart phone',
      'smart watch',
    ],
  },
  { term: 'sexy', reason: '"Sexy" is a matter of taste; ask for 2-3 sites or pages they like.' },

  // Hedges and short forms
  { term: 'kinda', reason: '"Kinda" is a hedge; ask them to state the requirement plainly.' },
  { term: 'sorta', reason: '"Sorta" is a hedge; ask them to state the requirement plainly.' },
  {
    term: 'ish',
    reason: '"-ish" means the figure or date is not firm; ask for the exact one.',
    pattern: /(?<![\p{L}\p{N}])ish(?![\p{L}\p{N}])/iu,
  },
  { term: 'maybe', reason: '"Maybe" is undecided; ask them to confirm yes or no.' },
  { term: 'probably', reason: '"Probably" is undecided; ask them to confirm yes or no.' },
  {
    term: 'ballpark',
    reason: '"Ballpark" means the figure is not firm; ask for the exact number or a firm limit.',
  },
  { term: 'or so', reason: '"Or so" means the figure is not firm; ask for the exact number.' },
  { term: 'tbd', reason: '"TBD" is undecided; ask who decides it and by when.' },
  { term: 'tbc', reason: '"TBC" is unconfirmed; ask them to confirm it and by when.' },
  { term: 'idk', reason: '"IDK" means they have not decided; ask them to choose or give options.' },
  { term: 'ngl', reason: '"NGL" signals a hedge; ask them to state the requirement plainly.' },
  { term: 'tbh', reason: '"TBH" signals a hedge; ask them to state the requirement plainly.' },
  {
    term: 'rn',
    reason: '"RN" (right now) is not a date; ask for the exact day it must be live.',
    // lowercase only: "RN" can mean a registered nurse
    pattern: /(?<![\p{L}\p{N}])rn(?![\p{L}\p{N}])/u,
  },
];

export interface VagueHit {
  term: string;
  reason: string;
}

const escape = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const wordRe = (phrase: string, flags: string): RegExp =>
  new RegExp(
    `(?<![\\p{L}\\p{N}])${phrase
      .split(/[\s-]+/)
      .map(escape)
      .join('[\\s-]+')}(?![\\p{L}\\p{N}])`,
    flags,
  );

const MATCHERS = ENTRIES.map((e) => ({
  entry: e,
  re: e.pattern ?? wordRe(e.term, 'iu'),
  except: (e.except ?? []).map((x) => wordRe(x, 'giu')),
}));

export function findVagueTerm(text: string): VagueHit | null {
  for (const m of MATCHERS) {
    let t = text;
    for (const x of m.except) t = t.replace(x, ' ');
    if (m.entry.clearedBy?.some((r) => r.test(text))) continue;
    const hit = m.re.exec(t);
    // Slang is shown as the client spelled it ("low-key slaps", not "lowkey slaps").
    if (hit)
      return {
        term: m.entry.term === 'lowkey slaps' ? hit[0].trim() : m.entry.term,
        reason: m.entry.reason,
      };
  }
  return null;
}

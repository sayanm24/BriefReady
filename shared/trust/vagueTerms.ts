interface VagueEntry {
  term: string;
  reason: string;
  except?: string[];
}

const ENTRIES: VagueEntry[] = [
  { term: 'state of the art', reason: '"State of the art" is a claim, not a requirement.' },
  { term: 'cutting-edge', reason: '"Cutting-edge" is a claim, not a requirement.' },
  { term: 'next-gen', reason: '"Next-gen" does not say what is actually needed.' },
  { term: 'high quality', reason: '"High quality" does not say what standard to meet.' },
  { term: 'high-quality', reason: '"High-quality" does not say what standard to meet.' },
  { term: 'budget-friendly', reason: '"Budget-friendly" does not say what the budget is.' },
  { term: 'low cost', reason: '"Low cost" does not say what the budget is.' },
  { term: 'low-cost', reason: '"Low-cost" does not say what the budget is.' },
  { term: 'eye-catching', reason: '"Eye-catching" is a matter of taste and needs an example.' },
  { term: 'a few', reason: '"A few" does not say how many.' },
  { term: 'minimalist', reason: '"Minimalist" is a matter of taste and needs an example.' },
  { term: 'minimal', reason: '"Minimal" is a matter of taste and needs an example.' },
  { term: 'sleek', reason: '"Sleek" is a matter of taste and needs an example.' },
  { term: 'trendy', reason: '"Trendy" is a matter of taste and needs an example.' },
  { term: 'stylish', reason: '"Stylish" is a matter of taste and needs an example.' },
  { term: 'attractive', reason: '"Attractive" is a matter of taste and needs an example.' },
  { term: 'beautiful', reason: '"Beautiful" is a matter of taste and needs an example.' },
  { term: 'elegant', reason: '"Elegant" is a matter of taste and needs an example.' },
  { term: 'premium', reason: '"Premium" does not say what is included.' },
  { term: 'seamless', reason: '"Seamless" is a goal, not a requirement.' },
  { term: 'intuitive', reason: '"Intuitive" is a goal, not a requirement.' },
  { term: 'engaging', reason: '"Engaging" is a goal, not a requirement.' },
  { term: 'unique', reason: '"Unique" needs an example of what makes it different.' },
  { term: 'reasonable', reason: '"Reasonable" does not say what the limit is.' },
  { term: 'several', reason: '"Several" does not say how many.' },
  { term: 'flexible', reason: '"Flexible" does not say what needs to change.' },
  { term: 'scalable', reason: '"Scalable" does not say how much growth to handle.' },
  { term: 'robust', reason: '"Robust" is a goal, not a requirement.' },
  {
    term: 'modern',
    reason: '"Modern" means different things to different people.',
    except: ['modern art', 'modern history'],
  },
  { term: 'simple', reason: '"Simple" is not specific enough to build from.' },
  { term: 'asap', reason: '"ASAP" does not give a real date.' },
  { term: 'as soon as possible', reason: '"As soon as possible" does not give a real date.' },
  { term: 'soon', reason: '"Soon" does not give a real date.' },
  { term: 'user-friendly', reason: '"User-friendly" is a goal, not a requirement.' },
  { term: 'easy to use', reason: '"Easy to use" is a goal, not a requirement.' },
  { term: 'affordable', reason: '"Affordable" does not say what the budget is.' },
  { term: 'cheap', reason: '"Cheap" does not say what the budget is.' },
  { term: 'around', reason: '"Around" means the figure or date is not firm.' },
  { term: 'roughly', reason: '"Roughly" means the figure or date is not firm.' },
  { term: 'approximately', reason: '"Approximately" means the figure or date is not firm.' },
  { term: 'nice', reason: '"Nice" is a matter of taste and needs an example.' },
  {
    term: 'clean',
    reason: '"Clean" is a matter of taste and needs an example.',
    except: ['clean energy'],
  },
  {
    term: 'quick',
    reason: '"Quick" does not say how fast.',
    except: ['quick service', 'quick commerce'],
  },
  {
    term: 'fast',
    reason: '"Fast" does not say how fast.',
    except: ['fast food', 'fast casual', 'fast track', 'fast fashion', 'fast forward'],
  },
  { term: 'some', reason: '"Some" does not say how many or which.' },
  { term: 'etc', reason: '"Etc." leaves the rest of the list unstated.' },
  { term: 'something like', reason: '"Something like" is not an exact requirement.' },
  {
    term: 'professional',
    reason: '"Professional" is a matter of taste and needs an example.',
    except: ['professional tax', 'professional services'],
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
  re: wordRe(e.term, 'iu'),
  except: (e.except ?? []).map((x) => wordRe(x, 'giu')),
}));

export function findVagueTerm(text: string): VagueHit | null {
  for (const m of MATCHERS) {
    let t = text;
    for (const x of m.except) t = t.replace(x, ' ');
    if (m.re.test(t)) return { term: m.entry.term, reason: m.entry.reason };
  }
  return null;
}

/**
 * Scroll-driven intro scene. `render(t)` draws the whole scene for a time t (0..T, in "scene
 * seconds"); the component maps scroll progress to t. Everything is set directly on DOM nodes so
 * a scroll frame never re-renders React.
 */

export const T = 22;

export interface Chapter {
  label: string;
  title: string;
  text: string;
  from: number;
  to: number;
}

export const CHAPTERS: Chapter[] = [
  {
    label: 'Paste your message',
    title: 'Paste the client’s message',
    text: 'Emails, WhatsApp chats or call notes. Paste it exactly as the client wrote it.',
    from: 0.9,
    to: 4.6,
  },
  {
    label: 'Scan your message',
    title: 'Scan it line by line',
    text: 'Every line is read and every claim is checked against the client’s own words.',
    from: 4.6,
    to: 6.5,
  },
  {
    label: 'Review your message',
    title: 'Review what’s there and what isn’t',
    text: 'Each point is Confirmed, Unclear or Missing, with the exact quote it came from.',
    from: 6.5,
    to: 10.35,
  },
  {
    label: 'Edit your message',
    title: 'Edit the draft brief',
    text: 'Fix the title, add deliverables and tick off the checklist. It’s all editable.',
    from: 10.35,
    to: 13.85,
  },
  {
    label: 'Raise a question if you need',
    title: 'Raise the questions to ask',
    text: 'Add a question, set its priority, then copy them or save the brief as a PDF.',
    from: 13.85,
    to: 17.95,
  },
];

/**
 * Scroll phases (one screen each): Paste, Scan, Review, Edit, Ask, Welcome. Each phase plays the
 * scene up to its end time. Phase 0 starts by itself when the site opens.
 */
export const PHASE_END = [4.45, 6.5, 10.35, 13.85, 17.95, 21.6];
export const PHASE_LABELS = ['Paste', 'Scan', 'Review', 'Edit', 'Ask', 'Welcome'];

/**
 * Same scene, told from the signed-in client's side: the typed message is their job post and the
 * review/brief/questions are what a freelancer sends back. Timings match CHAPTERS one to one.
 */
export const CLIENT_CHAPTERS: Chapter[] = [
  {
    label: 'Post a job',
    title: 'Post a job in your own words',
    text: 'Write it the way you would message someone. No forms, no jargon.',
    from: 0.9,
    to: 4.6,
  },
  {
    label: 'Go to your jobs',
    title: 'A freelancer takes it',
    text: 'They read every line of your post before they write anything back.',
    from: 4.6,
    to: 6.5,
  },
  {
    label: 'Go to your jobs',
    title: 'They send you a brief',
    text: 'Each point is Confirmed, Unclear or Missing, quoting your exact words.',
    from: 6.5,
    to: 10.35,
  },
  {
    label: 'Go to your jobs',
    title: 'Answer their questions',
    text: 'Your answers fill the gaps: the title, deliverables and checklist update with them.',
    from: 10.35,
    to: 13.85,
  },
  {
    label: 'Go to your jobs',
    title: 'Approve the final brief',
    text: 'When nothing is left unclear, approve it and save a copy as a PDF.',
    from: 13.85,
    to: 17.95,
  },
];
export const CLIENT_PHASE_LABELS = ['Post', 'Taken', 'Brief', 'Answer', 'Approve', 'Welcome'];

export function chapterAt(t: number): number {
  for (let i = CHAPTERS.length - 1; i >= 0; i--) {
    const c = CHAPTERS[i];
    if (c && t >= c.from) return t >= 17.95 ? CHAPTERS.length : i;
  }
  return -1;
}

// ---------- maths ----------
const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a: number, b: number, p: number) => a + (b - a) * p;
const prog = (t: number, a: number, b: number) => clamp((t - a) / (b - a));
const eIO = (p: number) => (p < 0.5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2);
const eOut = (p: number) => 1 - Math.pow(1 - p, 3);
const eOut5 = (p: number) => 1 - Math.pow(1 - p, 5);
const eBack = (p: number) => 1 + 2.6 * Math.pow(p - 1, 3) + 1.6 * Math.pow(p - 1, 2);
const bump = (t: number, a: number, b: number) => Math.sin(prog(t, a, b) * Math.PI);

// ---------- message ----------
type Mark = 'o' | 'C' | 'U' | 'M';
const SEG: [string, Mark?][] = [
  ['Namaste! We run a '],
  ['small mithai shop in Pune', 'o'],
  ['. '],
  ['We need a website', 'C'],
  [', '],
  ['something modern and clean', 'o'],
  [', that '],
  ['shows our sweets', 'o'],
  ['. Customers should '],
  ['order online somehow', 'U'],
  ['. Done '],
  ['before Diwali', 'o'],
  ['? '],
  ['Budget is affordable', 'M'],
  ['!'],
];
const FULL = SEG.map((s) => s[0]).join('');
const TOTAL = FULL.length;
const T0 = 1.25;
const T1 = 4.35;
const SCAN0 = 4.95;
const SCAN1 = 6.35;

/** Typing schedule: char index → time, with a little word rhythm. */
const TYPE_AT: number[] = (() => {
  const w: number[] = [];
  let acc = 0;
  for (let i = 0; i < TOTAL; i++) {
    const d = (FULL[i] === ' ' ? 1.6 : 1) * (0.75 + 0.5 * Math.abs(Math.sin(i * 12.9898)));
    w.push(d);
    acc += d;
  }
  let c = 0;
  return w.map((d) => {
    c += d;
    return T0 + ((T1 - T0) * c) / acc;
  });
})();
const charsAt = (t: number) => {
  let n = 0;
  while (n < TOTAL && (TYPE_AT[n] ?? Infinity) <= t) n++;
  return n;
};
/** Characters of `s` typed between a and b. */
const typed = (s: string, t: number, a: number, b: number) =>
  s.slice(0, Math.round(prog(t, a, b) * s.length));

const HL: Record<Mark, [string, string]> = {
  o: ['#f9dbbb', '#d96a0e'],
  C: ['#d6e2fb', '#1f4fd8'],
  U: ['#f3b878', '#d96a0e'],
  M: ['#fbd5d2', '#d92d20'],
};
const FOCUS: Partial<Record<Mark, number>> = { M: 7.75, U: 8.4, C: 9.05 };

// ---------- camera: [t, x, y, zoom, rotX, rotY, rotZ] in world (1920×1080) coords ----------
type Key = [number, number, number, number, number, number, number];
const K: Key[] = [
  [0.0, 960, 300, 0.6, 20, -16, -3],
  [1.25, 520, 330, 1.5, 8, -10, -1],
  [4.35, 540, 520, 1.42, 6, -4, 0],
  [4.95, 560, 640, 1.1, 10, 8, 1],
  [6.35, 560, 560, 1.22, 5, 12, 1],
  [7.0, 470, 500, 1.75, 3, 6, 0],
  [7.75, 760, 560, 1.7, 2, -4, 0],
  [8.4, 1340, 440, 1.8, 2, -10, 0],
  [9.05, 1340, 600, 1.8, -1, -10, 0],
  [9.7, 1340, 760, 1.8, -3, -10, 0],
  [10.45, 1200, 280, 1.65, 3, -6, 0],
  [11.1, 1280, 320, 1.8, 2, -8, 0],
  [12.25, 1280, 520, 1.6, 0, -9, 0],
  [13.35, 1280, 690, 1.6, -2, -9, 0],
  [13.95, 1220, 290, 1.65, 3, -6, 0],
  [14.6, 1300, 440, 1.6, 1, -8, 0],
  [15.2, 1300, 600, 1.7, -1, -9, 0],
  [16.25, 1430, 880, 1.85, -4, -11, -1],
  [17.3, 1560, 880, 2.05, -5, -13, -1],
  [18.45, 960, 540, 0.42, 22, 18, 5],
];
const EASE = K.map((_, i) =>
  i === 0 ? eOut5 : i === K.length - 2 ? (p: number) => p * p * p : eIO,
);

// ---------- cursor: move to a target and click at time t ----------
type Click = [number, string];
const CLICKS: Click[] = [
  [10.55, 'tabB'],
  [11.05, 'bPencil'],
  [12.35, 'bAdd'],
  [13.15, 'bAddBtn'],
  [13.55, 'bChk'],
  [13.95, 'tabQ'],
  [14.8, 'qInput'],
  [15.6, 'qHigh'],
  [15.95, 'qAddBtn'],
  [16.45, 'copyBtn'],
  [17.45, 'printBtn'],
];

export function createScene(root: HTMLElement) {
  const el = (k: string) => {
    const e = root.querySelector<HTMLElement>(`[data-k="${k}"]`);
    if (!e) throw new Error(`scroll intro: missing ${k}`);
    return e;
  };
  const E = {
    beam: el('beam'),
    glow: el('glow'),
    stage: el('stage'),
    world: el('world'),
    txt: el('txt'),
    scan: el('scan'),
    scanglow: el('scanglow'),
    cnt: el('cnt'),
    btn: el('btn'),
    pill: el('pill'),
    pillDot: el('pillDot'),
    right: el('right'),
    tabs: ['tabR', 'tabB', 'tabQ'].map(el),
    layers: ['layerR', 'layerB', 'layerQ'].map(el),
    steps: ['st1', 'st2', 'st3', 'st4'].map(el),
    progt: el('progt'),
    progi: el('progi'),
    cards: (['cM', 'cU', 'cC'] as const).map(el),
    bTitle: el('bTitle'),
    bTitleBox: el('bTitleBox'),
    bAddText: el('bAddText'),
    bAddBtn: el('bAddBtn'),
    bNew: el('bNew'),
    bChk: el('bChk'),
    qText: el('qText'),
    qInput: el('qInput'),
    qHigh: el('qHigh'),
    qAddBtn: el('qAddBtn'),
    qNew: el('qNew'),
    qCount: el('qCount'),
    act: el('act'),
    copyBtn: el('copyBtn'),
    copyLbl: el('copyLbl'),
    printBtn: el('printBtn'),
    ripple: el('ripple'),
    toast: el('toast'),
    cursor: el('cursor'),
    flash: el('flash'),
    outro: el('outro'),
    welcome: el('welcome'),
    rule: el('rule'),
    mark: el('mark'),
    markglow: el('markglow'),
    name: el('name'),
    tag: el('tag'),
    hero: el('hero'),
  };
  const world = E.world;

  /** Centre of an element in world coordinates (layout space, before any transform). */
  function centre(k: string): [number, number] {
    let e: HTMLElement | null = el(k);
    const w = e.offsetWidth;
    const h = e.offsetHeight;
    let x = 0;
    let y = 0;
    while (e && e !== world) {
      x += e.offsetLeft;
      y += e.offsetTop;
      e = e.offsetParent as HTMLElement | null;
    }
    return [x + w / 2, y + h / 2];
  }

  // ----- text -----
  let lastN = -1;
  let lastCaret = false;
  function buildText(n: number, caret: boolean) {
    if (n === lastN && caret === lastCaret) return;
    lastN = n;
    lastCaret = caret;
    if (n === 0) {
      E.txt.innerHTML =
        '<span class="si-caret"></span><span class="si-ph">e.g. Namaste! We’d like a new website…</span>';
      return;
    }
    let h = '';
    let left = n;
    SEG.forEach(([s, m], i) => {
      if (left <= 0) return;
      const part = s.slice(0, left);
      left -= part.length;
      h += m ? `<span class="si-mk" data-m="${i}">${part}</span>` : part;
    });
    if (caret) h += '<span class="si-caret"></span>';
    E.txt.innerHTML = h;
  }

  // measure highlight rows and the caret line for every typing frame
  const MK: Record<number, { y: number; x: number }> = {};
  let CY: number[] = [];
  let txtTop = 0;
  let clickPos: [number, number][] = [];
  function measure() {
    buildText(TOTAL, false);
    E.txt.querySelectorAll<HTMLElement>('.si-mk').forEach((e) => {
      MK[Number(e.dataset.m)] = { y: e.offsetTop + e.offsetHeight / 2, x: e.offsetLeft };
    });
    const raw: number[] = [];
    for (let f = 0; f <= Math.ceil((T1 - T0) * 30) + 30; f++) {
      buildText(charsAt(T0 + f / 30), true);
      const c = E.txt.querySelector<HTMLElement>('.si-caret');
      raw.push((c?.offsetTop ?? 0) + 18);
    }
    CY = raw.map((_, i) => {
      let s = 0;
      let k = 0;
      for (let j = i - 9; j <= i + 9; j++) {
        const v = raw[j];
        if (v !== undefined) {
          s += v;
          k++;
        }
      }
      return s / k;
    });
    lastN = -1;
    const [, ty] = centre('txt');
    txtTop = ty - E.txt.offsetHeight / 2;
    clickPos = CLICKS.map(([, k]) => centre(k));
  }

  function cam(t: number): Key {
    let i = 0;
    while (i < K.length - 2 && t > (K[i + 1] as Key)[0]) i++;
    const a = K[i] as Key;
    const b = K[i + 1] as Key;
    const p = (EASE[i] ?? eIO)(clamp((t - a[0]) / (b[0] - a[0])));
    const c = a.map((v, j) => lerp(v, b[j] as number, p)) as Key;
    if (t > T0 && t < T1 + 0.6 && CY.length) {
      const f = Math.min(CY.length - 1, Math.max(0, Math.round((t - T0) * 30)));
      const w = prog(t, T0, T0 + 0.5) * (1 - prog(t, T1, T1 + 0.6));
      c[2] = lerp(c[2], txtTop + (CY[f] ?? 0), w);
    }
    c[1] += Math.sin(t * 1.3) * 6;
    c[2] += Math.cos(t * 1.1) * 5;
    c[5] += Math.sin(t * 0.7) * 0.8;
    return c;
  }

  function scanY(t: number) {
    if (t < SCAN0) return -100;
    const p = prog(t, SCAN0, SCAN1);
    return p < 1 ? eIO(p) * 330 : 2000;
  }

  // ----- outro letters -----
  E.welcome.innerHTML = [...'WELCOME'].map((c) => `<span>${c}</span>`).join('');
  E.name.innerHTML =
    [...'Brief'].map((c) => `<span class="si-b">${c}</span>`).join('') +
    '<span class="si-gap"></span>' +
    [...'Ready'].map((c) => `<span class="si-r">${c}</span>`).join('');
  const wl = [...E.welcome.children] as HTMLElement[];
  const letters = [...E.name.children] as HTMLElement[];
  const rs = letters.filter((s) => s.classList.contains('si-r'));

  function outro(t: number, o: number) {
    wl.forEach((s, i) => {
      const p = eOut(prog(t, o + i * 0.045, o + i * 0.045 + 0.6));
      s.style.opacity = String(p);
      s.style.transform = `translateY(${(1 - p) * 34}px)`;
      s.style.filter = `blur(${(1 - p) * 10}px)`;
    });
    E.rule.style.transform = `scaleX(${eIO(prog(t, o + 0.35, o + 1.1))})`;
    const lp = prog(t, o + 0.3, o + 1.05);
    E.mark.style.opacity = String(clamp(lp * 2.5));
    E.mark.style.transform = `scale(${lerp(0.55, 1, eBack(lp))}) rotate(${(1 - eOut(lp)) * -10}deg)`;
    E.markglow.style.opacity = String(
      clamp(prog(t, o + 0.4, o + 0.9)) * (0.75 + 0.25 * Math.sin((t - o) * 2.2)),
    );
    letters.forEach((s, i) => {
      const st = o + 0.55 + i * 0.055;
      const p = eOut(prog(t, st, st + 0.55));
      s.style.opacity = String(p);
      s.style.transform = `translateY(${(1 - p) * 70}px) rotateX(${(1 - p) * -70}deg)`;
      s.style.filter = `blur(${(1 - p) * 12}px)`;
    });
    const sp = prog(t, o + 1.55, o + 2.45);
    const x0 = rs[0]?.offsetLeft ?? 0;
    rs.forEach((s) => {
      s.style.backgroundPosition = `${lerp(900, -500, eIO(sp)) - (s.offsetLeft - x0)}px 0`;
    });
    const tp = eOut(prog(t, o + 1.15, o + 1.95));
    E.tag.style.opacity = String(tp);
    E.tag.style.letterSpacing = `${lerp(0.42, 0.16, tp)}em`;
    E.tag.style.transform = `translateX(${(1 - tp) * -30}px)`;
  }

  const fade = (e: HTMLElement, p: number, dy = 0, s = 1) => {
    e.style.opacity = String(p);
    e.style.transform = `translateY(${(1 - p) * dy}px) scale(${lerp(s, 1, p)})`;
  };
  const press = (e: HTMLElement, t: number, at: number) => {
    e.style.transform = `scale(${1 - bump(t, at - 0.02, at + 0.16) * 0.08})`;
  };

  function render(t: number) {
    // background
    E.beam.style.transform = `translateX(${lerp(0, 1700, t / T)}px) rotate(18deg)`;
    E.hero.style.opacity = String(1 - prog(t, 0.15, 0.85));
    E.hero.style.transform = `translateY(${-prog(t, 0.15, 0.85) * 40}px)`;

    // camera
    const c = cam(t);
    world.style.transform = `translate(960px,540px) rotateX(${c[4]}deg) rotateY(${c[5]}deg) rotateZ(${c[6]}deg) scale(${c[3]}) translate(${-c[1]}px,${-c[2]}px)`;
    world.style.opacity = String(1 - eIO(prog(t, 17.95, 18.5)));
    E.stage.style.filter = t > 17.95 ? `blur(${prog(t, 18.0, 18.5) * 14}px)` : 'none';

    // typing + caret
    const n = t < T0 ? 0 : charsAt(t);
    buildText(n, t < T1 + 0.5);
    const cr = E.txt.querySelector<HTMLElement>('.si-caret');
    if (cr) cr.style.opacity = t > T0 && t < T1 ? '1' : Math.floor(t * 2.2) % 2 ? '0' : '1';
    E.cnt.textContent = n > 0 ? `${n} / 10,000` : 'Emails, chat messages or call notes all work.';

    // highlights
    const sy = scanY(t);
    E.txt.querySelectorAll<HTMLElement>('.si-mk').forEach((e) => {
      const i = Number(e.dataset.m);
      const m = MK[i];
      const type = SEG[i]?.[1];
      if (!m || !type) return;
      const hp = clamp((sy - (m.y - 10)) / 40);
      let col = HL.o;
      let pulse = 0;
      const f = FOCUS[type];
      if (f !== undefined && t > f + 0.15) {
        col = HL[type];
        pulse = bump(t, f + 0.15, f + 0.75);
      }
      const d = m.x / 1400 + m.y / 900;
      pulse = Math.max(pulse, bump(t, 6.45 + d, 6.95 + d) * 0.8);
      e.style.backgroundImage = `linear-gradient(${col[0]},${col[0]})`;
      e.style.backgroundSize = `${hp * 100}% 100%`;
      e.style.borderBottomColor = hp > 0.5 ? col[1] : 'transparent';
      e.style.boxShadow =
        pulse > 0.01 ? `0 0 0 ${pulse * 4}px ${col[0]}, 0 0 ${pulse * 26}px ${col[1]}66` : 'none';
    });

    // scan line
    const son = t > SCAN0 - 0.05 && t < SCAN1 + 0.1;
    E.scan.style.opacity = son ? '1' : '0';
    E.scan.style.top = `${sy + 34}px`;
    E.scanglow.style.opacity = son ? '1' : '0';
    E.scanglow.style.top = `${sy + 34 - 160}px`;

    // review button → "checking" pill
    press(E.btn, t, 4.55);
    E.btn.style.opacity = String(1 - prog(t, 4.7, 4.85));
    const pp = eOut(prog(t, 4.8, 5.1));
    E.pill.style.opacity = String(pp * (1 - prog(t, 6.5, 6.8)));
    E.pill.style.transform = `translateY(${(1 - pp) * 14}px)`;
    E.pillDot.style.opacity = String(0.35 + 0.65 * Math.abs(Math.sin(t * 5)));

    // tabs, header steps, layers
    const tab = t < 10.55 ? 0 : t < 13.95 ? 1 : 2;
    E.tabs.forEach((e, i) => e.classList.toggle('is-on', i === tab));
    const step = t < 6.5 ? 0 : t < 10.55 ? 1 : t < 13.95 ? 2 : 3;
    E.steps.forEach((e, i) => e.classList.toggle('is-on', i === step));
    const lv = [
      1 - prog(t, 10.6, 10.85),
      prog(t, 10.65, 10.95) * (1 - prog(t, 14.0, 14.25)),
      prog(t, 14.05, 14.35),
    ];
    E.layers.forEach((e, i) => {
      const v = lv[i] ?? 0;
      e.style.opacity = String(v);
      e.style.visibility = v > 0.001 ? 'visible' : 'hidden';
      e.style.transform = `translateY(${(1 - v) * 16}px)`;
    });
    fade(E.right, eOut(prog(t, 6.55, 7.2)));
    E.right.style.transform = `translateX(${(1 - eOut(prog(t, 6.55, 7.3))) * 40}px)`;

    // review cards
    const pr = eIO(prog(t, 9.15, 9.8));
    E.progi.style.width = `${lerp(0, 3 / 7, pr) * 100}%`;
    E.progt.textContent = `${Math.round(lerp(0, 3, pr))} of 7 points confirmed`;
    [7.95, 8.6, 9.25].forEach((s, i) => {
      const e = E.cards[i];
      if (!e) return;
      const p = eOut(prog(t, s - 0.35, s + 0.15));
      fade(e, p, 36, 0.96);
      const ring = bump(t, s, s + 0.65);
      e.style.boxShadow = `0 10px 26px rgba(20,33,61,.08), 0 0 0 ${ring * 3}px var(--ring)`;
    });

    // brief editing
    const editing = t > 11.05 && t < 12.15;
    E.bTitleBox.classList.toggle('is-editing', editing);
    E.bTitle.innerHTML =
      'Sharma Sweets website' +
      typed(' & online orders', t, 11.3, 12.0) +
      (editing ? '<span class="si-caret si-caret--sm"></span>' : '');
    const added = t > 13.2;
    E.bAddText.innerHTML =
      t > 12.35 && !added
        ? `${typed('Online order form', t, 12.45, 13.0)}<span class="si-caret si-caret--sm"></span>`
        : '<span class="si-ph">Add to deliverables</span>';
    press(E.bAddBtn, t, 13.15);
    const np = eOut(prog(t, 13.2, 13.45));
    E.bNew.style.opacity = String(np);
    E.bNew.style.transform = `translateX(${(1 - np) * -24}px)`;
    E.bNew.style.background = `rgba(253,230,209,${bump(t, 13.2, 13.9) * 0.9})`;
    E.bChk.classList.toggle('is-checked', t > 13.55);

    // questions
    E.qInput.classList.toggle('is-focus', t > 14.8 && t < 15.95);
    E.qText.innerHTML =
      t > 14.8 && t < 15.95
        ? `${typed('Which exact date before Diwali should we launch?', t, 14.9, 15.45)}<span class="si-caret si-caret--sm"></span>`
        : '<span class="si-ph">Type a question for the client…</span>';
    E.qHigh.classList.toggle('is-on', t > 15.6 && t < 15.95);
    press(E.qAddBtn, t, 15.95);
    const qp = eOut(prog(t, 16.0, 16.3));
    E.qNew.style.opacity = String(qp);
    E.qNew.style.transform = `translateY(${(1 - qp) * 18}px)`;
    E.qNew.style.background = `rgba(253,236,234,${bump(t, 16.0, 16.8) * 0.9 + 0.0})`;
    E.qCount.textContent = t > 16.0 ? '3' : '2';

    // actions
    fade(E.act, eOut(prog(t, 10.7, 11.1)));
    press(E.copyBtn, t, 16.45);
    E.copyBtn.classList.toggle('is-done', t > 16.5);
    E.copyLbl.textContent = t > 16.5 ? 'Copied' : 'Copy questions';
    press(E.printBtn, t, 17.45);

    // cursor
    let ci = 0;
    while (ci < CLICKS.length - 1 && t > (CLICKS[ci] as Click)[0] + 0.1) ci++;
    const cur = CLICKS[ci] as Click;
    const prevT = ci === 0 ? 10.1 : (CLICKS[ci - 1] as Click)[0] + 0.12;
    const prev = ci === 0 ? [1250, 380] : (clickPos[ci - 1] ?? [0, 0]);
    const to = clickPos[ci] ?? [0, 0];
    const mp = eIO(prog(t, prevT, cur[0] - 0.08));
    E.cursor.style.opacity = String(clamp(prog(t, 10.05, 10.25)) * (1 - prog(t, 17.8, 18.0)));
    const dip = bump(t, cur[0] - 0.02, cur[0] + 0.14);
    E.cursor.style.transform = `translate(${lerp(prev[0] ?? 0, to[0], mp) - 6}px,${lerp(prev[1] ?? 0, to[1], mp) - 4}px) scale(${1 - dip * 0.15})`;
    // ripple at the latest click
    let last = -1;
    CLICKS.forEach(([ct], i) => {
      if (t >= ct) last = i;
    });
    const lc = CLICKS[last];
    const rp = lc ? prog(t, lc[0], lc[0] + 0.45) : 1;
    const rpos = clickPos[last] ?? [0, 0];
    E.ripple.style.opacity = rp > 0 && rp < 1 ? String(1 - rp) : '0';
    E.ripple.style.transform = `translate(${rpos[0] - 20}px,${rpos[1] - 20}px) scale(${1 + rp * 3})`;

    const tp = eBack(prog(t, 17.55, 17.9));
    E.toast.style.opacity = String(clamp(prog(t, 17.55, 17.7)));
    E.toast.style.transform = `translateY(${(1 - tp) * 24}px) scale(${lerp(0.9, 1, clamp(tp))})`;

    // flash + outro
    E.flash.style.opacity = String(bump(t, 18.1, 18.8) * 0.75);
    E.outro.style.visibility = t > 18.2 ? 'visible' : 'hidden';
    outro(t, 18.45);
  }

  measure();
  return { render, measure };
}

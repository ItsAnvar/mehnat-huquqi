// Subject-agnostic learning statistics & forward-only history engine.
// Designed for Telegram Mini App + Cloudflare D1 (safeSnapshot-compliant:
// alphanumeric keys only, max depth <= 4, non-negative safe integers only).

const TZ = 'Asia/Tashkent';
const DEFAULT_MAX_DAYS = 120;
const DEFAULT_MIN_SAMPLE = 3;

const nat = v => Number.isSafeInteger(v) && v >= 0;
const pct = (num, den) => (den > 0 ? Math.round((num * 100) / den) : 0);

export function toTashkentDay(input = Date.now()) {
  const date = input instanceof Date ? input : new Date(input);
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit'
  }).formatToParts(date);
  const get = t => parts.find(p => p.type === t)?.value || '00';
  return Number(get('year') + get('month') + get('day'));
}

export function isValidDay(day) {
  if (!nat(day) || day < 20000101 || day > 21991231) return false;
  const y = Math.floor(day / 10000);
  const m = Math.floor((day % 10000) / 100);
  const d = day % 100;
  if (m < 1 || m > 12 || d < 1 || d > 31) return false;
  const dt = new Date(Date.UTC(y, m - 1, d));
  return dt.getUTCFullYear() === y && dt.getUTCMonth() === m - 1 && dt.getUTCDate() === d;
}

export function shiftDay(day, delta) {
  const y = Math.floor(day / 10000);
  const m = Math.floor((day % 10000) / 100);
  const d = day % 100;
  const dt = new Date(Date.UTC(y, m - 1, d + delta));
  return dt.getUTCFullYear() * 10000 + (dt.getUTCMonth() + 1) * 100 + dt.getUTCDate();
}

export function formatDay(day) {
  if (!isValidDay(day)) return '—';
  const y = Math.floor(day / 10000);
  const m = String(Math.floor((day % 10000) / 100)).padStart(2, '0');
  const d = String(day % 100).padStart(2, '0');
  return `${d}.${m}.${y}`;
}

export function formatDayShort(day) {
  if (!isValidDay(day)) return '—';
  const m = String(Math.floor((day % 10000) / 100)).padStart(2, '0');
  const d = String(day % 100).padStart(2, '0');
  return `${d}.${m}`;
}

export function formatDuration(seconds) {
  const s = Math.max(0, Math.floor(Number(seconds) || 0));
  if (s === 0) return '0 son';
  if (s < 60) return `${s} son`;
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  const rem = s % 60;
  if (h > 0) return m > 0 ? `${h} soat ${m} daq` : `${h} soat`;
  return rem > 0 && m < 10 ? `${m} daq ${rem} son` : `${m} daq`;
}

export function gradeFor(accuracy, answered, minSample = DEFAULT_MIN_SAMPLE) {
  if (!answered || answered <= 0) {
    return { code: 'none', label: 'Hali ishlanmagan', tone: 'muted' };
  }
  if (answered < minSample) {
    return { code: 'insufficient', label: 'Baholash uchun ma’lumot yetarli emas', tone: 'muted' };
  }
  if (accuracy >= 90) return { code: 'excellent', label: 'A’lo', tone: 'excellent' };
  if (accuracy >= 75) return { code: 'good', label: 'Yaxshi', tone: 'good' };
  if (accuracy >= 60) return { code: 'fair', label: 'Qoniqarli', tone: 'fair' };
  return { code: 'repeat', label: 'Takrorlash zarur', tone: 'weak' };
}

export const COMPETENCIES = [
  { key: 'apply', phase: 1, title: 'Normani qo‘llash', desc: 'Huquqiy qoidani vaziyatga tatbiq qilish' },
  { key: 'analysis', phase: 2, title: 'Huquqiy tahlil', desc: 'Fakt o‘zgarganda huquqiy oqibatni aniqlash' },
  { key: 'reasoning', phase: 3, title: 'Huquqiy asoslash', desc: 'Xulosani tegishli norma bilan asoslash' }
];

function freshStat(today) {
  return {
    v: 1,
    start: today,
    lastDay: 0,
    q: {},
    c: {},
    g: { rounds: 0, practiceRounds: 0, totalPoints: 0, totalCards: 0, defHit: 0, defTotal: 0, sitHit: 0, sitTotal: 0, best: 0 },
    d: {},
    m: { sec: 0, testSec: 0, caseSec: 0, gameSec: 0, retries: 0, testRetries: 0, caseRetries: 0, xatolarFixed: 0, xatolarAttempts: 0 }
  };
}

function cleanIntObj(src, keys) {
  const out = {};
  const obj = src && typeof src === 'object' && !Array.isArray(src) ? src : {};
  for (const k of keys) out[k] = nat(obj[k]) ? obj[k] : 0;
  return out;
}

function cleanArray(src, len) {
  const out = new Array(len).fill(0);
  if (!Array.isArray(src)) return out;
  for (let i = 0; i < len; i++) out[i] = nat(src[i]) ? src[i] : 0;
  return out;
}

export function normalizeStat(raw, today = toTashkentDay()) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return freshStat(today);
  const st = {
    v: 1,
    start: isValidDay(raw.start) ? raw.start : today,
    lastDay: isValidDay(raw.lastDay) ? raw.lastDay : 0,
    q: {},
    c: {},
    g: cleanIntObj(raw.g, ['rounds', 'practiceRounds', 'totalPoints', 'totalCards', 'defHit', 'defTotal', 'sitHit', 'sitTotal', 'best']),
    d: {},
    m: cleanIntObj(raw.m, ['sec', 'testSec', 'caseSec', 'gameSec', 'retries', 'testRetries', 'caseRetries', 'xatolarFixed', 'xatolarAttempts'])
  };
  if (raw.q && typeof raw.q === 'object' && !Array.isArray(raw.q)) {
    for (const [k, v] of Object.entries(raw.q)) {
      if (/^\d{1,5}$/.test(k) && Array.isArray(v)) st.q[k] = cleanArray(v, 8);
    }
  }
  if (raw.c && typeof raw.c === 'object' && !Array.isArray(raw.c)) {
    for (const [k, v] of Object.entries(raw.c)) {
      if (/^\d{1,5}$/.test(k) && v && typeof v === 'object' && !Array.isArray(v)) {
        st.c[k] = cleanIntObj(v, ['r', 'b', 'p', 'l', 'd', 'f', 'h', 'w', 'ld', 's']);
      }
    }
  }
  if (raw.d && typeof raw.d === 'object' && !Array.isArray(raw.d)) {
    for (const [k, v] of Object.entries(raw.d)) {
      if (/^\d{8}$/.test(k) && isValidDay(Number(k)) && Array.isArray(v)) st.d[k] = cleanArray(v, 8);
    }
  }
  return st;
}

export function createStatsEngine(config) {
  const {
    subject = 'mehnat',
    topics = [],
    questions = [],
    caseBank = [],
    terms = [],
    now = () => Date.now(),
    minTopicSample = DEFAULT_MIN_SAMPLE,
    maxDays = DEFAULT_MAX_DAYS
  } = config || {};

  const todayInt = () => toTashkentDay(now());

  function ensure(state) {
    if (!state.statV1 || typeof state.statV1 !== 'object' || state.statV1.v !== 1) {
      state.statV1 = normalizeStat(state.statV1, todayInt());
    } else {
      state.statV1.q ||= {};
      state.statV1.c ||= {};
      state.statV1.g ||= cleanIntObj(null, ['rounds', 'practiceRounds', 'totalPoints', 'totalCards', 'defHit', 'defTotal', 'sitHit', 'sitTotal', 'best']);
      state.statV1.d ||= {};
      state.statV1.m ||= cleanIntObj(null, ['sec', 'testSec', 'caseSec', 'gameSec', 'retries', 'testRetries', 'caseRetries', 'xatolarFixed', 'xatolarAttempts']);
      if (!isValidDay(state.statV1.start)) state.statV1.start = todayInt();
      if (!nat(state.statV1.lastDay)) state.statV1.lastDay = 0;
    }
    return state.statV1;
  }

  function touchDay(st, day = todayInt()) {
    const key = String(day);
    if (!Array.isArray(st.d[key])) st.d[key] = [0, 0, 0, 0, 0, 0, 0, 0];
    while (st.d[key].length < 8) st.d[key].push(0);
    if (day > st.lastDay) st.lastDay = day;
    const keys = Object.keys(st.d);
    if (keys.length > maxDays) {
      keys.sort();
      const drop = keys.length - maxDays;
      for (let i = 0; i < drop; i++) delete st.d[keys[i]];
    }
    return st.d[key];
  }

  function recordAnswer(state, { id, correct, source = 0 }) {
    if (!nat(id) || id >= questions.length) return;
    const st = ensure(state);
    const day = todayInt();
    const row = touchDay(st, day);
    const key = String(id);
    const prev = Array.isArray(st.q[key]) && st.q[key].length >= 8 ? st.q[key] : [0, 0, 0, 0, 0, 0, 0, 0];
    const ok = !!correct;
    const res = ok ? 2 : 1;
    if (prev[0] === 0) prev[0] = res; // first tracked answer
    prev[1] = res; // latest real answer
    prev[2] += 1; // attempts
    if (ok) prev[4] += 1;
    else {
      prev[3] += 1; // wrongCount
      prev[5] = 1; // everWrong
    }
    prev[6] = day;
    prev[7] = nat(source) && source <= 2 ? source : 0;
    st.q[key] = prev;

    row[0] += 1; // testAnswers
    if (ok) row[1] += 1;
    else row[2] += 1;
    if (source === 2) {
      row[3] += 1; // testRetries / Xatolarim
      st.m.xatolarAttempts += 1;
      if (ok) st.m.xatolarFixed += 1;
    }
  }

  function recordTestRetry(state) {
    const st = ensure(state);
    const row = touchDay(st);
    st.m.retries += 1;
    st.m.testRetries += 1;
    row[3] += 1;
  }

  function recordTestFinish(state) {
    const st = ensure(state);
    const row = touchDay(st);
    row[4] += 1;
  }

  function recordCaseAction(state) {
    const st = ensure(state);
    const row = touchDay(st);
    row[5] += 1;
  }

  function scoreCaseWork(caseDef, w) {
    if (!caseDef || !w) return { right: 0, total: 0, defsFirst: 0, help: 0, wrong: 0, hasWork: false };
    const n = caseDef.links.length;
    const total = n * 3;
    const answers = Array.isArray(w.answers) ? w.answers : [];
    let right = 0, defsFirst = 0, answeredAny = false;
    for (let j = 0; j < n; j++) {
      const defAns = answers[j * 4];
      if (Array.isArray(defAns) && defAns.length > 0) {
        answeredAny = true;
        if (defAns[0] === 0) defsFirst += 1;
      }
      for (let p = 1; p <= 3; p++) {
        const a = answers[j * 4 + p];
        if (Array.isArray(a) && a.length > 0) {
          answeredAny = true;
          if (a[0] === 0) right += 1;
        }
      }
    }
    const help = Array.isArray(w.help) ? w.help.length : 0;
    const wrong = Array.isArray(w.wrong) ? w.wrong.length : 0;
    const found = Array.isArray(w.found) ? w.found.length : 0;
    return {
      right,
      total,
      defsFirst,
      help,
      wrong,
      hasWork: !!(found || wrong || help || answeredAny || w.done)
    };
  }

  function ensureCaseMeta(st, caseId) {
    const key = String(caseId);
    if (!st.c[key] || typeof st.c[key] !== 'object') {
      st.c[key] = { r: 0, b: 0, p: 0, l: 0, d: 0, f: 0, h: 0, w: 0, ld: 0, s: 0 };
    }
    return st.c[key];
  }

  function recordCaseSnapshotBeforeRestart(state, caseId) {
    const caseDef = caseBank.find(x => x.id === Number(caseId));
    const work = state.kazuslarV2?.work?.[caseId];
    if (!caseDef || !work) return false;
    const snap = scoreCaseWork(caseDef, work);
    if (!snap.hasWork) return false;
    const st = ensure(state);
    const day = todayInt();
    touchDay(st, day);
    const meta = ensureCaseMeta(st, caseDef.id);
    meta.r += 1;
    meta.p = snap.right;
    meta.l = snap.total;
    meta.f = snap.defsFirst;
    meta.h = snap.help;
    meta.w = snap.wrong;
    if (snap.right > meta.b) meta.b = snap.right;
    if (snap.defsFirst > meta.d) meta.d = snap.defsFirst;
    meta.ld = day;
    st.m.retries += 1;
    st.m.caseRetries += 1;
    return true;
  }

  function recordCaseComplete(state, caseId) {
    const caseDef = caseBank.find(x => x.id === Number(caseId));
    const work = state.kazuslarV2?.work?.[caseId];
    if (!caseDef || !work) return;
    const st = ensure(state);
    const day = todayInt();
    const row = touchDay(st, day);
    const snap = scoreCaseWork(caseDef, work);
    const meta = ensureCaseMeta(st, caseDef.id);
    meta.s += 1;
    meta.l = snap.total;
    if (snap.right > meta.b) meta.b = snap.right;
    if (snap.defsFirst > meta.d) meta.d = snap.defsFirst;
    meta.ld = day;
    row[5] += 1;
  }

  function recordGameRound(state, { points = 0, cards = 0, defHit = 0, defTotal = 0, sitHit = 0, sitTotal = 0, practiceOnly = false }) {
    const st = ensure(state);
    const day = todayInt();
    const row = touchDay(st, day);
    st.g.rounds += 1;
    if (practiceOnly) st.g.practiceRounds += 1;
    st.g.totalPoints += nat(points) ? points : 0;
    st.g.totalCards += nat(cards) ? cards : 0;
    st.g.defHit += nat(defHit) ? defHit : 0;
    st.g.defTotal += nat(defTotal) ? defTotal : 0;
    st.g.sitHit += nat(sitHit) ? sitHit : 0;
    st.g.sitTotal += nat(sitTotal) ? sitTotal : 0;
    if (!practiceOnly && nat(points) && points > st.g.best) st.g.best = points;
    row[6] += 1;
  }

  function recordActiveSecond(state, kind = 'test', sec = 1) {
    const add = nat(sec) ? sec : 0;
    if (!add) return;
    const st = ensure(state);
    const row = touchDay(st);
    st.m.sec += add;
    if (kind === 'case') st.m.caseSec += add;
    else if (kind === 'game') st.m.gameSec += add;
    else st.m.testSec += add;
    row[7] += add;
  }

  function computeStreaks(dayMap, today) {
    const activeDays = Object.keys(dayMap)
      .filter(k => /^\d{8}$/.test(k) && isValidDay(Number(k)) && dayMap[k].some(x => x > 0))
      .map(Number)
      .sort((a, b) => a - b);
    if (!activeDays.length) {
      return { activeDaysCount: 0, currentStreak: 0, longestStreak: 0, activeSet: new Set() };
    }
    const activeSet = new Set(activeDays);
    let longest = 1, run = 1;
    for (let i = 1; i < activeDays.length; i++) {
      if (shiftDay(activeDays[i - 1], 1) === activeDays[i]) run += 1;
      else run = 1;
      if (run > longest) longest = run;
    }
    let current = 0;
    let cursor = activeSet.has(today) ? today : activeSet.has(shiftDay(today, -1)) ? shiftDay(today, -1) : 0;
    while (cursor && activeSet.has(cursor)) {
      current += 1;
      cursor = shiftDay(cursor, -1);
    }
    return { activeDaysCount: activeDays.length, currentStreak: current, longestStreak: longest, activeSet };
  }

  function compute(state) {
    const rawStat = state?.statV1;
    const hasStat = !!(rawStat && typeof rawStat === 'object' && rawStat.v === 1);
    const st = normalizeStat(rawStat, todayInt());
    const today = todayInt();
    const sessions = state?.sessions && typeof state.sessions === 'object' ? state.sessions : {};
    const missedSet = new Set((Array.isArray(state?.missed) ? state.missed : []).filter(id => nat(id) && id < questions.length));

    // 1. Aggregate picks across all saved sessions without double-counting.
    const sessMap = new Map();
    for (const sVal of Object.values(sessions)) {
      if (!sVal || !Array.isArray(sVal.ids) || !sVal.picks || typeof sVal.picks !== 'object') continue;
      for (const [posKey, pick] of Object.entries(sVal.picks)) {
        const id = sVal.ids[Number(posKey)];
        if (!nat(id) || id >= questions.length || pick === undefined) continue;
        let entry = sessMap.get(id);
        if (!entry) {
          entry = { hasCorrect: false, hasWrong: false, count: 0 };
          sessMap.set(id, entry);
        }
        entry.count += 1;
        if (pick === 0) entry.hasCorrect = true;
        else entry.hasWrong = true;
      }
    }

    // 2. Reconcile per unique question ID.
    const totalQ = questions.filter(q=>q&&!q.hidden).length;
    const topicBuckets = topics.slice(1).map((t, idx) => ({
      id: idx + 1,
      name: t[0],
      icon: t[1] || 'book',
      total: 0,
      scenarioTotal: 0,
      scenarioAnswered: 0,
      answered: 0,
      correct: 0,
      wrong: 0,
      ambiguous: 0,
      legacyFixed: 0,
      fixedByRetry: 0,
      firstCorrect: 0,
      firstTotal: 0,
      unmastered: 0
    }));

    let answered = 0, correct = 0, wrong = 0, ambiguous = 0, legacyFixed = 0;
    let firstCorrect = 0, firstTotal = 0, fixedByRetry = 0;
    let scenarioTotal = 0, scenarioAnswered = 0;
    const unmasteredIds = new Set(missedSet);
    const missedCandidates = [];

    for (let id = 0; id < questions.length; id++) {
      const qDef = questions[id];
      if(!qDef||qDef.hidden)continue;
      const bucket = topicBuckets[qDef.topic - 1];
      if (bucket) {
        bucket.total += 1;
        if (qDef.scenario) bucket.scenarioTotal += 1;
      }
      if (qDef.scenario) scenarioTotal += 1;

      const tr = st.q[String(id)];
      const hasTracked = !!(tr && tr[2] > 0 && tr[1] > 0);
      const sess = sessMap.get(id);
      const inMissed = missedSet.has(id);

      let status = 'unseen';
      let everWrong = false;
      let attempts = 0;
      let wrongCount = 0;

      if (hasTracked) {
        status = tr[1] === 2 ? 'correct' : 'wrong';
        everWrong = tr[5] === 1 || !!sess?.hasWrong || inMissed;
        attempts = tr[2];
        wrongCount = tr[3];
        if (tr[0] > 0) {
          firstTotal += 1;
          if (tr[0] === 2) firstCorrect += 1;
          if (bucket) {
            bucket.firstTotal += 1;
            if (tr[0] === 2) bucket.firstCorrect += 1;
          }
        }
        if (status === 'wrong') unmasteredIds.add(id);
        else if (!inMissed) unmasteredIds.delete(id);
      } else if (sess || inMissed) {
        if (inMissed) {
          status = 'wrong';
          everWrong = true;
          wrongCount = 1;
        } else if (sess.hasCorrect && sess.hasWrong) {
          // Pre-update conflict with unknown chronological order: never guess.
          status = 'ambiguous';
          everWrong = true;
          wrongCount = 1;
        } else if (sess.hasCorrect) {
          status = 'correct';
        } else if (sess.hasWrong) {
          // Wrong in saved session, no longer in missed -> fixed pre-update in Xatolarim.
          status = 'legacyFixed';
          everWrong = true;
          wrongCount = 1;
        }
      }

      if (status !== 'unseen') {
        answered += 1;
        if (qDef.scenario) scenarioAnswered += 1;
        if (bucket) {
          bucket.answered += 1;
          if (qDef.scenario) bucket.scenarioAnswered += 1;
        }
        if (status === 'correct') {
          correct += 1;
          if (bucket) bucket.correct += 1;
          if (everWrong) {
            fixedByRetry += 1;
            if (bucket) bucket.fixedByRetry += 1;
          }
        } else if (status === 'wrong') {
          wrong += 1;
          if (bucket) bucket.wrong += 1;
        } else if (status === 'ambiguous') {
          ambiguous += 1;
          if (bucket) bucket.ambiguous += 1;
        } else if (status === 'legacyFixed') {
          legacyFixed += 1;
          if (bucket) bucket.legacyFixed += 1;
        }
      }

      if (unmasteredIds.has(id) && bucket) bucket.unmastered += 1;

      if (wrongCount > 0 || inMissed) {
        missedCandidates.push({
          id,
          topic: qDef.topic,
          topicName: bucket?.name || '',
          q: qDef.q,
          scenario: !!qDef.scenario,
          wrongCount,
          attempts,
          unresolved: unmasteredIds.has(id)
        });
      }
    }

    const reliableTotal = correct + wrong;
    const currentAccuracy = pct(correct, reliableTotal);
    const firstAttemptAccuracy = pct(firstCorrect, firstTotal);
    const coveragePct = pct(answered, totalQ);

    const topicStats = topicBuckets.map(b => {
      const tReliable = b.correct + b.wrong;
      const tAcc = pct(b.correct, tReliable);
      const tCov = pct(b.answered, b.total);
      const tFirstAcc = pct(b.firstCorrect, b.firstTotal);
      return {
        ...b,
        reliableTotal: tReliable,
        coveragePct: tCov,
        accuracyPct: tAcc,
        firstAccuracyPct: tFirstAcc,
        grade: gradeFor(tAcc, tReliable, minTopicSample)
      };
    });

    // 3. Cases (ALL cases, including in-progress!).
    const workMap = state?.kazuslarV2?.work && typeof state.kazuslarV2.work === 'object' ? state.kazuslarV2.work : {};
    let doneCases = 0, inProgressCases = 0, notStartedCases = 0, revisedCases = 0;
    let totalRoots = 0, foundRoots = 0, independentRoots = 0, helpRoots = 0, wrongClicks = 0;
    let totalDefs = 0, answeredDefs = 0, firstAttemptDefs = 0, defAttemptsTotal = 0;
    let totalCaseTests = 0, answeredCaseTests = 0, correctCaseTests = 0, wrongCaseTests = 0;
    let totalCaseRetries = 0, priorScoresCount = 0;

    const compBuckets = COMPETENCIES.map(c => ({
      ...c,
      total: 0,
      answered: 0,
      correct: 0,
      wrong: 0
    }));
    const hardCases = [];

    for (const cDef of caseBank) {
      const w = workMap[cDef.id];
      const meta = st.c[String(cDef.id)];
      const n = cDef.links.length;
      totalRoots += n;
      totalDefs += n;
      totalCaseTests += n * 3;
      for (const cb of compBuckets) cb.total += n;

      if (meta?.r) totalCaseRetries += meta.r;
      if (meta && meta.l > 0 && meta.r > 0) priorScoresCount += 1;

      const answers = Array.isArray(w?.answers) ? w.answers : [];
      const foundArr = Array.isArray(w?.found) ? w.found : [];
      const helpArr = Array.isArray(w?.help) ? w.help : [];
      const wrongArr = Array.isArray(w?.wrong) ? w.wrong : [];
      const anyAns = answers.some(a => Array.isArray(a) && a.length > 0);
      const started = !!(w && (foundArr.length || helpArr.length || wrongArr.length || anyAns || w.done || w.revised));

      if (!started) {
        notStartedCases += 1;
        if (meta?.r > 0) {
          hardCases.push({
            id: cDef.id,
            title: cDef.title,
            status: 'restarted',
            wrongTests: Math.max(0, (meta.l || 0) - (meta.p || 0)),
            helpRoots: meta.h || 0,
            wrongClicks: meta.w || 0,
            defRetries: 0,
            retries: meta.r,
            priorScore: meta.l ? { right: meta.p, total: meta.l } : null,
            difficulty: (meta.l - meta.p) * 3 + (meta.h || 0) * 2 + (meta.w || 0) + meta.r * 2
          });
        }
        continue;
      }

      if (w.done) doneCases += 1;
      else inProgressCases += 1;
      if (w.revised) revisedCases += 1;

      const helpSet = new Set(helpArr);
      const cFound = foundArr.length;
      const cHelp = foundArr.filter(i => helpSet.has(i)).length || helpArr.length;
      const cIndep = Math.max(0, cFound - cHelp);
      const cWrongClicks = wrongArr.length;

      foundRoots += Math.min(cFound, n);
      helpRoots += Math.min(cHelp, n);
      independentRoots += Math.min(cIndep, n);
      wrongClicks += cWrongClicks;

      let cWrongTests = 0, cDefRetries = 0;
      for (let j = 0; j < n; j++) {
        const defAns = answers[j * 4];
        if (Array.isArray(defAns) && defAns.length > 0) {
          answeredDefs += 1;
          defAttemptsTotal += defAns.length;
          if (defAns[0] === 0) firstAttemptDefs += 1;
          else cDefRetries += Math.max(0, defAns.length - 1);
        }
        for (let p = 1; p <= 3; p++) {
          const a = answers[j * 4 + p];
          const cb = compBuckets[p - 1];
          if (Array.isArray(a) && a.length > 0) {
            answeredCaseTests += 1;
            cb.answered += 1;
            if (a[0] === 0) {
              correctCaseTests += 1;
              cb.correct += 1;
            } else {
              wrongCaseTests += 1;
              cWrongTests += 1;
              cb.wrong += 1;
            }
          }
        }
      }

      const difficulty = cWrongTests * 3 + cDefRetries * 2 + cHelp * 2 + cWrongClicks + (meta?.r || 0) * 2;
      if (difficulty > 0) {
        hardCases.push({
          id: cDef.id,
          title: cDef.title,
          status: w.done ? 'done' : 'inProgress',
          wrongTests: cWrongTests,
          helpRoots: cHelp,
          wrongClicks: cWrongClicks,
          defRetries: cDefRetries,
          retries: meta?.r || 0,
          priorScore: meta?.l > 0 ? { right: meta.p, total: meta.l } : null,
          difficulty
        });
      }
    }

    const competencies = compBuckets.map(c => {
      const acc = pct(c.correct, c.answered);
      return {
        ...c,
        coveragePct: pct(c.answered, c.total),
        accuracyPct: acc,
        grade: gradeFor(acc, c.answered, minTopicSample)
      };
    });

    const caseStats = {
      totalCases: caseBank.length,
      doneCases,
      inProgressCases,
      notStartedCases,
      revisedCases,
      totalRoots,
      foundRoots,
      independentRoots,
      helpRoots,
      wrongClicks,
      totalDefs,
      answeredDefs,
      firstAttemptDefs,
      firstAttemptDefPct: pct(firstAttemptDefs, answeredDefs),
      avgDefAttempts: answeredDefs > 0 ? Math.round((defAttemptsTotal * 10) / answeredDefs) / 10 : 0,
      totalTests: totalCaseTests,
      answeredTests: answeredCaseTests,
      correctTests: correctCaseTests,
      wrongTests: wrongCaseTests,
      coveragePct: pct(answeredCaseTests, totalCaseTests),
      accuracyPct: pct(correctCaseTests, answeredCaseTests),
      masteryPct: pct(correctCaseTests, totalCaseTests),
      totalCaseRetries,
      priorScoresCount,
      competencies,
      priorHistory: Object.entries(st.c)
        .filter(([, m]) => m.l > 0 && m.r > 0)
        .map(([id, m]) => ({
          id: Number(id),
          title: caseBank.find(c => c.id === Number(id))?.title || `${id}-kazus`,
          retries: m.r,
          prevRight: m.p,
          prevTotal: m.l,
          bestRight: m.b,
          prevDefsFirst: m.f,
          prevHelp: m.h,
          lastDay: m.ld
        }))
        .sort((a, b) => b.lastDay - a.lastDay || b.retries - a.retries)
        .slice(0, 12)
    };

    // 4. Game stats
    const bestGame = Math.max(nat(state?.termBest) ? state.termBest : 0, st.g.best);
    const fullRounds = Math.max(0, st.g.rounds - st.g.practiceRounds);
    const gameStats = {
      totalTerms: terms.length,
      best: bestGame,
      rounds: st.g.rounds,
      fullRounds,
      practiceRounds: st.g.practiceRounds,
      avgPoints: st.g.rounds > 0 ? Math.round(st.g.totalPoints / st.g.rounds) : 0,
      defHit: st.g.defHit,
      defTotal: st.g.defTotal,
      defPct: pct(st.g.defHit, st.g.defTotal),
      sitHit: st.g.sitHit,
      sitTotal: st.g.sitTotal,
      sitPct: pct(st.g.sitHit, st.g.sitTotal)
    };

    // 5. Daily activity & streaks (Asia/Tashkent)
    const { activeDaysCount, currentStreak, longestStreak, activeSet } = computeStreaks(st.d, today);
    const last14 = [];
    for (let i = 13; i >= 0; i--) {
      const day = shiftDay(today, -i);
      const row = st.d[String(day)] || [0, 0, 0, 0, 0, 0, 0, 0];
      const actions = row[0] + row[5] + row[6];
      last14.push({
        day,
        label: formatDayShort(day),
        beforeStart: !hasStat || day < st.start,
        active: activeSet.has(day),
        testAnswers: row[0],
        testCorrect: row[1],
        testWrong: row[2],
        testRetries: row[3],
        testsFinished: row[4],
        caseActions: row[5],
        gameRounds: row[6],
        activeSec: row[7],
        actions
      });
    }

    const dailyRows = Object.entries(st.d)
      .filter(([k, r]) => /^\d{8}$/.test(k) && r.some(x => x > 0))
      .sort((a, b) => Number(b[0]) - Number(a[0]))
      .slice(0, 14)
      .map(([k, row]) => ({
        day: Number(k),
        label: formatDay(Number(k)),
        testAnswers: row[0],
        testCorrect: row[1],
        testWrong: row[2],
        testRetries: row[3],
        testsFinished: row[4],
        caseActions: row[5],
        gameRounds: row[6],
        activeSec: row[7]
      }));

    const activity = {
      timezone: TZ,
      hasTracking: hasStat,
      startDay: st.start,
      startLabel: formatDay(st.start),
      lastDay: st.lastDay,
      lastLabel: st.lastDay ? formatDay(st.lastDay) : 'Hali qayd etilmagan',
      activeDaysCount,
      currentStreak,
      longestStreak,
      totalActiveSec: st.m.sec,
      testSec: st.m.testSec,
      caseSec: st.m.caseSec,
      gameSec: st.m.gameSec,
      totalRetries: st.m.retries,
      testRetries: st.m.testRetries,
      caseRetries: st.m.caseRetries,
      xatolarFixed: st.m.xatolarFixed,
      xatolarAttempts: st.m.xatolarAttempts,
      last14,
      dailyRows
    };

    // 6. Recommendations
    const evaluatedTopics = topicStats.filter(t => t.reliableTotal >= minTopicSample);
    const strongTopics = evaluatedTopics
      .filter(t => t.accuracyPct >= 75)
      .sort((a, b) => b.accuracyPct - a.accuracyPct || b.answered - a.answered)
      .slice(0, 4);
    const weakTopics = evaluatedTopics
      .filter(t => t.accuracyPct < 75)
      .sort((a, b) => a.accuracyPct - b.accuracyPct || b.wrong - a.wrong)
      .slice(0, 4);
    const repeatTopics = topicStats
      .filter(t => t.unmastered > 0 || (t.reliableTotal >= minTopicSample && t.accuracyPct < 60))
      .sort((a, b) => b.unmastered - a.unmastered || a.accuracyPct - b.accuracyPct)
      .slice(0, 5);
    const insufficientTopics = topicStats.filter(t => t.reliableTotal > 0 && t.reliableTotal < minTopicSample);
    const untouchedTopics = topicStats.filter(t => t.answered === 0);

    const mostMissedQuestions = missedCandidates
      .sort((a, b) => Number(b.unresolved) - Number(a.unresolved) || b.wrongCount - a.wrongCount || b.attempts - a.attempts)
      .slice(0, 8);

    hardCases.sort((a, b) => b.difficulty - a.difficulty);
    const topHardCases = hardCases.slice(0, 6);

    const actionQueue = [];
    if (repeatTopics.length) {
      const t = repeatTopics[0];
      actionQueue.push({
        kind: 'topic',
        id: t.id,
        title: t.name,
        reason: t.unmastered > 0 ? `${t.unmastered} ta o‘zlashtirilmagan savol` : `Aniqlik ${t.accuracyPct}% · takrorlash zarur`,
        buttonLabel: 'Takrorlashni boshlash'
      });
    }
    if (unmasteredIds.size > 0) {
      actionQueue.push({
        kind: 'mistakes',
        id: 0,
        title: 'Xatolarim',
        reason: `${unmasteredIds.size} ta xato savolni tuzatish kerak`,
        buttonLabel: 'Xatolarni yechish'
      });
    }
    if (topHardCases.length) {
      const hc = topHardCases[0];
      actionQueue.push({
        kind: 'case',
        id: hc.id,
        title: `${hc.id}-kazus · ${hc.title}`,
        reason: hc.wrongTests > 0 ? `${hc.wrongTests} ta xato test` : `${hc.helpRoots} ta yordam bilan ildiz`,
        buttonLabel: 'Kazusni ochish'
      });
    }
    if (!actionQueue.length && untouchedTopics.length) {
      const ut = untouchedTopics[0];
      actionQueue.push({
        kind: 'topic',
        id: ut.id,
        title: ut.name,
        reason: `${ut.total} ta savol hali ishlanmagan`,
        buttonLabel: 'Boshlash'
      });
    }

    return {
      subject,
      minTopicSample,
      tests: {
        total: totalQ,
        answered,
        correct,
        wrong,
        ambiguous,
        legacyFixed,
        reliableTotal,
        coveragePct,
        currentAccuracy,
        firstCorrect,
        firstTotal,
        firstAttemptAccuracy,
        fixedByRetry,
        unmastered: unmasteredIds.size,
        scenarioTotal,
        scenarioAnswered,
        overallGrade: gradeFor(currentAccuracy, reliableTotal, minTopicSample),
        topics: topicStats,
        logCount: Array.isArray(state?.log) ? state.log.length : 0
      },
      cases: caseStats,
      game: gameStats,
      activity,
      recommendations: {
        strongTopics,
        weakTopics,
        repeatTopics,
        insufficientTopics,
        untouchedTopics,
        mostMissedQuestions,
        hardCases: topHardCases,
        actionQueue
      }
    };
  }

  return {
    subject,
    ensure,
    recordAnswer,
    recordTestRetry,
    recordTestFinish,
    recordCaseAction,
    recordCaseSnapshotBeforeRestart,
    recordCaseComplete,
    recordGameRound,
    recordActiveSecond,
    compute
  };
}

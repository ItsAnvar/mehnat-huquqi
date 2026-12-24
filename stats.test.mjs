import test from 'node:test';
import assert from 'node:assert/strict';
import {
  createStatsEngine,
  toTashkentDay,
  shiftDay,
  formatDay,
  formatDuration,
  gradeFor
} from './stats.js';

const mockTopics = [
  ['Barcha mavzular', 'grid'],
  ['Mehnat shartnomasi', 'file'],
  ['Mehnat intizomi', 'flag'],
  ['Moddiy javobgarlik', 'shield']
];

const mockQuestions = [
  { topic: 1, q: 'Q0', scenario: false },
  { topic: 1, q: 'Q1', scenario: true },
  { topic: 1, q: 'Q2', scenario: false },
  { topic: 1, q: 'Q3', scenario: false },
  { topic: 2, q: 'Q4', scenario: true },
  { topic: 2, q: 'Q5', scenario: false },
  { topic: 2, q: 'Q6', scenario: false },
  { topic: 3, q: 'Q7', scenario: false },
  { topic: 3, q: 'Q8', scenario: false },
  { topic: 3, q: 'Q9', scenario: false }
];

const mockCases = [
  { id: 1, title: 'Birinchi kazus', links: [{ phrase: 'a', tasks: [{}, {}, {}, {}] }, { phrase: 'b', tasks: [{}, {}, {}, {}] }] },
  { id: 2, title: 'Ikkinchi kazus', links: [{ phrase: 'c', tasks: [{}, {}, {}, {}] }] },
  { id: 3, title: 'Uchinchi kazus', links: [{ phrase: 'd', tasks: [{}, {}, {}, {}] }] }
];

const mockTerms = [{ term: 'A' }, { term: 'B' }];

function makeEngine(clockMs = Date.parse('2026-12-23T19:30:00Z')) {
  let t = clockMs;
  const engine = createStatsEngine({
    subject: 'mehnat',
    topics: mockTopics,
    questions: mockQuestions,
    caseBank: mockCases,
    terms: mockTerms,
    now: () => t,
    minTopicSample: 3,
    maxDays: 5
  });
  return { engine, setTime: ms => { t = ms; } };
}

test('Asia/Tashkent day boundary rolls over at 19:00 UTC (00:00 UTC+5)', () => {
  // 2026-12-23 18:59 UTC is still 2026-12-23 23:59 in Tashkent
  assert.equal(toTashkentDay(Date.parse('2026-12-23T18:59:59Z')), 20261223);
  // 2026-12-23 19:00 UTC is already 2026-12-24 00:00 in Tashkent
  assert.equal(toTashkentDay(Date.parse('2026-12-23T19:00:00Z')), 20261224);
  assert.equal(shiftDay(20261231, 1), 20270101);
  assert.equal(shiftDay(20240228, 1), 20240229);
  assert.equal(formatDay(20261224), '24.12.2026');
});

test('grading rubric and insufficient data threshold', () => {
  assert.equal(gradeFor(0, 0).label, 'Hali ishlanmagan');
  assert.equal(gradeFor(100, 2).label, 'Baholash uchun ma’lumot yetarli emas');
  assert.equal(gradeFor(95, 3).label, 'A’lo');
  assert.equal(gradeFor(89, 5).label, 'Yaxshi');
  assert.equal(gradeFor(75, 5).label, 'Yaxshi');
  assert.equal(gradeFor(74, 5).label, 'Qoniqarli');
  assert.equal(gradeFor(60, 5).label, 'Qoniqarli');
  assert.equal(gradeFor(59, 5).label, 'Takrorlash zarur');
  assert.equal(formatDuration(0), '0 son');
  assert.equal(formatDuration(75), '1 daq 15 son');
  assert.equal(formatDuration(3720), '1 soat 2 daq');
});

test('empty state produces zero fake history and marks topics untouched', () => {
  const { engine } = makeEngine();
  const state = { sessions: {}, log: [], missed: [], active: 0 };
  const res = engine.compute(state);
  assert.equal(res.tests.answered, 0);
  assert.equal(res.tests.coveragePct, 0);
  assert.equal(res.tests.overallGrade.label, 'Hali ishlanmagan');
  assert.equal(res.tests.topics.length, 3);
  assert.equal(res.tests.topics[0].grade.label, 'Hali ishlanmagan');
  assert.equal(res.cases.notStartedCases, 3);
  assert.equal(res.cases.doneCases, 0);
  assert.equal(res.cases.inProgressCases, 0);
  assert.equal(res.activity.hasTracking, false);
  assert.equal(res.activity.activeDaysCount, 0);
  assert.equal(res.activity.currentStreak, 0);
  assert.equal(res.activity.last14.every(d => d.beforeStart), true);
});

test('deduplicates questions across sessions and flags legacy conflicts honestly', () => {
  const { engine } = makeEngine();
  const state = {
    sessions: {
      '0': { ids: [0, 1, 2, 4], picks: { 0: 0, 1: 2, 2: 1, 3: 0 } },
      '1': { ids: [0, 1], picks: { 0: 0, 1: 0 } }, // id 1 conflicts with '0' (not in missed!)
      'v0': { ids: [1, 4], picks: { 0: 0, 1: 0 } }
    },
    log: [],
    missed: [], // id 2 wrong in '0' but absent from missed -> legacyFixed
    active: 0
  };
  const res = engine.compute(state);
  // Unique answered: 0, 1, 2, 4 => 4
  assert.equal(res.tests.answered, 4);
  assert.equal(res.tests.correct, 2); // 0, 4
  assert.equal(res.tests.ambiguous, 1); // id 1 (conflicting pre-update)
  assert.equal(res.tests.legacyFixed, 1); // id 2 (wrong in session, cleared from missed pre-update)
  assert.equal(res.tests.wrong, 0);
  assert.equal(res.tests.currentAccuracy, 100); // 2 / 2 confirmed
  assert.equal(res.tests.firstTotal, 0); // no post-update tracked answers yet
});

test('tracks first-attempt vs current accuracy and Xatolarim fixes without losing error history', () => {
  const { engine } = makeEngine();
  const state = { sessions: {}, log: [], missed: [], active: 0 };

  // Question 0: wrong first, then fixed in Xatolarim
  engine.recordAnswer(state, { id: 0, correct: false, source: 0 });
  state.missed = [0];
  engine.recordAnswer(state, { id: 0, correct: true, source: 2 });
  state.missed = [];

  // Question 1: correct first
  engine.recordAnswer(state, { id: 1, correct: true, source: 1 });
  // Question 2: wrong first, still wrong
  engine.recordAnswer(state, { id: 2, correct: false, source: 0 });
  state.missed = [2];
  // Question 3: correct first
  engine.recordAnswer(state, { id: 3, correct: true, source: 0 });

  const res = engine.compute(state);
  assert.equal(res.tests.answered, 4);
  assert.equal(res.tests.correct, 3); // 0 (fixed), 1, 3
  assert.equal(res.tests.wrong, 1); // 2
  assert.equal(res.tests.firstTotal, 4);
  assert.equal(res.tests.firstCorrect, 2); // 1, 3
  assert.equal(res.tests.firstAttemptAccuracy, 50);
  assert.equal(res.tests.currentAccuracy, 75);
  assert.equal(res.tests.fixedByRetry, 1); // Q0
  assert.equal(res.tests.unmastered, 1); // Q2
  assert.equal(res.activity.xatolarFixed, 1);
  assert.equal(res.activity.xatolarAttempts, 1);
  assert.equal(res.tests.topics[0].grade.label, 'Yaxshi');
  assert.equal(res.recommendations.mostMissedQuestions[0].id, 2);
});

test('includes in-progress cases, all 3 competencies, and preserves score on restart', () => {
  const { engine } = makeEngine();
  const state = {
    sessions: {},
    log: [],
    missed: [],
    active: 0,
    kazuslarV2: {
      id: 1,
      work: {
        1: {
          found: [0, 3],
          help: [3],
          wrong: [1, 2],
          step: 2,
          index: 1,
          phase: 1,
          // link 0: def retried (1 then 0), p1 ok, p2 wrong, p3 ok
          // link 1: def first try (0), p1 ok, others unanswered
          answers: [[1, 0], [0], [2], [0], [0], [0]],
          done: false
        },
        2: {
          found: [0],
          help: [],
          wrong: [],
          step: 2,
          index: 1,
          phase: 0,
          answers: [[0], [0], [0], [0]],
          done: true
        }
      }
    }
  };
  const res = engine.compute(state);
  assert.equal(res.cases.totalCases, 3);
  assert.equal(res.cases.doneCases, 1);
  assert.equal(res.cases.inProgressCases, 1);
  assert.equal(res.cases.notStartedCases, 1);
  assert.equal(res.cases.foundRoots, 3);
  assert.equal(res.cases.independentRoots, 2);
  assert.equal(res.cases.helpRoots, 1);
  assert.equal(res.cases.wrongClicks, 2);
  assert.equal(res.cases.answeredDefs, 3);
  assert.equal(res.cases.firstAttemptDefs, 2); // link 1 of c1 + link 0 of c2
  assert.equal(res.cases.avgDefAttempts, 1.3); // (2 + 1 + 1) / 3 = 1.33 -> 1.3
  assert.equal(res.cases.totalTests, 12); // (2+1+1)*3
  assert.equal(res.cases.answeredTests, 7);
  assert.equal(res.cases.correctTests, 6);
  assert.equal(res.cases.wrongTests, 1);

  const [apply, analysis, reasoning] = res.cases.competencies;
  assert.equal(apply.answered, 3);
  assert.equal(apply.correct, 3);
  assert.equal(apply.accuracyPct, 100);
  assert.equal(analysis.answered, 2);
  assert.equal(analysis.correct, 1);
  assert.equal(analysis.accuracyPct, 50);
  assert.equal(reasoning.answered, 2);
  assert.equal(reasoning.correct, 2);
  assert.equal(reasoning.accuracyPct, 100);

  // Snapshot before restart preserves prior score
  assert.equal(engine.recordCaseSnapshotBeforeRestart(state, 1), true);
  state.kazuslarV2.work[1] = { found: [], help: [], wrong: [], answers: [], done: false };
  const after = engine.compute(state);
  assert.equal(after.cases.totalCaseRetries, 1);
  assert.equal(after.cases.priorScoresCount, 1);
  assert.equal(after.cases.priorHistory[0].prevRight, 3);
  assert.equal(after.cases.priorHistory[0].prevTotal, 6);
});

test('tracks streaks, prunes days beyond maxDays, and emits safeSnapshot-compatible keys', () => {
  const base = Date.parse('2026-12-20T10:00:00Z'); // Tashkent 2026-12-20
  const { engine, setTime } = makeEngine(base);
  const state = { sessions: {}, log: [], missed: [], active: 0 };

  for (let i = 0; i < 6; i++) {
    setTime(base + i * 86400000);
    engine.recordAnswer(state, { id: i % 10, correct: i % 2 === 0, source: 0 });
    engine.recordActiveSecond(state, 'test', 30);
  }
  const res = engine.compute(state);
  // maxDays = 5 -> oldest day pruned
  assert.equal(Object.keys(state.statV1.d).length, 5);
  assert.equal(res.activity.currentStreak, 5);
  assert.equal(res.activity.longestStreak, 5);
  assert.equal(res.activity.totalActiveSec, 180);

  // Game round tracking
  engine.recordGameRound(state, { points: 80, cards: 10, defHit: 4, defTotal: 5, sitHit: 4, sitTotal: 5, practiceOnly: false });
  assert.equal(engine.compute(state).game.best, 80);
  assert.equal(engine.compute(state).game.defPct, 80);

  // Verify strict safeSnapshot rules (alphanumeric keys <= 32, natural ints, depth <= 10)
  const stack = [[state.statV1, 1]];
  while (stack.length) {
    const [v, d] = stack.pop();
    assert(d <= 10);
    if (Number.isSafeInteger(v) && v >= 0) continue;
    assert(v && typeof v === 'object');
    for (const [k, x] of Object.entries(v)) {
      assert.match(k, /^[a-zA-Z0-9]{1,32}$/);
      stack.push([x, d + 1]);
    }
  }
});

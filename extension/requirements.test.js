// What if and planner count the same courses left (#78, #94), term ids past
// 2029 parse (#86), and the GWA outlook math (#95).
// Run: node extension/requirements.test.js
const assert = require('assert');
Object.assign(globalThis, require('./src/curriculum.js'), require('./src/scheduler.js'));
const { UPLB_CATALOG } = require('./src/catalog.js');
const { amisTermToAbs, lightSems, standingFor, gradeResult, removalKey, applyRemovals, surplusElectives, amisCourses, plannerCourseList, fillRequirementSlots, remainingRequirements, gwaOutlook } = require('./src/requirements.js');

assert.strictEqual(amisTermToAbs(1251), 2025 * 3);
assert.strictEqual(amisTermToAbs('1232'), 2023 * 3 + 1);
assert.strictEqual(amisTermToAbs(1293), 2029 * 3 + 2);
assert.strictEqual(amisTermToAbs(1301), 2030 * 3);
assert.strictEqual(amisTermToAbs(1312), 2031 * 3 + 1);
assert.strictEqual(amisTermToAbs(1254), null);
assert.strictEqual(amisTermToAbs('abc'), null);

// A 4.00 removal exam: pass gives 3.00, fail gives 5.00, other grades stay.
const fours = { student_grades: { 1251: { values: [
  { course: { course_code: 'MATH 27' }, grade: '4.00', unit_taken: '3' },
  { course: { course_code: 'CHEM 18' }, grade: '4.00', unit_taken: '3' },
  { course: { course_code: 'STS 1' }, grade: '2.00', unit_taken: '3' },
] } } };
const removed = applyRemovals(fours, { [removalKey(1251, 'math 27')]: 'pass', [removalKey(1251, 'CHEM 18')]: 'fail', [removalKey(1251, 'STS 1')]: 'fail' });
assert.deepStrictEqual(amisCourses(removed).map(r => [r.code, r.grade, r.result]),
  [['MATH 27', '3.00', 'passed'], ['CHEM 18', '5.00', 'failed'], ['STS 1', '2.00', 'passed']]);
assert.strictEqual(fours.student_grades[1251].values[0].grade, '4.00', 'stored AMIS data is not changed');
assert.strictEqual(applyRemovals(fours, {}), fours);

assert.strictEqual(gradeResult('1.00'), 'passed');
assert.strictEqual(gradeResult('P'), 'passed');
assert.strictEqual(gradeResult('5.00'), 'failed');
assert.strictEqual(gradeResult('INC'), 'other');
assert.strictEqual(gradeResult('4.00'), 'other');
assert.strictEqual(gradeResult(null), 'nograde');

// A BSCS student with GE courses named by code, HK, NSTP, a PEd course and an
// outside elective, a failed then retaken course, an open 5.00, an INC, and
// two courses being taken now.
const v = (code, title, units, grade) => ({ grade, unit_taken: String(units), course: { course_code: code, title } });
const gradesData = { student_grades: {
  1231: { values: [v('CMSC 12', 'Foundations of Computer Science', 3, '1.00'), v('CMSC 56', 'Discrete Mathematics I', 3, '1.50'),
    v('MATH 27', 'Analytic Geometry and Calculus II', 3, 'INC'), v('ETHICS 1', 'Ethics and Moral Reasoning', 3, '1.25'),
    v('HK 11', 'Wellness', 2, '1.00'), v('NSTP 1', 'National Service Training Program I', 3, 'P')] },
  1232: { values: [v('CMSC 21', 'Fundamentals of Programming', 3, '5.00'), v('CMSC 22', 'Object-Oriented Programming', 3, '1.75'),
    v('STS 1', 'Science, Technology and Society', 3, '1.50'), v('ARTS 1', 'Critical Perspectives in the Arts', 3, '1.25'),
    v('PED 101', 'Foundations of Physical Education', 3, '1.50')] },
  1241: { values: [v('CMSC 21', 'Fundamentals of Programming', 3, '2.00'), v('MATH 28', 'Analytic Geometry and Calculus III', 3, '2.25'),
    v('CMSC 123', 'Data Structures', 3, '5.00'), v('ECON 11', 'Introductory Economics', 3, '1.75')] },
  1251: { values: [v('CMSC 100', 'Web Programming', 3, null), v('CMSC 127', 'File Processing and Database Systems', 3, null)] },
} };
const BSCS = UPLB_PROGRAMS.BSCS;
const passedRows = amisCourses(gradesData).filter(r => r.result === 'passed');
const courses = plannerCourseList(BSCS, 'sp', UPLB_CATALOG);
const left = remainingRequirements(courses, passedRows);
const leftCodes = new Set(left.left.map(c => c.code));

// One GE model (#94): ETHICS 1, STS 1 and ARTS 1 fill three GE slots.
assert.deepStrictEqual(left.ge, { done: 3, total: 9 });
// HK and NSTP complete (#78), PEd and ECON 11 fill free elective slots.
assert.ok(!leftCodes.has('HK 11') && leftCodes.has('HK 12'));
assert.ok(!leftCodes.has('NSTP 1') && leftCodes.has('NSTP 2'));
assert.deepStrictEqual(left.electives, { doneUnits: 6, totalUnits: 18 });
// Retaken course is done; open failure, INC and courses in progress are left.
assert.ok(!leftCodes.has('CMSC 21'));
['CMSC 123', 'MATH 27', 'CMSC 100', 'CMSC 127'].forEach(c => assert.ok(leftCodes.has(c), c));
// HK and NSTP units are left to take but do not count in the GWA.
assert.strictEqual(left.units - left.gwaUnits, 3 * 2 + 3);

// The planner's units left: schedule what the slots leave open, the way
// planner.js does, and add up every course it places or cannot place.
const plan = scheduleEarliest({ courses, passed: new Set(left.fill.keys()), useMidyear: false, totalUnits: BSCS.totalUnitsRequired });
const byCode = new Map(courses.map(c => [c.code, c]));
const plannerUnits = [...Object.keys(plan.assignedTerm), ...plan.unschedulable]
  .reduce((s, code) => s + (Number(byCode.get(code).units) || 0), 0);
assert.strictEqual(left.units, plannerUnits);

// Programs without tracks get no made-up 15 free elective units (#78):
// BSSTAT has only major elective slots, BSFST lists two FE slots.
assert.strictEqual(remainingRequirements(plannerCourseList(UPLB_PROGRAMS.BSSTAT, null, UPLB_CATALOG), []).electives.totalUnits, 0);
assert.strictEqual(remainingRequirements(plannerCourseList(UPLB_PROGRAMS.BSFST, null, UPLB_CATALOG), []).electives.totalUnits, 6);

// Overrides from the planner count too.
const marked = remainingRequirements(courses, passedRows, { overrides: { 'CMSC 123': 'passed', 'CMSC 12': 'failed' } });
assert.strictEqual(marked.units, left.units);

// A prescribed course skipped in its term stays left and gets planned (tester
// concern 1). This BS AAE student passed all of 1st year except AGRI 21.
const BSAAE = UPLB_PROGRAMS.BSAAE;
const aaeCourses = plannerCourseList(BSAAE, 'thesis', UPLB_CATALOG);
const firstYear = BSAAE.majorCourses.filter(c => c.year === 1 && c.code !== 'AGRI 21')
  .map(c => ({ code: c.code, title: c.title, units: c.units }));
const aaeLeft = remainingRequirements(aaeCourses, firstYear);
assert.ok(aaeLeft.left.some(c => c.code === 'AGRI 21'), 'AGRI 21 is still left');
assert.ok(!aaeLeft.left.some(c => c.code === 'AGRI 31'), 'AGRI 31 is done');
const aaePlan = scheduleEarliest({ courses: aaeCourses, passed: new Set(aaeLeft.fill.keys()), startSem: '1', useMidyear: false, totalUnits: BSAAE.totalUnitsRequired });
assert.ok(aaePlan.assignedTerm['AGRI 21'] !== undefined, 'the planner places AGRI 21');
assert.ok(!aaePlan.unschedulable.includes('AGRI 21'));

// Specializations: a chosen BS AAE field lists its pool courses on the track
// slots, and only those courses fill them.
const amp = plannerCourseList(BSAAE, 'thesis', UPLB_CATALOG, 'amp');
assert.deepStrictEqual(amp.find(c => c.code === 'MAJ 2').options, ['AGRI 41', 'FST 11']);
assert.ok(amp.find(c => c.code === 'MAJ 1').options.includes('AAE 125'));
const took = [{ code: 'AAE 125', title: 'Agricultural and Food Supply Chains', units: 3 }, { code: 'CMSC 12', title: 'Foundations', units: 3 }];
const ampFill = remainingRequirements(amp, took).fill;
assert.strictEqual(ampFill.get('MAJ 1').code, 'AAE 125');
assert.ok(![...ampFill.values()].some(r => r.code === 'CMSC 12'), 'an outside course does not fill a specialization slot');
// With no specialization picked, any course still fills a MAJ slot.
assert.strictEqual(remainingRequirements(aaeCourses, took).fill.size, 2);
// A pool with one course per slot plans the real courses, with catalog prerequisites.
const abme = plannerCourseList(UPLB_PROGRAMS.BSABME, null, UPLB_CATALOG, 'entrepreneurship');
assert.ok(!abme.some(c => /^MAJ/.test(c.code)));
assert.deepStrictEqual(abme.find(c => c.code === 'ABME 176').pre, [['ABME 174']]);
const abmePlan = scheduleEarliest({ courses: abme, passed: new Set(), startSem: '1', useMidyear: false, totalUnits: UPLB_PROGRAMS.BSABME.totalUnitsRequired });
assert.ok(abmePlan.assignedTerm['ABME 174'] < abmePlan.assignedTerm['ABME 176']);
// An unknown key leaves the slots as they are.
assert.deepStrictEqual(plannerCourseList(BSAAE, 'thesis', UPLB_CATALOG, 'nope'), aaeCourses);

// Outlook (#95): a target the remaining units cannot reach shows the ceiling
// and the best honor still possible.
const out = gwaOutlook(1.9, 60, 60, 1.2);
assert.strictEqual(out.status, 'out-of-reach');
assert.strictEqual(out.ceiling, 1.45);
assert.deepStrictEqual(out.bestHonor, ['Magna cum laude', 1.45]);
const ok = gwaOutlook(1.9, 60, 60, 1.75);
assert.strictEqual(ok.status, 'reachable');
assert.strictEqual(Number(ok.required.toFixed(2)), 1.6);
assert.strictEqual(gwaOutlook(1.5, 60, 10, 1.75).status, 'any-pass');
assert.strictEqual(gwaOutlook(2.5, 60, 0, 1.75).status, 'out-of-reach');

console.log('requirements.test.js: all assertions passed');

// Tester feedback (BS Economics): HIST 1 stands in for KAS 1, and a course
// used that way does not also fill a GE or free elective slot.
{
  const econ = plannerCourseList(UPLB_PROGRAMS.BSECON, undefined, UPLB_CATALOG);
  const histOnly = [{ code: 'HIST 1', title: 'Philippine History', units: 3, result: 'passed' }];
  const r = remainingRequirements(econ, histOnly);
  assert.ok(r.fill.has('KAS 1'), 'HIST 1 should satisfy KAS 1');
  assert.strictEqual(r.electives.doneUnits, 0, 'HIST 1 must not also count as a free elective');
  const both = [...histOnly, { code: 'KAS 1', title: 'Kasaysayan ng Pilipinas', units: 3, result: 'passed' }];
  const r2 = remainingRequirements(econ, both);
  assert.strictEqual(r2.fill.get('KAS 1').code, 'KAS 1', 'KAS 1 fills itself when taken');
  assert.strictEqual(remainingRequirements(econ, []).electives.doneUnits, 0, 'no electives done with nothing taken');
  const lang = fillRequirementSlots(econ, [{ code: 'PHLO 171', title: '', units: 3, result: 'passed' }, { code: 'SPAN 10', title: '', units: 3, result: 'passed' }]);
  assert.strictEqual(lang.get('MAJ 1').code, 'SPAN 10', 'a Language Elective takes only a foreign language');
  console.log('requirements.test.js: HIST 1 for KAS 1 passed');
}

// Honors count only the required electives, the earliest first.
{
  const prog = UPLB_PROGRAMS.BSCS;
  const list = plannerCourseList(prog, 'sp', UPLB_CATALOG);
  const feSlots = list.filter(c => /^FE\b/.test(c.code)).length;
  const extra = Array.from({ length: feSlots + 2 }, (_, i) => ({ code: `SOC ${100 + i}`, title: 'Elective', units: 3, grade: '1.00', result: 'passed', termId: String(1231 + i) }));
  const named = { code: 'CMSC 12', title: 'Foundations of Computer Science', units: 3, grade: '1.00', result: 'passed', termId: '1231' };
  const surplus = surplusElectives(list, [named, ...extra]);
  assert.deepStrictEqual(surplus.map(r => r.code), extra.slice(-2).map(r => r.code), 'the two latest electives are the extra ones');
  assert.deepStrictEqual(surplusElectives(list, [named, ...extra.slice(0, feSlots)]), [], 'no surplus when electives fit');
  assert.deepStrictEqual(surplusElectives(list.filter(c => c.genericRequirement !== 'elective'), extra), [], 'no elective slots, no guess');
}
console.log('requirements.test.js: surplus electives passed');

// BSCS SP: CMSC 190 is enlisted twice, CMSC 198 is the midyear practicum and
// free electives wait for senior standing. The rows add up to the 130 units.
{
  const row = (code, units) => ({ code, title: '', units, result: 'passed' });
  const sp = plannerCourseList(UPLB_PROGRAMS.BSCS, 'sp', UPLB_CATALOG);
  const gwa = sp.filter(c => !isNonGwaCourseCode(c.code)).reduce((s, c) => s + c.units, 0);
  assert.strictEqual(gwa, UPLB_PROGRAMS.BSCS.totalUnitsRequired);
  const once = fillRequirementSlots(sp, [row('CMSC 190', 1), row('CMSC 198', 3)]);
  assert.ok(once.has('CMSC 190') && !once.has('CMSC 190 (2)') && once.has('CMSC 198') && !once.has('FE 1'));
  assert.ok(fillRequirementSlots(sp, [row('CMSC 190', 1), row('CMSC 190', 2)]).has('CMSC 190 (2)'));
  const hk = fillRequirementSlots(sp, [row('HK 11', 2), row('HK 12', 2), row('HK 12', 2), row('HK 12', 2)]);
  assert.ok(['HK 11', 'HK 12', 'HK 12 (2)', 'HK 12 (3)'].every(c => hk.has(c)), 'each HK 12 sport fills its own slot');
  const topics = fillRequirementSlots(sp, [row('CMSC 191', 3), row('CMSC 191', 3), row('ECON 11', 3), row('ECON 11', 3)]);
  assert.ok(['FE 1', 'FE 2', 'FE 3'].every(c => topics.has(c)) && !topics.has('FE 4'), 'a special topics course taken again fills another slot');
  const fresh = scheduleEarliest({ courses: sp, passed: new Set(), useMidyear: false, totalUnits: 130 });
  assert.strictEqual(fresh.plan.find(t => t.courses.includes('CMSC 198')).sem, 'midyear');
  const firstFE = Math.min(...sp.filter(c => /^FE/.test(c.code)).map(c => fresh.assignedTerm[c.code]));
  assert.ok(firstFE < 9, `free electives need no standing, got term ${firstFE}`);
  assert.ok(fresh.assignedTerm['CMSC 190 (2)'] > fresh.assignedTerm['CMSC 190']);
  const thesis = plannerCourseList(UPLB_PROGRAMS.BSCS, 'thesis', UPLB_CATALOG);
  assert.strictEqual(thesis.filter(c => !isNonGwaCourseCode(c.code)).reduce((s, c) => s + c.units, 0), 130);
  assert.ok(fillRequirementSlots(thesis, [row('CMSC 200', 3), row('CMSC 200', 3)]).has('CMSC 200 (2)'));
}
console.log('requirements.test.js: BSCS special problem and practicum passed');

// An either-or checklist line takes the other course, and a second one is an elective.
{
  const row = (code, units) => ({ code, title: '', units, result: 'passed' });
  const he = plannerCourseList(UPLB_PROGRAMS.BSHE, null, UPLB_CATALOG);
  const thesis = fillRequirementSlots(he, [row('HFDS 200', 3), row('HFDS 200', 3)]);
  assert.ok(thesis.has('CERP 200') && thesis.has('CERP 200 (2)'), 'HFDS 200 fills the BS HE thesis rows');
  const socio = plannerCourseList(UPLB_PROGRAMS.BASOCIO, null, UPLB_CATALOG);
  const both = fillRequirementSlots(socio, [row('SOC 135', 3), row('SOC 130', 3)]);
  assert.strictEqual(both.get('SOC 130').code, 'SOC 130');
  assert.ok([...both.values()].some(r => r.code === 'SOC 135') && !both.has('SOC 135'), 'the other course counts as an elective');
  // AMIS offers Major Farm Practice as AAE 200.
  const taken = [row('AAE 200', 3), row('AAE 200', 3)];
  const mfp = fillRequirementSlots(plannerCourseList(UPLB_PROGRAMS.BSAAE, 'mfp', UPLB_CATALOG), taken);
  assert.ok(mfp.has('AAE 200A') && mfp.has('AAE 200A (2)'), 'AAE 200 fills the farm practice rows');
  assert.ok(fillRequirementSlots(plannerCourseList(UPLB_PROGRAMS.BSAAE, 'thesis', UPLB_CATALOG), taken).has('AAE 200 (2)'));
}
console.log('requirements.test.js: either-or checklist lines passed');

// BA Comm: a restricted elective takes only the subjects its title names.
{
  const row = (code) => ({ code, title: '', units: 3, result: 'passed' });
  const comm = plannerCourseList(UPLB_PROGRAMS.BACOMM, null, UPLB_CATALOG);
  const slot = title => comm.find(c => c.title === title).code;
  const fill = fillRequirementSlots(comm, [row('PHLO 171'), row('FRCH 10'), row('STAT 166')]);
  assert.strictEqual(fill.get(slot('Elective (Foreign Language)')).code, 'FRCH 10');
  assert.strictEqual(fill.get(slot('Elective (SOSC or PHLO)')).code, 'PHLO 171');
  assert.strictEqual(fill.get(slot('Elective (STAT)')).code, 'STAT 166');
  const phlo = fillRequirementSlots(comm, [row('PHLO 171')]);
  assert.ok(!phlo.has(slot('Elective (Foreign Language)')), 'PHLO is not a foreign language');
}
console.log('requirements.test.js: restricted electives passed');

// Latin honors need 15 units each regular sem before the latest one.
const sem = (termId, term, units, code = 'CMSC 21', grade = '1.00') => ({ termId, term, units, courseCode: code, grade });
assert.deepStrictEqual(lightSems([
  sem(1251, '1st sem', 12), sem(1251, '1st sem', 2, 'HK 11'),
  sem(1252, '2nd sem', 15), sem(1252, '2nd sem', 3, 'MATH 27', 'DRP'),
  sem(1253, 'Midyear', 6),
  sem(1261, 'Now', 9),
]).map(s => [s.label, s.units]), [['1st sem', 12]]);

// Scholastic standing follows BulSU Academic Delinquency (failing-subject counts).
{
  const semN = (termId, failed, total = 5) => Array.from({ length: total }, (_, i) => sem(termId, 'S' + termId, 3, 'X ' + i, i < failed ? '5.00' : '2.00'));
  assert.strictEqual(standingFor(semN(1251, 0)), null);
  assert.strictEqual(standingFor(semN(1251, 1)).level, 'warning');
  assert.strictEqual(standingFor(semN(1251, 2)).level, 'restricted');
  assert.strictEqual(standingFor(semN(1251, 3, 8)).level, 'probation');
  assert.strictEqual(standingFor(semN(1251, 2, 4)).level, 'dropped');
  assert.strictEqual(standingFor(semN(1251, 3, 5)).level, 'dropped');
  assert.strictEqual(standingFor(semN(1251, 4, 5)).level, 'barred');
  assert.strictEqual(standingFor(semN(1251, 5, 5)).level, 'barred');
  const esc = standingFor([...semN(1242, 3, 8), ...semN(1251, 2, 5)]);
  assert.deepStrictEqual([esc.level, esc.reason], ['dropped', 'probation-escalation']);
  assert.strictEqual(standingFor([...semN(1242, 3, 8), ...semN(1251, 3, 5)]).level, 'barred');
  assert.strictEqual(standingFor([...semN(1251, 0), sem(1251, 'S', 3, 'Y 1', 'DRP')]), null);
  assert.strictEqual(standingFor([...semN(1251, 0), sem(1251, 'S', 3, 'Y 1', 'DRP'), sem(1251, 'S', 3, 'Y 2', 'DRP')]).level, 'restricted');
  const s = standingFor([...semN(1251, 0), sem(1253, 'Midyear', 3, 'M 1', '5.00'), sem(1251, 'S', 2, 'HK 12', '5.00'), sem(1251, 'S', 3, 'Y 1', 'INC'), sem(1251, 'S', 3, 'Y 2', '4.00')]);
  assert.deepStrictEqual([s.level, s.low, s.units], ['warning', 1, 8]);
  assert.strictEqual(standingFor([...semN(1251, 0), sem(1251, 'S', 3, 'Y 3', 'FDA')]).level, 'warning');
  assert.strictEqual(standingFor([...semN(1251, 1), sem(1251, 'S', 3, 'U 1', ''), sem(1251, 'S', 3, 'U 2', ''), sem(1251, 'S', 3, 'U 3', '')]).level, 'warning');
  assert.strictEqual(standingFor([...semN(1251, 1), sem(1251, 'S', 3, 'I 1', 'INC'), sem(1251, 'S', 3, 'I 2', 'INC'), sem(1251, 'S', 3, 'I 3', 'INC'), sem(1251, 'S', 3, 'I 4', 'INC')]).level, 'warning');
  assert.strictEqual(standingFor([...semN(1251, 2, 4), sem(1251, 'S', 3, 'I 1', 'INC'), sem(1251, 'S', 3, 'I 2', 'INC'), sem(1251, 'S', 3, 'I 3', 'INC')]).level, 'restricted');
  assert.strictEqual(standingFor([...semN(1251, 2, 4), sem(1251, 'S', 2, 'PE 10', 'P'), sem(1251, 'S', 2, 'NSTP 10', 'P')]).level, 'restricted');
  assert.strictEqual(standingFor([...semN(1251, 0), sem(1251, 'S', 3, 'Y 3', 'UD')]).level, 'warning');
  assert.strictEqual(gradeResult('UD'), 'failed');
  assert.strictEqual(gradeResult('FDA'), 'failed');
}

// BS IE technical cognates and BA Comm majors take only their department lists.
{
  const ie = plannerCourseList(UPLB_PROGRAMS.BSIE, null, UPLB_CATALOG);
  const fill = fillRequirementSlots(ie, [{ code: 'MGT 131', title: '', units: 3, result: 'passed' }, { code: 'MGT 101', title: '', units: 3, result: 'passed' }]);
  const cog = ie.filter(c => c.title === 'Technical Cognate').map(c => fill.get(c.code)?.code).filter(Boolean);
  assert.deepStrictEqual(cog, ['MGT 131']);
  const comm = plannerCourseList(UPLB_PROGRAMS.BACOMM, null, UPLB_CATALOG);
  const fc = fillRequirementSlots(comm, [{ code: 'THEA 151', title: '', units: 3, result: 'passed' }, { code: 'ENG 101', title: '', units: 3, result: 'passed' }]);
  const majors = comm.filter(c => c.title === 'Major').map(c => fc.get(c.code)?.code).filter(Boolean);
  assert.deepStrictEqual(majors, ['THEA 151']);
  const aass = plannerCourseList(UPLB_PROGRAMS.AASS, null, UPLB_CATALOG);
  const fa = fillRequirementSlots(aass, [{ code: 'PEd 120.1', title: '', units: 3, result: 'passed' }, { code: 'PEd 101', title: '', units: 3, result: 'passed' }, { code: 'STS 1', title: '', units: 3, result: 'passed' }]);
  assert.deepStrictEqual(aass.filter(c => c.title === 'HK Elective').map(c => fa.get(c.code)?.code).filter(Boolean), ['PEd 120.1']);
  assert.strictEqual(fa.get('ARTS 1')?.code, 'STS 1');
}

// BS Math major electives take only MATH courses.
{
  const math = plannerCourseList(UPLB_PROGRAMS.BSMATH, null, UPLB_CATALOG);
  const majors = math.filter(c => c.title === 'MATH Major Elective');
  assert.ok(majors.length >= 3 && majors.every(c => c.allow?.join() === 'MATH'));
  const fill = fillRequirementSlots(math, [{ code: 'STAT 101', title: '', units: 3, result: 'passed' }]);
  assert.ok(majors.every(c => !fill.has(c.code)), 'STAT is not a MATH major elective');
}

// BS Agriculture majors take their institute's major courses.
{
  const passed = codes => codes.map(code => ({ code, title: '', units: 3, result: 'passed' }));
  const agro = plannerCourseList(UPLB_PROGRAMS.BSAGRI, null, UPLB_CATALOG, 'agronomy');
  const fill = fillRequirementSlots(agro, passed(['AGR 141', 'ENT 101']));
  assert.strictEqual(fill.get('MAJ 1')?.code, 'AGR 141');
  assert.strictEqual(fill.get('MAJ 4')?.code, 'ENT 101');
  const soil = plannerCourseList(UPLB_PROGRAMS.BSAGRI, null, UPLB_CATALOG, 'soil');
  assert.ok(['SOIL 101', 'SOIL 199'].every(code => soil.some(c => c.code === code)));
  assert.ok(soil.filter(c => c.options).every(c => c.options.includes('SOIL 142')));
}

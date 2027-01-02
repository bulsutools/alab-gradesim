// requirements.js - what a student has passed and what is left, shared by the
// popup What if tab and the planner so both count the same courses.
// Uses getPlannerCourses, isGECourse, isNonGwaCourseCode and
// normalizeCourseCode from curriculum.js and enrichCourses from scheduler.js.

// One AMIS grade as passed, failed, nograde, or other (INC, DRP, 4.00).
function gradeResult(raw) {
  const g = (raw == null ? '' : String(raw)).toUpperCase().trim();
  const n = parseFloat(g);
  if (g === 'S' || g === 'P' || (n >= 1 && n <= 3)) return 'passed';
  if (n === 5 || g === 'F' || g === 'U' || g === 'FDA' || g === 'UD') return 'failed';
  if (!g) return 'nograde';
  return 'other';
}

// AMIS term ids are 1, a two digit year, then the term: 1251 is AY 2025-26
// 1st sem and 1303 is the AY 2030-31 midyear. Returns an absolute term number
// (year * 3, plus 0 for 1st sem, 1 for 2nd, 2 for midyear) or null.
function amisTermToAbs(id) {
  const m = String(id).match(/^1(\d\d)([123])$/);
  return m ? (2000 + Number(m[1])) * 3 + Number(m[2]) - 1 : null;
}

// A 4.00 is cleared by one removal exam: a pass makes it 3.00 and a fail
// makes it 5.00 (UP BOR, 886th meeting, 1977). removals maps
// removalKey(termId, code) to 'pass' or 'fail'. Returns a copy of the AMIS
// data with those grades replaced; other grades are left alone.
function removalKey(termId, code) {
  return `${termId}:${normalizeCourseCode(code)}`;
}

function applyRemovals(gradesData, removals) {
  if (!gradesData || !gradesData.student_grades || !removals || !Object.keys(removals).length) return gradesData;
  const student_grades = Object.fromEntries(Object.entries(gradesData.student_grades).map(([termId, t]) => {
    if (!t || !t.values) return [termId, t];
    return [termId, { ...t, values: t.values.map(v => {
      const result = removals[removalKey(termId, v.course && v.course.course_code)];
      if (parseFloat(v.grade) !== 4 || (result !== 'pass' && result !== 'fail')) return v;
      return { ...v, grade: result === 'pass' ? '3.00' : '5.00', removalFrom: v.grade };
    }) }];
  }));
  return { ...gradesData, student_grades };
}

// Every AMIS row as { code, title, units, grade, result, termId }.
function amisCourses(gradesData) {
  return Object.entries((gradesData && gradesData.student_grades) || {})
    .flatMap(([termId, t]) => ((t && t.values) || []).map(v => ({
      code: normalizeCourseCode(v.course && v.course.course_code),
      title: (v.course && v.course.title) || '',
      units: parseFloat(v.unit_taken) || 0,
      grade: v.grade,
      result: gradeResult(v.grade),
      termId,
    })))
    .filter(r => r.code);
}

// Put rows ({ code, title, units }) into planner slots. A named checklist
// course fills itself and a substitution fills its required course. Then GE,
// HK and NSTP courses fill their placeholder slots, a course a specialization
// pool lists fills that pool's slot, and any other course with units fills a
// free elective slot, one course per slot.
// Returns Map(slot code -> row).
// One course per 3-unit elective slot, so a 6-unit elective fills one.
// UPLB accepts these in place of the checklist course without a petition.
// The student's own substitutions are applied first and win.
const BUILT_IN_EQUIVALENTS = [['KAS 1', 'HIST 1']];

function fillRequirementSlots(courses, rows, substitutions = {}) {
  const norm = r => normalizeCourseCode(r.code);
  const named = new Set(courses.filter(c => !c.genericRequirement).map(c => normalizeCourseCode(c.code)));
  // A checklist row that names either of two courses takes the other one too.
  const altOf = new Map(courses.flatMap(c => (c.alt || []).map(a => [a, normalizeCourseCode(c.code)])));
  const base = r => named.has(norm(r)) ? norm(r) : altOf.get(norm(r)) || norm(r);
  const fill = new Map();
  // A repeat enrollment fills the next "CODE (n)" row.
  [...rows.filter(r => named.has(norm(r))), ...rows.filter(r => !named.has(norm(r)))].forEach(r => {
    let code = base(r);
    for (let n = 2; fill.has(code) && named.has(`${base(r)} (${n})`); n++) code = `${base(r)} (${n})`;
    if (named.has(code) && !fill.has(code)) fill.set(code, r);
  });
  const filled = new Set([...fill.values()].map(norm));
  const used = new Set();
  [...Object.entries(substitutions || {}), ...BUILT_IN_EQUIVALENTS].forEach(([req, taken]) => {
    const code = normalizeCourseCode(req);
    const row = rows.find(r => norm(r) === normalizeCourseCode(taken));
    if (!row || used.has(norm(row)) || !named.has(code) || fill.has(code)) return;
    // Only a course that actually fills the requirement is used up; otherwise
    // it still counts toward GE or electives.
    used.add(norm(row));
    fill.set(code, row);
  });
  const seen = new Set();
  const outside = rows.filter(r => {
    const code = norm(r);
    if (named.has(code) || used.has(code) || seen.has(code) || filled.has(code)) return false;
    // HK 12 repeats once per sport, and AMIS lets a 190, 191, 199 or 200 be taken again.
    if (!/^(HK|PE)\b| (19[019]|200)[A-Z]?$/.test(code)) seen.add(code);
    return true;
  });
  // Specialization slots take only the courses their pool lists.
  const pooled = new Set();
  courses.filter(c => c.options).forEach(slot => {
    const row = outside.find(r => !pooled.has(r) && slot.options.includes(norm(r)));
    if (!row) return;
    pooled.add(row);
    fill.set(normalizeCourseCode(slot.code), row);
  });
  const kindOf = r => {
    const code = norm(r);
    if (isGECourse(code, r.title)) return 'ge';
    if (/^(HK|PE)\b/.test(code)) return 'hk';
    if (/^NSTP\b/.test(code)) return 'nstp';
    return r.units > 0 ? 'elective' : null;
  };
  // A slot with an allow list, like a foreign language elective, takes only
  // those subjects, and fills before the open slots.
  const fits = (slot, r) => !slot.allow || slot.allow.some(a => norm(r) === a || norm(r).startsWith(`${a} `));
  ['ge', 'hk', 'nstp', 'elective'].forEach(kind => {
    const taken = outside.filter(r => !pooled.has(r) && kindOf(r) === kind);
    const slots = courses.filter(c => c.genericRequirement === kind && !c.options);
    [...slots.filter(c => c.allow), ...slots.filter(c => !c.allow)].forEach(slot => {
      const i = taken.findIndex(r => fits(slot, r));
      if (i >= 0) fill.set(normalizeCourseCode(slot.code), taken.splice(i, 1)[0]);
    });
  });
  return fill;
}

// Latin honors count only as many electives as the program requires, the
// earliest first (UPLB catalog, Graduation with Honors). Returns the passed
// rows that fill no slot, which the honors GWA leaves out. A program with no
// elective slots returns none, since its data can't tell extra from missing.
function surplusElectives(courses, passedRows, substitutions = {}) {
  if (!courses.some(c => c.genericRequirement === 'elective')) return [];
  const used = new Set(fillRequirementSlots(courses, passedRows, substitutions).values());
  const named = new Set(courses.filter(c => !c.genericRequirement).map(c => normalizeCourseCode(c.code)));
  return passedRows.filter(r => !used.has(r) && !named.has(normalizeCourseCode(r.code)) &&
    !isNonGwaCourseCode(r.code) && r.units > 0);
}

// The planner's course list: checklist rows for the track and specialization
// plus GE, HK, NSTP and free elective slots, with catalog units, offerings and
// prerequisites.
function plannerCourseList(program, track, catalog, specKey) {
  return enrichCourses(getPlannerCourses(program, track, specKey), catalog || {});
}

// What is left of a plannerCourseList for passed rows. overrides are the
// planner's manual marks ({ code: 'passed' | 'failed' | 'planned' }).
// units counts every course left, the number the planner shows. gwaUnits
// leaves out HK and NSTP, which the GWA skips.
function remainingRequirements(courses, passedRows, { substitutions = {}, overrides = {} } = {}) {
  const fill = fillRequirementSlots(courses, passedRows, substitutions);
  const done = c => {
    const o = overrides[c.code];
    if (o === 'passed') return true;
    if (o === 'failed' || o === 'planned') return false;
    return fill.has(normalizeCourseCode(c.code));
  };
  const sum = list => list.reduce((s, c) => s + (Number(c.units) || 0), 0);
  const left = courses.filter(c => !done(c));
  const ge = courses.filter(c => c.genericRequirement === 'ge' || (!c.genericRequirement && isGECourse(c.code, c.title)));
  // Free electives only. MAJ slots are major electives, counted with the rest.
  const fe = courses.filter(c => c.genericRequirement === 'elective' && /^FE\b/.test(c.code));
  return {
    courses,
    fill,
    left,
    units: sum(left),
    gwaUnits: sum(left.filter(c => !isNonGwaCourseCode(c.code))),
    ge: { done: ge.filter(done).length, total: ge.length },
    electives: { doneUnits: sum(fe.filter(done)), totalUnits: sum(fe) },
  };
}

const LATIN_HONORS = [['Summa cum laude', 1.20], ['Magna cum laude', 1.45], ['Cum laude', 1.75]];

// Where a target GWA stands. gwa and units are the GWA so far and the units
// behind it, left is the GWA units still to take.
// status: reachable, any-pass (passing every course is enough), or
// out-of-reach. ceiling is the GWA with 1.00 in everything left.
function gwaOutlook(gwa, units, left, target) {
  const sum = gwa * units;
  const ceiling = units + left > 0 ? (sum + left) / (units + left) : 0;
  const bestHonor = LATIN_HONORS.find(([, cut]) => ceiling > 0 && ceiling <= cut + 1e-9) || null;
  if (left <= 0) {
    return { status: gwa <= target ? 'any-pass' : 'out-of-reach', required: null, ceiling, bestHonor };
  }
  const required = (target * (units + left) - sum) / left;
  // Grades run from 1.00 to 3.00 for a pass, so a needed average above 3.00
  // means any passing grade is enough, and one under 1.00 can't happen.
  const status = required < 1 - 1e-9 ? 'out-of-reach' : required >= 3 ? 'any-pass' : 'reachable';
  return { status, required, ceiling, bestHonor };
}

// Regular sems before the latest one with under 15 academic units, which
// Latin honors don't allow.
function lightSems(courses) {
  const sems = new Map();
  courses.forEach(c => {
    const abs = amisTermToAbs(c.termId);
    const grade = (c.grade || '').toString().toUpperCase().trim();
    if (abs == null || abs % 3 === 2 || /^(NSTP|HK|PE)\b/i.test((c.courseCode || '').trim()) || ['DRP', 'W'].includes(grade)) return;
    const sem = sems.get(abs) || { label: c.term, abs, units: 0 };
    sem.units += c.units || 0;
    sems.set(abs, sem);
  });
  return [...sems.values()].sort((a, b) => a.abs - b.abs).slice(0, -1).filter(s => s.units < 15);
}

// Scholastic standing after the latest regular sem, from the BulSU Student
// Handbook (Academic Delinquency): failing-subject counts over enrolled
// subjects, not unit share. 1 failing subject = warning; 2 dropped/failed =
// cannot take requisites next sem; 3+ but <50% = probation; 50-75% = suggested
// shift; >75% = disqualified. A student on probation who drops/fails 2 more is
// dropped or disqualified. Midyears are left out; ungraded/INC/4.00 rows count
// as enrolled subjects in a term that has at least one final result.
function standingFor(courses) {
  const sems = new Map();
  courses.forEach(c => {
    const abs = amisTermToAbs(c.termId);
    if (abs == null || abs % 3 === 2) return;
    const raw = (c.grade || '').toString().toUpperCase().trim();
    const n = raw === 'FDA' ? 5 : parseFloat(raw);
    const isDropped = raw === 'DRP' || raw === 'D';
    const isFailed = raw === 'FDA' || raw === 'UD' || (!isNaN(n) && n > 3 && n !== 4);
    const isPassingNumeric = !isNaN(n) && n <= 3;
    const isPassingNonNumeric = raw === 'S' || raw === 'P';
    const hasFinal = isFailed || isDropped || isPassingNumeric || isPassingNonNumeric;
    const sem = sems.get(abs) || { label: c.term, abs, total: 0, failed: 0, dropped: 0, hasFinal: false };
    sem.total += 1;
    if (isDropped) sem.dropped += 1;
    else if (isFailed) sem.failed += 1;
    if (hasFinal) sem.hasFinal = true;
    sems.set(abs, sem);
  });
  const ordered = [...sems.values()].filter(s => s.total > 0 && s.hasFinal).sort((a, b) => a.abs - b.abs);
  const last = ordered[ordered.length - 1];
  if (!last) return null;
  const prev = ordered[ordered.length - 2];
  const prevProbation = prev && prev.failed >= 3 && prev.failed / prev.total < 0.5;
  const share = last.failed / last.total;
  const droppedOrFailed = last.failed + last.dropped;
  let level = null;
  let reason = null;
  if (last.failed > 0 && share > 0.75) {
    level = 'barred'; reason = 'share-over-75';
  } else if (prevProbation && droppedOrFailed >= 2) {
    if (share >= 0.5) { level = 'barred'; reason = 'probation-barred'; }
    else { level = 'dropped'; reason = 'probation-escalation'; }
  } else if (last.failed >= 2 && share >= 0.5) {
    level = 'dropped'; reason = 'share-50-75';
  } else if (last.failed >= 3) {
    level = 'probation'; reason = 'probation';
  } else if (droppedOrFailed >= 2) {
    level = 'restricted'; reason = 'two-dropped-failed';
  } else if (last.failed >= 1) {
    level = 'warning'; reason = 'single-fail';
  }
  return level ? { ...last, low: last.failed, units: last.total, level, reason } : null;
}

if (typeof module !== 'undefined' && module.exports) {
  module.exports = { gradeResult, amisTermToAbs, lightSems, standingFor, removalKey, applyRemovals, amisCourses, plannerCourseList, fillRequirementSlots, surplusElectives, remainingRequirements, gwaOutlook, LATIN_HONORS };
}

/**
 * Standing reconciliation check for the deterministic engine.
 * Run with: npm run verify
 */
import {
  EXPECTED_RECONCILIATION,
  PRODUCTION_CHANGE_LOG,
  RATIFIED_SPEC,
  generateSyntheticPolicies,
  reconcileReplay,
  replayPortfolio,
  simulateGate,
} from '../src/engine.ts';

const policies = generateSyntheticPolicies();
const replay = replayPortfolio(policies, RATIFIED_SPEC, PRODUCTION_CHANGE_LOG);
const recon = reconcileReplay(replay);

console.log('Policies generated:', policies.length, 'IDs', policies[0].id, '→', policies[policies.length - 1].id);
console.log('KPIs:', JSON.stringify(replay.kpis, null, 2));
console.log('Incidents:', replay.incidents.map((i) => ({ code: i.code, case: i.caseType, count: i.policyCount, exposure: i.exposure, change: i.linkedChange?.id })));
console.log('Policy 1042:', (() => { const r = replay.results.find((x) => x.policy.id === 1042)!; return { base: r.policy.basePremium, charged: r.policy.chargedPremium, expected: r.expectedPremium, variance: r.variance, linked: r.linkedChangeId, liveVersion: r.liveVersion, classification: r.classification }; })());
console.log('Change impacts:', replay.changeImpacts.map((c) => `${c.change.id}: ${c.linkedPolicyCount} / ${c.linkedExposure} (${c.statusLabel})`).join('\n  '));
console.log('Reconciliation:', recon.passed ? 'PASS' : 'FAIL');
for (const c of recon.checks) console.log(`  ${c.passed ? 'PASS' : 'FAIL'}  ${c.label}: expected ${c.expected}, actual ${c.actual}`);

const gateA = simulateGate({ portfolioSize: 100, candidateTier4Factor: 1.15, ticketPresent: true }, policies);
const gateB = simulateGate({ portfolioSize: 100, candidateTier4Factor: 0.95, ticketPresent: false }, policies);
const gateFix = simulateGate({ portfolioSize: 100, candidateTier4Factor: 1.225, ticketPresent: true }, policies);
const gateScaled = simulateGate({ portfolioSize: 50000, candidateTier4Factor: 1.15, ticketPresent: true }, policies);
console.log('Gate INC-A:', gateA.verdict, gateA.projected, gateA.route, gateA.checks.map((c) => `${c.id}:${c.status}`).join(','));
console.log('Gate INC-B:', gateB.verdict, gateB.projected, gateB.route, gateB.classificationLabel);
console.log('Gate FIX  :', gateFix.verdict, gateFix.projected, gateFix.route, gateFix.checks.map((c) => `${c.id}:${c.status}`).join(','));
console.log('Gate 50k  :', gateScaled.verdict, gateScaled.projected);
console.log('Regression:', gateA.regression.onV24.expression, '|', gateA.regression.onV243.expression, '| candidate:', gateA.regression.onCandidate.expression);

const failures: string[] = [];
if (!recon.passed) failures.push('reconciliation failed');
if (policies.length !== EXPECTED_RECONCILIATION.policies) failures.push('policy count');
if (gateA.verdict !== 'BLOCKED' || gateA.projected.exposure !== 44400 || gateA.projected.affectedPolicies !== 37) failures.push('gate INC-A');
if (gateB.verdict !== 'BLOCKED' || gateB.caseType !== 'B') failures.push('gate INC-B');
if (gateFix.verdict !== 'ALLOWED' || gateFix.projected.exposure !== 0 || gateFix.projected.affectedPolicies !== 0) failures.push('gate FIX');
if (gateA.regression.onV24.expression !== '18,400 != 19,600' || gateA.regression.onV243.expression !== '19,600 == 19,600') failures.push('regression preview');
if (policies.some((p) => Object.keys(p).sort().join(',') !== 'basePremium,chargedPremium,id,issueDate,tier')) failures.push('raw policy shape');
if (Object.keys(policies[0]).length !== 5) failures.push('raw policy should only carry five raw fields');

if (failures.length > 0) {
  console.error('VERIFY FAILED:', failures.join('; '));
  process.exit(1);
}
console.log('VERIFY OK');

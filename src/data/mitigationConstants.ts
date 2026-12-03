export const MINE_SIZES = [
  { value: 0.5, label: '0.5 km²', waste: 1500000, image: '/mining_1.png' },
  { value: 1.0, label: '1.0 km²', waste: 4500000, image: '/mining_2.png' },
  { value: 2.0, label: '2.0 km²', waste: 9000000, image: '/mining_3.png' },
  { value: 4.0, label: '4.0 km²', waste: 15000000, image: '/mining_4.png' },
  { value: 8.0, label: '8.0 km²', waste: 25000000, image: '/mining_5.png' },
] as const;

export const CAPACITIES = [
  { value: 500000, label: '0.5 Mton/yr', water: 250000 },
  { value: 1500000, label: '1.5 Mton/yr', water: 750000 },
  { value: 3000000, label: '3.0 Mton/yr', water: 1500000 },
  { value: 5000000, label: '5.0 Mton/yr', water: 2500000 },
] as const;

export type MineSize = (typeof MINE_SIZES)[number];
export type Capacity = (typeof CAPACITIES)[number];

export const ALPHA_W = 0.05;
export const ALPHA_S = 0.05;
export const K_W = 0.5;
export const K_S = 0.5;

export const MITIGATION_SPEND_MIN_USD = 300_000;

/**
 * The TIER unit of the budget model — not the slider granularity.
 *
 * One tier is what each step up in mine size or production rate adds to the
 * MANDATORY FLOORS, and the water and waste ceilings are five and six tiers
 * above the floor.
 *
 * Since 24 November 2026 a step up also adds one SCENARIO_POOL_UNIT_USD to the
 * discretionary pool, so a step is worth $2M of obligation plus $1.5M of
 * discretion: $3.5M of budget in all. Two numbers now govern how much money
 * exists in the exercise rather than one, and neither moves.
 *
 * It used to double as the slider's step, which is what beta testers hit: the
 * only water allocations reachable were $0.3M, $2.3M, $4.3M and so on, and a
 * drag to $1M snapped back to $0.3M. A negotiation conducted in $2M jumps is
 * not a negotiation. The two roles are now separate constants.
 */
export const MITIGATION_STEP_USD = 2_000_000;

/**
 * How finely the water and waste sliders move. Eight positions per tier.
 *
 * $250k divides the tier exactly, so every tier-aligned figure — the locked
 * floors, the ceilings — is still reachable precisely, and the figures in
 * between are now reachable too.
 *
 * Until 3 December 2026 the air slider deliberately did NOT use this: it moved
 * in $2M tier steps, because air spend and the facility tier were the same
 * number. Splitting them removed the reason, so air now moves on this grid too,
 * between its tier floor and the $6M ceiling. See AIR_FLOOR_UNIT_USD.
 */
export const MITIGATION_SLIDER_STEP_USD = 250_000;
export const WATER_SPEND_MAX_USD = MITIGATION_SPEND_MIN_USD + 5 * MITIGATION_STEP_USD;
export const WASTE_SPEND_MAX_USD = MITIGATION_SPEND_MIN_USD + 6 * MITIGATION_STEP_USD;
export const AIR_SPEND_MAX_USD = 6_000_000;
export const BASELINE_WATER_WASTE_MITIGATION_USD = MITIGATION_SPEND_MIN_USD * 2;

/* ------------------------------------------------------------------ *
 * Financial assurance for air control
 *
 * Added 24 October 2026. Air control is capital that must then be
 * OPERATED — water, power, reagent, filter media, labour — at roughly
 * 15% of capital a year. Until now the budget charged only the
 * equipment, so a commitment to clean air cost nothing to keep and
 * could not compete with a community benefit.
 *
 * Regulators do not let operators carry that obligation on a promise:
 * they require financial assurance, posted up front and reviewed on a
 * three-to-five-year cycle. Three years is the conservative end, and it
 * is what the budget now charges alongside the equipment.
 *
 * The arithmetic that matters: the supply-chain tier ADDS its air
 * allocation to the budget and the allocation is then spent, so air used
 * to net to exactly zero — the cancellation found in the 23 September
 * trial. With assurance charged on top, every dollar of air control now
 * costs 45 cents of community benefits. At the $6M cap that is $2.7M,
 * roughly one benefit. Air bites without swamping the budget.
 * ------------------------------------------------------------------ */

/** Years of operating cost that must be secured before operating. */
export const AIR_ASSURANCE_YEARS = 3;

/** Annual operating cost as a share of control capital. Mirrors src/model/params.ts. */
export const AIR_OM_FRACTION_OF_CAPITAL = 0.15;

/** Each dollar of air capital costs this much budget, equipment plus assurance. */
export const AIR_BUDGET_MULTIPLIER = 1 + AIR_OM_FRACTION_OF_CAPITAL * AIR_ASSURANCE_YEARS;

/**
 * What a team can still spend on COMMUNITY BENEFITS: the budget less every
 * mitigation commitment, the assurance air control carries, and the siting
 * penalty.
 *
 * Deliberately independent of which benefits are currently selected, so the
 * benefit chart's budget line does not move as a team toggles them.
 *
 * Added 3 December 2026 for defect A1 from the 4 November run, reported as
 * "developer's budget should actually be UNASSIGNED budget ... available after
 * the lock". The chart drew its line at the WHOLE budget: at 4 km2 and 3 Mt/yr
 * the mandatory floors take $10.6M of $20.6M, so the line sat at roughly twice
 * the truth, and every benefit looked affordable when half the money was
 * already committed.
 */
export function benefitBudgetUsd(args: {
  totalBudgetUsd: number;
  allocWaterUsd: number;
  allocWasteUsd: number;
  allocAirUsd: number;
  sitingPenaltyUsd: number;
}): number {
  const { totalBudgetUsd, allocWaterUsd, allocWasteUsd, allocAirUsd, sitingPenaltyUsd } = args;
  return Math.max(
    0,
    totalBudgetUsd - allocWaterUsd - allocWasteUsd - allocAirUsd -
      airAssuranceUsd(allocAirUsd) - sitingPenaltyUsd
  );
}

/** Assurance that must be posted for a given air-control capital spend. */
export function airAssuranceUsd(airAllocUsd: number): number {
  return Math.max(0, airAllocUsd) * AIR_OM_FRACTION_OF_CAPITAL * AIR_ASSURANCE_YEARS;
}

export type AirTierId = 'extraction' | 'refining' | 'processing' | 'advanced_manufacturing';

export const AIR_TIERS: {
  id: AirTierId;
  label: string;
  rangeLabel: string;
  aqiWorst: number;
  statusLabel: string;
  statusColorClass: string;
  budgetAdd: number;
  description: string;
}[] = [
  {
    id: 'extraction',
    label: 'Extraction',
    rangeLabel: '0–51',
    aqiWorst: 0,
    statusLabel: 'Good',
    statusColorClass: 'text-green-700',
    budgetAdd: 0,
    description:
      'Traditional open-pit mining requires heavy blasting and ore crushing. These activities generate massive amounts of mineral dust and fine particulate matter. Combined with constant diesel exhaust from heavy machinery, this process typically creates the highest immediate impact on local air quality.',
  },
  {
    id: 'refining',
    // Display label only. The id stays 'refining' so CSVs exported before
    // 3 December 2026 still parse. Renamed because "site a refinery even
    // though you are not refining" is a contradiction in the label, which is
    // most of why the 4 November room found the requirement surprising (F4).
    label: 'Beneficiation',
    rangeLabel: '51–100',
    aqiWorst: 100,
    statusLabel: 'Moderate',
    statusColorClass: 'text-yellow-700',
    budgetAdd: 2_000_000,
    description:
      'Turning ore or brine into battery-grade lithium chemicals involves high-heat roasting and acid leaching. This stage can release chemical vapors and sulfur dioxide into the atmosphere.',
  },
  {
    id: 'processing',
    label: 'Processing',
    rangeLabel: '101–150',
    aqiWorst: 150,
    statusLabel: 'Unhealthy for Sensitive Groups',
    statusColorClass: 'text-orange-700',
    budgetAdd: 4_000_000,
    description:
      'This stage involves the mixing and coating of chemicals to create battery cathodes and anodes.',
  },
  {
    id: 'advanced_manufacturing',
    label: 'Advanced Manufacturing',
    rangeLabel: '151–200',
    aqiWorst: 200,
    statusLabel: 'Unhealthy',
    statusColorClass: 'text-red-700',
    budgetAdd: 6_000_000,
    description:
      'The final assembly of battery cells happens in dry rooms and clean rooms to prevent contamination.',
  },
];

export const formatNumber = (num: number) =>
  new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(num);

export const formatCurrency = (num: number) =>
  new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD', maximumFractionDigits: 0 }).format(
    num
  );

export const clampMitigationLeverSpend = (
  raw: number,
  maxAffordableUsd: number,
  spendCeilingUsd: number
) => {
  const min = MITIGATION_SPEND_MIN_USD;
  // Quantize to the slider's granularity, not the budget tier, or a drag to
  // $1M snaps back to the floor.
  const step = MITIGATION_SLIDER_STEP_USD;
  const cap = Math.min(Math.max(0, maxAffordableUsd), spendCeilingUsd);
  if (cap < min) return 0;
  const r = Number.isFinite(raw) ? raw : min;
  const t = Math.max(min, Math.min(r, cap));
  const k = Math.round((t - min) / step);
  let out = min + k * step;
  if (out > cap) {
    const kMax = Math.floor((cap - min) / step);
    out = min + Math.max(0, kMax) * step;
  }
  return out;
};

export const finalForAlloc = (params: { baseline: number; min: number; k: number; alloc: number }) => {
  const { baseline, min, k, alloc } = params;
  return min + (baseline - min) * Math.exp(-k * (alloc / 1_000_000));
};

export function waterSpendForCapacityIndex(capacityIdx: number) {
  return MITIGATION_SPEND_MIN_USD + capacityIdx * MITIGATION_STEP_USD;
}

export function wasteSpendForMineIndex(mineIdx: number) {
  return MITIGATION_SPEND_MIN_USD + mineIdx * MITIGATION_STEP_USD;
}

/**
 * One unit of discretionary scale. The smallest ballot counts as ONE unit, not
 * none: index 0 is a 0.5 km2 mine moving 0.5 Mt/yr, which strips land and draws
 * water, so the team must have something to decide with. A ballot position is
 * an ordinal; it is not a quantity of money, and treating it as one left the
 * smallest scenario with a pool of zero until 24 November 2026.
 *
 * $1.5M is a whole multiple of MITIGATION_SLIDER_STEP_USD, so a pool can be
 * spent exactly. $1.4M would strand $150,000 that no lever could absorb.
 */
export const SCENARIO_POOL_UNIT_USD = 1_500_000;

/**
 * Discretionary scale in units, 1-based. This is the ONLY place a ballot
 * position is converted into a count, so the conversion can be found and
 * argued with.
 */
export function scenarioScaleUnits(mineIdx: number, capacityIdx: number) {
  return mineIdx + capacityIdx + 1;
}

/** Discretionary pool: what the team may allocate above the mandatory floors. */
export function scenarioDiscretionaryPoolUsd(mineIdx: number, capacityIdx: number) {
  return scenarioScaleUnits(mineIdx, capacityIdx) * SCENARIO_POOL_UNIT_USD;
}

/**
 * Mandatory water+waste floors at lock. Defined AS the sum of the two lever
 * floors rather than re-derived from the ballot steps, so the budget and the
 * allocations the lock actually sets cannot drift apart. They were two
 * expressions of one quantity, held equal by coincidence of source text.
 */
export function requiredFloorsUsd(mineIdx: number, capacityIdx: number) {
  return waterSpendForCapacityIndex(capacityIdx) + wasteSpendForMineIndex(mineIdx);
}

export function computeTotalBudget(
  mineIdx: number,
  capacityIdx: number,
  airAllocUsd: number
) {
  return (
    requiredFloorsUsd(mineIdx, capacityIdx) +
    scenarioDiscretionaryPoolUsd(mineIdx, capacityIdx) +
    airAllocUsd
  );
}

/**
 * One step of the mandatory air-control FLOOR, by facility tier.
 *
 * Added 3 December 2026. Until today `allocAir` did two unrelated jobs: it was
 * the facility tier's identity AND the air-control capital. The consequence:
 * Extraction carries budgetAdd 0, so choosing it set air spend to zero - at the
 * one configuration where every source is kind 'extraction', shareToDust
 * computes to 1, and the model is set to route the whole air budget to dust.
 * An open-pit mine with no processing plant was the dustiest thing in the model
 * and the only configuration that could not buy a water truck.
 *
 * $1.5M matches SCENARIO_POOL_UNIT_USD and divides by the $250k lever step, so
 * the floors land at $300k / $1.8M / $3.3M / $4.8M: all on the grid, all under
 * AIR_SPEND_MAX_USD, and all affordable at every one of the twenty ballots even
 * at 1.45x for assurance. The obvious $2M step is NOT used - it puts the top
 * tier's floor at $6.3M, above the $6M ceiling.
 */
export const AIR_FLOOR_UNIT_USD = 1_500_000;

export function airTierIndexById(id: AirTierId): number {
  const i = AIR_TIERS.findIndex(t => t.id === id);
  return i < 0 ? 0 : i;
}

/** Mandatory air-control capital for a facility tier, USD. Never zero. */
export function airFloorForTierIndex(tierIdx: number): number {
  return MITIGATION_SPEND_MIN_USD + Math.max(0, tierIdx) * AIR_FLOOR_UNIT_USD;
}

/**
 * Clamp air-control capital to the lever grid, between its tier floor and what
 * the budget can afford. Mirrors clampMitigationLeverSpend; the minimum is the
 * tier's floor rather than one constant.
 *
 * Returns the floor when the budget cannot reach it. That is a refusal the
 * interface has to SAY, not a slider that silently sits still - which is how
 * the dead sliders read to a room on 4 November.
 */
export function clampAirCapitalUsd(
  raw: number,
  floorUsd: number,
  maxAffordableUsd: number
): number {
  const step = MITIGATION_SLIDER_STEP_USD;
  const cap = Math.min(Math.max(0, maxAffordableUsd), AIR_SPEND_MAX_USD);
  if (cap < floorUsd) return floorUsd;
  const t = Math.max(floorUsd, Math.min(Number.isFinite(raw) ? raw : floorUsd, cap));
  const k = Math.round((t - floorUsd) / step);
  const out = floorUsd + k * step;
  if (out > cap) return floorUsd + Math.max(0, Math.floor((cap - floorUsd) / step)) * step;
  return out;
}

export function airTierForBudgetAdd(budgetAdd: number) {
  return AIR_TIERS.find(t => t.budgetAdd === budgetAdd) ?? AIR_TIERS[0];
}

/** Snap to tier steps (0 / 2M / 4M / 6M) and cap by affordable spend. */
/* clampAirSpend was deleted on 3 December 2026. It snapped air spend to the
   tier ladder, which only made sense while air spend WAS the tier. See
   clampAirCapitalUsd. */

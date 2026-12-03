import { computeWaterLedger, computePostClosure } from '../model/index';

/**
 * Benefit IDs. These are what the CSVs carry, so they are a wire format.
 *
 * RENAMED 31 October 2026. Two of them used to be actively misleading: the
 * Advanced Manufacturing Workforce Training benefit had the ID 'research',
 * and the Energy Storage Research Program had the ID 'energy'. That is not a
 * cosmetic problem. ELECTRIFICATION_REQUIRES was written as
 * ['workforce', 'research'] by someone reading the labels, and since there was
 * no benefit called 'workforce' the haul fleet could never be electrified at
 * all - the mechanic was dead for the whole beta and nobody could see it.
 *
 * An ID that does not say what it names is a trap that will be walked into
 * again, so they now say what they name. LEGACY_BENEFIT_IDS below keeps every
 * CSV exported before today readable.
 */
export type CommunityBenefitId =
  | 'park'
  | 'irrigation'
  | 'canoe'
  | 'energy_storage'
  | 'workforce';

/**
 * IDs written by builds before 31 October 2026, mapped to their current names.
 *
 * Normalise anything arriving from a CSV through normalizeBenefitId. Dropping
 * this map would silently turn every beta export into a file whose benefits
 * cost nothing and match nothing, which is worse than failing to load.
 */
export const LEGACY_BENEFIT_IDS: Record<string, CommunityBenefitId> = {
  research: 'workforce',
  energy: 'energy_storage',
};

/** A benefit ID as it is written today, from whatever a file happens to carry. */
export function normalizeBenefitId(raw: string): string {
  const trimmed = raw.trim();
  return LEGACY_BENEFIT_IDS[trimmed] ?? trimmed;
}

export interface CommunityBenefit {
  id: CommunityBenefitId;
  label: string;
  /**
   * Capital cost, charged to the developer's budget once.
   *
   * For every benefit but one this is the whole story. The canoe is the
   * exception: see `deferredLiability` and src/model/postClosure.ts.
   */
  cost: number;
  /**
   * True where the headline price is not the real cost, because the obligation
   * continues after the budget has been spent and after the mine has closed.
   */
  deferredLiability?: boolean;
}

export const COMMUNITY_BENEFITS: CommunityBenefit[] = [
  { id: 'park', label: 'Park/Forestry', cost: 700000 },
  { id: 'irrigation', label: 'Upgrade Irrigation System', cost: 900000 },
  /**
   * REPRICED 24 October 2026, from $2.5M.
   *
   * The galleries are driven anyway as part of mining; what the benefit buys is
   * a portal, a landing, lighting and access works. So it is now the second
   * cheapest thing on the list — cheap to promise, which is the point. Its real
   * cost is deferred and recurring: the backfill not placed, water treatment
   * once the workings rebound, pumping and access in perpetuity, and the
   * liability of leaving voids open beneath a historic town. None of that is
   * charged here, which is exactly how such obligations behave in the world.
   */
  /**
   * BASELINE ONLY. The canoe's charged price scales with mine size — see
   * benefitCostUsd() below — because what the benefit buys is access works
   * along however much gallery has to be made safe and lit. This figure is the
   * price at the smallest size where the benefit can be delivered at all, and
   * it is what a caller gets if it asks for a price without a scenario.
   */
  { id: 'canoe', label: 'Underground Canoe System', cost: 425000, deferredLiability: true },
  { id: 'energy_storage', label: 'Energy Storage Research Program', cost: 3000000 },
  { id: 'workforce', label: 'Advanced Manufacturing Workforce Training', cost: 5000000 },
];

/**
 * Facility tiers that must be SITED before a capability benefit means anything.
 *
 * Added 3 December 2026. Two reports from the 4 November run said the same
 * thing from different directions: extending the supply chain had no visible
 * upside ("some sort of employment metric?"), and a team was "confused on what
 * advanced manufacturing did - it cost more money, actually, because of the
 * distance". Extending the chain raised the budget and the spread penalty and
 * gained nothing, so the rational play was never to extend it.
 *
 * The upside turned out to be already in the model and simply disconnected.
 * The two most valuable benefits a community can ask for are "Advanced
 * Manufacturing Workforce Training" ($5.0M, utility 0.33) and the "Energy
 * Storage Research Program" ($3.0M, 0.27) - which ARE regional capacity, the
 * possibility of working up the chain. Nothing tied them to whether the chain
 * exists, so a community could buy advanced manufacturing workforce training
 * at a mine with no advanced manufacturing.
 *
 * Gating them is a gate, not a new quantity. It gives the chain a computable
 * upside without adding a fourth thing to be traded against hectares, and it
 * makes the chain a JOINT decision: the developer builds it, and only then can
 * the community ask for what it makes possible.
 *
 * Note the coupling this creates. ELECTRIFICATION_REQUIRES both of these, so a
 * locally maintained electric haul fleet now needs the local industry to
 * support it. That is physically true and it was not represented before.
 */
export const BENEFIT_REQUIRES_SITED_CHAIN: Partial<Record<CommunityBenefitId, string[]>> = {
  workforce: ['advanced_manufacturing'],
  energy_storage: ['processing', 'advanced_manufacturing'],
};

/**
 * Whether the chain actually on the map supports this benefit. Mirrors
 * canoeAvailability: a physical precondition, checked before price.
 */
export function chainAvailability(
  benefitId: string,
  sitedFacilityTypes: readonly string[]
): { available: boolean; reason?: string } {
  const id = normalizeBenefitId(benefitId) as CommunityBenefitId;
  const need = BENEFIT_REQUIRES_SITED_CHAIN[id];
  if (!need || need.length === 0) return { available: true };
  if (need.some(t => sitedFacilityTypes.includes(t))) return { available: true };
  const reason =
    id === 'workforce'
      ? 'Advanced Manufacturing Workforce Training needs an advanced manufacturing plant on the map. A region cannot train for an industry it does not host.'
      : 'The Energy Storage Research Program needs processing or advanced manufacturing sited. There is nothing to develop storage chemistry around if the ore leaves as concentrate.';
  return { available: false, reason };
}

export function getCommunityBenefit(id: string): CommunityBenefit | undefined {
  const wanted = normalizeBenefitId(id);
  return COMMUNITY_BENEFITS.find(b => b.id === wanted);
}

/**
 * Whether the underground canoe can physically be delivered at this scenario.
 *
 * The canoe is the only benefit with a physical precondition rather than just a
 * price, and until now nothing enforced it: a team could buy it at any mine
 * size and be charged for something the model says cannot exist.
 *
 * It fails at both ends, for different reasons. Too small a mine leaves too
 * little gallery at the rebound horizon to be a route. Too large a mine leaves
 * the aquifer owing more to its own recovery each year than it receives, so
 * there is no spare recharge to hold the galleries flooded. Created by the
 * harm and destroyed by too much of it.
 *
 * Tested at zero backfill — the best case. Choosing to backfill later destroys
 * the route as well, but that is a separate decision with its own consequence.
 */
export function canoeAvailability(input: {
  mineSizeKm2: number;
  capacityTPerYr: number;
}): { deliverable: boolean; reason: string | null } {
  const water = computeWaterLedger({
    mineSizeKm2: input.mineSizeKm2,
    capacityTPerYr: input.capacityTPerYr,
    waterMitigationSpendUsd: 0,
  });
  const pc = computePostClosure({
    mineSizeKm2: input.mineSizeKm2,
    capacityTPerYr: input.capacityTPerYr,
    storageDepletedM3: water.balance.storageDepletedM3,
    backfillFraction: 0,
  });

  if (pc.canoeVerdict === 'not_enough_water') {
    return {
      deliverable: false,
      reason:
        `At ${input.mineSizeKm2} km² the canoe cannot be delivered, and no amount of money changes ` +
        `that. The galleries would flood within months of closure, but holding them needs about ` +
        `${Math.round(pc.water.reservationM3PerYr / 1000)}k m³ a year of throughflow and the aquifer ` +
        `has none to spare: it owes ${(pc.water.recoveryCallM3PerYr / 1e6).toFixed(1)}M m³ a year ` +
        `against the ${(pc.water.rechargeM3PerYr / 1e6).toFixed(1)}M m³ it receives, just to make ` +
        `good what this mine took. A smaller mine leaves enough water. This one does not.`,
    };
  }
  if (pc.canoeVerdict === 'too_short') {
    return {
      deliverable: false,
      reason:
        `At ${input.mineSizeKm2} km² the workings are too small to leave a navigable route: about ` +
        `${Math.round(pc.navigableLengthM)} m of gallery at the rebound horizon, where a usable ` +
        `route needs 800 m. A larger mine would drive enough gallery.`,
    };
  }
  return { deliverable: true, reason: null };
}

/** Rounding for prices shown to participants: nearest $25,000. */
const roundPrice = (usd: number) => Math.round(usd / 25_000) * 25_000;

/**
 * What a benefit costs at this scenario, in dollars charged once.
 *
 * Every benefit but one is a flat price. The canoe is not: the galleries are
 * driven as part of mining anyway, and what the benefit buys is the access
 * works — portal, landing, lighting, handrail — along however much gallery is
 * navigable. More mine means more gallery means more to make safe.
 *
 * The scaling range is small, because above 4 km2 the canoe cannot be bought
 * at any price (see canoeAvailability). So it runs about $0.43M at 1 km2 to
 * $0.95M at 4 km2 and stops. It stays the cheapest or second cheapest benefit
 * everywhere it can be promised, which is the point of it.
 *
 * Call this rather than reading `.cost` wherever money changes hands.
 */
export function benefitCostUsd(
  id: string,
  scenario?: { mineSizeKm2: number; capacityTPerYr: number } | null,
): number {
  // Normalise first: this is called with IDs straight out of CSV files, and a
  // beta export carries the pre-rename names. Looking up the raw string
  // returned $0 for every benefit in an old file - priced at nothing, in the
  // read-out that tells a developer what they failed to fund.
  const wanted = normalizeBenefitId(id);
  const benefit = COMMUNITY_BENEFITS.find(b => b.id === wanted);
  if (!benefit) return 0;
  if (wanted !== 'canoe' || !scenario) return benefit.cost;

  const water = computeWaterLedger({
    mineSizeKm2: scenario.mineSizeKm2,
    capacityTPerYr: scenario.capacityTPerYr,
    waterMitigationSpendUsd: 0,
  });
  const pc = computePostClosure({
    mineSizeKm2: scenario.mineSizeKm2,
    capacityTPerYr: scenario.capacityTPerYr,
    storageDepletedM3: water.balance.storageDepletedM3,
    backfillFraction: 0,
  });
  return roundPrice(pc.canoeCost.capitalUsd);
}

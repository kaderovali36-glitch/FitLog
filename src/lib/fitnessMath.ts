import type { ActivityLevel, NutritionGoal, Sex } from '../types';

const ROUND_HALF = (val: number): number => Math.round(val * 2) / 2;
const ROUND_ONE = (val: number): number => Math.round(val * 10) / 10;

export function calcEpley(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * (1 + reps / 30);
}

export function calcBrzycki(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  if (reps >= 37) return weight * 2;
  return weight * (36 / (37 - reps));
}

export function calcLombardi(weight: number, reps: number): number {
  if (weight <= 0 || reps <= 0) return 0;
  if (reps === 1) return weight;
  return weight * Math.pow(reps, 0.1);
}

const PERCENT_TABLE_META = [
  { percent: 100, estimatedReps: 1 },
  { percent: 95, estimatedReps: 2 },
  { percent: 90, estimatedReps: 4 },
  { percent: 85, estimatedReps: 6 },
  { percent: 80, estimatedReps: 8 },
  { percent: 75, estimatedReps: 10 },
  { percent: 70, estimatedReps: 12 },
  { percent: 65, estimatedReps: 15 },
  { percent: 60, estimatedReps: 18 },
  { percent: 50, estimatedReps: 25 },
];

export function estimateOneRepMax(weight: number, reps: number) {
  const safeWeight = Math.max(0, weight);
  const safeReps = Math.max(1, Math.min(30, Math.round(reps)));

  const epley = ROUND_ONE(calcEpley(safeWeight, safeReps));
  const brzycki = ROUND_ONE(calcBrzycki(safeWeight, safeReps));
  const lombardi = ROUND_ONE(calcLombardi(safeWeight, safeReps));
  const average = ROUND_ONE((epley + brzycki + lombardi) / 3);

  const table = PERCENT_TABLE_META.map((row) => ({
    percent: row.percent,
    weight: ROUND_HALF((average * row.percent) / 100),
    estimatedReps: row.estimatedReps,
  }));

  return { epley, brzycki, lombardi, average, table };
}

export function calcUsNavyBodyFat(params: {
  sex: Sex;
  heightCm: number;
  neckCm: number;
  waistCm: number;
  hipCm?: number | null;
  weightKg?: number | null;
}) {
  const { sex, heightCm, neckCm, waistCm, hipCm, weightKg } = params;
  if (heightCm <= 0 || neckCm <= 0 || waistCm <= 0) {
    return { error: 'Рост, шея и талия должны быть больше 0' };
  }

  let rawPct: number;
  if (sex === 'male') {
    const diff = waistCm - neckCm;
    if (diff <= 0) {
      return { error: 'Талия должна быть больше обхвата шеи' };
    }
    rawPct =
      495 / (1.0324 - 0.19077 * Math.log10(diff) + 0.15456 * Math.log10(heightCm)) - 450;
  } else {
    if (!hipCm || hipCm <= 0) {
      return { error: 'Для женщин нужен обхват бёдер' };
    }
    const circ = waistCm + hipCm - neckCm;
    if (circ <= 0) {
      return { error: 'Талия + бёдра должны быть больше обхвата шеи' };
    }
    rawPct =
      495 / (1.29579 - 0.35004 * Math.log10(circ) + 0.221 * Math.log10(heightCm)) - 450;
  }

  const bodyFatPct = ROUND_ONE(Math.max(3, Math.min(60, rawPct)));
  let category = 'Норма';
  if (sex === 'male') {
    if (bodyFatPct < 6) category = 'Соревновательный';
    else if (bodyFatPct < 14) category = 'Атлетический';
    else if (bodyFatPct < 18) category = 'Фитнес';
    else if (bodyFatPct < 25) category = 'Норма';
    else category = 'Повышенный';
  } else {
    if (bodyFatPct < 14) category = 'Соревновательный';
    else if (bodyFatPct < 21) category = 'Атлетический';
    else if (bodyFatPct < 25) category = 'Фитнес';
    else if (bodyFatPct < 32) category = 'Норма';
    else category = 'Повышенный';
  }

  const fatMassKg =
    weightKg && weightKg > 0 ? ROUND_ONE((weightKg * bodyFatPct) / 100) : null;
  const leanMassKg =
    weightKg && weightKg > 0 && fatMassKg !== null ? ROUND_ONE(weightKg - fatMassKg) : null;

  return { bodyFatPct, category, fatMassKg, leanMassKg, error: null };
}

const ACTIVITY_FACTORS: Record<ActivityLevel, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.55,
  active: 1.725,
  athlete: 1.9,
};

const GOAL_FACTORS: Record<NutritionGoal, number> = {
  cut_aggressive: 0.8,
  cut: 0.85,
  maintain: 1.0,
  lean_bulk: 1.1,
  bulk: 1.15,
};

export function calcMacros(params: {
  sex: Sex;
  age: number;
  weightKg: number;
  heightCm: number;
  activity: ActivityLevel;
  goal: NutritionGoal;
  bodyFatPct?: number | null;
}) {
  const { sex, age, weightKg, heightCm, activity, goal, bodyFatPct } = params;
  const useKatch = typeof bodyFatPct === 'number' && bodyFatPct >= 4 && bodyFatPct <= 55;

  let bmr: number;
  let formula: 'katch_mcardle' | 'mifflin_st_jeor';

  if (useKatch) {
    const lbm = weightKg * (1 - bodyFatPct! / 100);
    bmr = 370 + 21.6 * lbm;
    formula = 'katch_mcardle';
  } else {
    bmr = 10 * weightKg + 6.25 * heightCm - 5 * age + (sex === 'male' ? 5 : -161);
    formula = 'mifflin_st_jeor';
  }

  const tdee = bmr * ACTIVITY_FACTORS[activity];
  const targetCalories = Math.max(1200, Math.round(tdee * GOAL_FACTORS[goal]));

  const proteinPerKg =
    goal === 'cut_aggressive' || goal === 'cut' ? 2.1 : goal === 'maintain' ? 1.9 : 1.8;
  const refWeight = useKatch
    ? Math.min(weightKg, weightKg * (1 - bodyFatPct! / 100) * 1.18)
    : weightKg;

  const proteinG = Math.round(refWeight * proteinPerKg);
  const fatG = Math.max(Math.round(refWeight * 0.8), Math.round((targetCalories * 0.25) / 9));
  const usedCalories = proteinG * 4 + fatG * 9;
  const carbsG = Math.max(50, Math.round((targetCalories - usedCalories) / 4));

  return {
    formula,
    bmr: Math.round(bmr),
    tdee: Math.round(tdee),
    targetCalories,
    proteinG,
    fatG,
    carbsG,
  };
}

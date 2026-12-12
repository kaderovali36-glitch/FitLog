export type Sex = 'male' | 'female';
export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'active' | 'athlete';
export type NutritionGoal = 'cut_aggressive' | 'cut' | 'maintain' | 'lean_bulk' | 'bulk';

export interface UserProfile {
  telegramId: number;
  username: string | null;
  firstName: string;
  sex: Sex;
  age: number;
  heightCm: number;
  activityLevel: ActivityLevel;
  nutritionGoal: NutritionGoal;
  targetCalories: number | null;
  targetProtein: number | null;
  targetFat: number | null;
  targetCarbs: number | null;
}

export interface ProgressionSuggestion {
  suggestedWeight: number;
  suggestedReps: number;
  hint: string;
}

export interface LastPerformance {
  workoutDate: string;
  workingSets: Array<{ weightKg: number; reps: number }>;
  bestWeight: number;
  bestRepsAtTop: number;
  estimated1RM: number;
  prWeight: number;
  pr1RM: number;
  progression: ProgressionSuggestion | null;
}

export interface ExerciseItem {
  id: number;
  userId: number | null;
  name: string;
  muscleGroup: string;
  equipment: string;
  isBigThree: 'bench' | 'squat' | 'deadlift' | null;
  defaultIncrementKg: number;
  lastPerformance: LastPerformance | null;
}

export interface TemplateExerciseRow {
  id: number;
  exerciseId: number;
  name: string;
  muscleGroup: string;
  equipment: string;
  sortOrder: number;
  targetSets: number;
  repMin: number;
  repMax: number;
  lastPerformance: LastPerformance | null;
}

export interface TemplateItem {
  id: number;
  name: string;
  description: string;
  exercises: TemplateExerciseRow[];
}

export interface WorkoutSetItem {
  id: number;
  workoutExerciseId: number;
  setNumber: number;
  setType: 'warmup' | 'working' | 'failure';
  weightKg: number;
  reps: number;
  rpe: number | null;
  completed: boolean;
}

export interface WorkoutExerciseDetail {
  id: number;
  workoutId: number;
  exerciseId: number;
  name: string;
  muscleGroup: string;
  equipment: string;
  isBigThree: 'bench' | 'squat' | 'deadlift' | null;
  defaultIncrementKg: number;
  sortOrder: number;
  notes: string;
  repMin: number;
  repMax: number;
  lastPerformance: LastPerformance | null;
  sets: WorkoutSetItem[];
}

export interface WorkoutDetail {
  id: number;
  userId: number;
  templateId: number | null;
  title: string;
  startedAt: string;
  finishedAt: string | null;
  notes: string;
  status: 'active' | 'completed';
  tonnageKg: number;
  completedSets: number;
  exercises: WorkoutExerciseDetail[];
}

export interface FinishWorkoutResult {
  workout: WorkoutDetail;
  newRecords: Array<{
    exerciseName: string;
    weightKg: number;
    reps: number;
    estimated1RM: number;
  }>;
}

export interface ExerciseProgressPoint {
  date: string;
  workoutTitle: string;
  bestWeight: number;
  avgWorkingWeight: number;
  estimated1RM: number;
  tonnage: number;
  setsSummary: string;
}

export interface AnalyticsOverview {
  totalWorkouts: number;
  workoutsLast30d: number;
  totalTonnageKg: number;
  totalSets: number;
  bigThree: {
    bench: { bestWeight: number; bestReps: number; estimated1RM: number } | null;
    squat: { bestWeight: number; bestReps: number; estimated1RM: number } | null;
    deadlift: { bestWeight: number; bestReps: number; estimated1RM: number } | null;
    totalEstimated1RM: number;
  };
  muscleBreakdown: Array<{ muscleGroup: string; sets: number; tonnageKg: number }>;
  weeklyTonnage: Array<{ weekLabel: string; tonnageKg: number; workouts: number }>;
}

export interface BodyMeasurement {
  id: number;
  measuredAt: string;
  weightKg: number | null;
  bodyFatPct: number | null;
  neckCm: number | null;
  waistCm: number | null;
  hipCm: number | null;
  chestCm: number | null;
  shoulderCm?: number | null;
  bicepCm: number | null;
  thighCm: number | null;
  note: string;
}

export interface ReminderSettings {
  enabled: boolean;
  days: number[];
  timeHhmm: string;
  timezoneOffsetMin: number;
}

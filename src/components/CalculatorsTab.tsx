import { useMemo, useState } from 'react';
import { Calculator, Check, Flame, Scale } from 'lucide-react';
import { api } from '../lib/api';
import { calcMacros, calcUsNavyBodyFat, estimateOneRepMax } from '../lib/fitnessMath';
import { hapticNotify } from '../lib/telegram';
import type {
  ActivityLevel,
  AnalyticsOverview,
  BodyMeasurement,
  NutritionGoal,
  Sex,
  UserProfile,
} from '../types';

interface CalculatorsTabProps {
  profile: UserProfile;
  overview: AnalyticsOverview | null;
  measurements: BodyMeasurement[];
  onProfileUpdated: (p: UserProfile) => void;
}

type CalcMode = '1rm' | 'barbell' | 'macros';

export function CalculatorsTab({
  profile,
  overview,
  measurements,
  onProfileUpdated,
}: CalculatorsTabProps) {
  const [mode, setMode] = useState<CalcMode>('1rm');
  const [toast, setToast] = useState<string | null>(null);

  const showToast = (msg: string) => {
    setToast(msg);
    setTimeout(() => setToast(null), 2600);
  };

  // --- 1ПМ ---
  const [liftType, setLiftType] = useState<'bench' | 'squat' | 'deadlift' | 'custom'>('bench');
  const [rmWeight, setRmWeight] = useState('80');
  const [rmReps, setRmReps] = useState('6');

  const oneRm = useMemo(() => estimateOneRepMax(Number(rmWeight) || 0, Number(rmReps) || 0), [rmWeight, rmReps]);

  const applyLiftFromDiary = (kind: 'bench' | 'squat' | 'deadlift') => {
    setLiftType(kind);
    const stat = overview?.bigThree?.[kind];
    if (stat) {
      setRmWeight(String(stat.bestWeight));
      setRmReps(String(stat.bestReps));
      showToast('Подставлено из твоего лучшего подхода в дневнике');
    } else {
      showToast('По этому упражнению пока нет записей в дневнике');
    }
  };

  const latestWeight = measurements.find((m) => m.weightKg !== null)?.weightKg ?? 78;
  const latestFat = measurements.map((m) => {
    if (m.bodyFatPct !== null) return m.bodyFatPct;
    if (m.waistCm === null || m.neckCm === null || (profile.sex === 'female' && m.hipCm === null)) return null;
    const estimate = calcUsNavyBodyFat({ sex: profile.sex, heightCm: profile.heightCm, neckCm: m.neckCm, waistCm: m.waistCm, hipCm: m.hipCm, weightKg: m.weightKg });
    return 'bodyFatPct' in estimate ? estimate.bodyFatPct : null;
  }).find((value) => value !== null) ?? null;

  // --- КБЖУ ---
  const [mSex, setMSex] = useState<Sex>(profile.sex);
  const [mAge, setMAge] = useState(String(profile.age || 25));
  const [mWeight, setMWeight] = useState(String(latestWeight));
  const [mHeight, setMHeight] = useState(String(profile.heightCm || 178));
  const [mBodyFat, setMBodyFat] = useState<string>(
    latestFat !== null ? String(latestFat) : ''
  );
  const [mActivity, setMActivity] = useState<ActivityLevel>(profile.activityLevel);
  const [mGoal, setMGoal] = useState<NutritionGoal>(profile.nutritionGoal);
  const [savingMacros, setSavingMacros] = useState(false);
  const [barWeight, setBarWeight] = useState('20');
  const [platesKgPerSide, setPlatesKgPerSide] = useState('');
  const [platesLbPerSide, setPlatesLbPerSide] = useState('');
  const totalBarKg = (Number(barWeight) || 0) + 2 * ((Number(platesKgPerSide) || 0) + (Number(platesLbPerSide) || 0) * 0.45359237);

  const macroResult = useMemo(
    () =>
      calcMacros({
        sex: mSex,
        age: Math.max(12, Number(mAge) || 25),
        weightKg: Math.max(30, Number(mWeight) || 70),
        heightCm: Math.max(100, Number(mHeight) || 175),
        activity: mActivity,
        goal: mGoal,
        bodyFatPct: mBodyFat ? Number(mBodyFat) : null,
      }),
    [mSex, mAge, mWeight, mHeight, mBodyFat, mActivity, mGoal]
  );

  const saveMacrosToProfile = async () => {
    setSavingMacros(true);
    try {
      const updated = await api.updateProfile({
        sex: mSex,
        age: Number(mAge) || 25,
        heightCm: Number(mHeight) || 178,
        activityLevel: mActivity,
        nutritionGoal: mGoal,
        targetCalories: macroResult.targetCalories,
        targetProtein: macroResult.proteinG,
        targetFat: macroResult.fatG,
        targetCarbs: macroResult.carbsG,
      });
      onProfileUpdated(updated);
      hapticNotify('success');
      showToast('Цель КБЖУ сохранена в профиль');
    } catch (e) {
      showToast(e instanceof Error ? e.message : 'Ошибка сохранения');
    } finally {
      setSavingMacros(false);
    }
  };

  const totalMacroKcal =
    macroResult.proteinG * 4 + macroResult.fatG * 9 + macroResult.carbsG * 4 || 1;
  const pPct = Math.round(((macroResult.proteinG * 4) / totalMacroKcal) * 100);
  const fPct = Math.round(((macroResult.fatG * 9) / totalMacroKcal) * 100);
  const cPct = Math.max(0, 100 - pPct - fPct);

  return (
    <div className="space-y-4 pb-6">
      {toast && (
        <div className="fixed left-4 right-4 top-3 z-50 rounded-xl bg-emerald-600 px-4 py-2.5 text-center text-xs font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Переключатель калькуляторов */}
      <div className="grid grid-cols-3 gap-1.5 rounded-2xl bg-tg-secondary p-1.5">
        <button
          onClick={() => setMode('1rm')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            mode === '1rm' ? 'bg-tg-button text-tg-buttonText' : 'text-tg-hint'
          }`}
        >
          <Calculator className="h-3.5 w-3.5" />
          1ПМ
        </button>
        <button
          onClick={() => setMode('barbell')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${mode === 'barbell' ? 'bg-tg-button text-tg-buttonText' : 'text-tg-hint'}`}
        >
          <Scale className="h-3.5 w-3.5" />
          Штанга
        </button>
        <button
          onClick={() => setMode('macros')}
          className={`flex items-center justify-center gap-1.5 rounded-xl py-2 text-xs font-semibold transition ${
            mode === 'macros' ? 'bg-tg-button text-tg-buttonText' : 'text-tg-hint'
          }`}
        >
          <Flame className="h-3.5 w-3.5" />
          КБЖУ
        </button>
      </div>

      {mode === 'barbell' && (
        <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
          <h2 className="text-sm font-bold">Калькулятор веса штанги</h2>
          <p className="text-[11px] text-tg-hint">Укажи вес блинов на одну сторону. Итог посчитается с блинами с обеих сторон.</p>
          <label className="block text-[11px] text-tg-hint">Вес пустого грифа (кг)
            <input type="number" inputMode="decimal" step="0.5" value={barWeight} onChange={(e) => setBarWeight(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm font-semibold text-tg-text outline-none focus:border-tg-button" />
          </label>
          <label className="block text-[11px] text-tg-hint">Блины на сторону (кг)
            <input type="number" inputMode="decimal" step="0.5" placeholder="0" value={platesKgPerSide} onChange={(e) => setPlatesKgPerSide(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm font-semibold text-tg-text outline-none focus:border-tg-button" />
          </label>
          <label className="block text-[11px] text-tg-hint">Блины на сторону (lb)
            <input type="number" inputMode="decimal" step="0.5" placeholder="0" value={platesLbPerSide} onChange={(e) => setPlatesLbPerSide(e.target.value)} className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-sm font-semibold text-tg-text outline-none focus:border-tg-button" />
          </label>
          <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3 text-center">
            <div className="text-xs text-tg-hint">Общий вес</div>
            <div className="text-2xl font-extrabold text-emerald-400">{Math.round(totalBarKg * 100) / 100} кг</div>
          </div>
        </div>
      )}

      {/* 1. КАЛЬКУЛЯТОР 1ПМ */}
      {mode === '1rm' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h2 className="text-sm font-bold">Калькулятор 1ПМ (Одноповторный максимум)</h2>
            </div>

            <div className="grid grid-cols-4 gap-1.5">
              {(
                [
                  { id: 'bench', label: 'Жим' },
                  { id: 'squat', label: 'Присед' },
                  { id: 'deadlift', label: 'Становая' },
                  { id: 'custom', label: 'Свой' },
                ] as const
              ).map((item) => (
                <button
                  key={item.id}
                  onClick={() => {
                    if (item.id === 'custom') setLiftType('custom');
                    else applyLiftFromDiary(item.id);
                  }}
                  className={`rounded-xl border px-2 py-2 text-xs font-medium transition ${
                    liftType === item.id
                      ? 'border-tg-button bg-tg-button/20 text-tg-link'
                      : 'border-white/10 bg-black/20 text-tg-hint'
                  }`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] text-tg-hint">Рабочий вес (кг)</span>
                <input
                  type="number"
                  step="0.5"
                  value={rmWeight}
                  onChange={(e) => setRmWeight(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-base font-bold outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Повторения (1–30)</span>
                <input
                  type="number"
                  min={1}
                  max={30}
                  value={rmReps}
                  onChange={(e) => setRmReps(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2.5 text-base font-bold outline-none focus:border-tg-button"
                />
              </label>
            </div>

            {/* Результат 1ПМ */}
            <div className="rounded-xl bg-gradient-to-r from-blue-600/20 to-indigo-600/20 border border-blue-500/30 p-3.5">
              <div className="flex items-baseline justify-between">
                <span className="text-xs text-tg-hint">Расчётный 1ПМ (среднее):</span>
                <span className="text-2xl font-extrabold text-tg-link">{oneRm.average} кг</span>
              </div>
              <div className="mt-2 grid grid-cols-3 gap-2 border-t border-white/10 pt-2 text-center text-[11px]">
                <div>
                  <div className="text-tg-hint">Эпли</div>
                  <div className="font-semibold">{oneRm.epley} кг</div>
                </div>
                <div>
                  <div className="text-tg-hint">Бжицки</div>
                  <div className="font-semibold">{oneRm.brzycki} кг</div>
                </div>
                <div>
                  <div className="text-tg-hint">Ломбарди</div>
                  <div className="font-semibold">{oneRm.lombardi} кг</div>
                </div>
              </div>
            </div>
          </div>

          {/* Таблица процентов */}
          <div className="rounded-2xl bg-tg-secondary p-4">
            <h3 className="mb-2.5 text-xs font-semibold uppercase tracking-wide text-tg-hint">
              Таблица рабочих весов от 1ПМ
            </h3>
            <div className="divide-y divide-white/5 text-xs">
              <div className="grid grid-cols-3 pb-1.5 text-[11px] font-medium text-tg-hint">
                <span>% от 1ПМ</span>
                <span className="text-center">Вес</span>
                <span className="text-right">Повторений ~</span>
              </div>
              {oneRm.table.map((row) => (
                <div key={row.percent} className="grid grid-cols-3 py-2 items-center">
                  <span className="font-semibold text-tg-link">{row.percent}%</span>
                  <span className="text-center font-bold">{row.weight} кг</span>
                  <span className="text-right text-tg-hint">{row.estimatedReps} повт.</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* 3. КАЛЬКУЛЯТОР КБЖУ */}
      {mode === 'macros' && (
        <div className="space-y-3">
          <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
            <h2 className="text-sm font-bold">Калькулятор рекомендованного КБЖУ</h2>

            <div className="grid grid-cols-2 gap-2">
              <button
                onClick={() => setMSex('male')}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  mSex === 'male'
                    ? 'border-tg-button bg-tg-button/20 text-tg-link'
                    : 'border-white/10 bg-black/20 text-tg-hint'
                }`}
              >
                Мужчина
              </button>
              <button
                onClick={() => setMSex('female')}
                className={`rounded-xl border py-2 text-xs font-semibold ${
                  mSex === 'female'
                    ? 'border-tg-button bg-tg-button/20 text-tg-link'
                    : 'border-white/10 bg-black/20 text-tg-hint'
                }`}
              >
                Женщина
              </button>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <label className="block">
                <span className="text-[11px] text-tg-hint">Возраст</span>
                <input
                  type="number"
                  value={mAge}
                  onChange={(e) => setMAge(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm font-semibold outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Вес (кг)</span>
                <input
                  type="number"
                  step="0.1"
                  value={mWeight}
                  onChange={(e) => setMWeight(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm font-semibold outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Рост (см)</span>
                <input
                  type="number"
                  value={mHeight}
                  onChange={(e) => setMHeight(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm font-semibold outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">% жира (необяз.)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="Если знаешь"
                  value={mBodyFat}
                  onChange={(e) => setMBodyFat(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-white/10 bg-black/25 px-3 py-2 text-sm font-semibold outline-none focus:border-tg-button"
                />
              </label>
            </div>

            <label className="block">
              <span className="text-[11px] text-tg-hint">Уровень активности</span>
              <select
                value={mActivity}
                onChange={(e) => setMActivity(e.target.value as ActivityLevel)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs font-medium outline-none focus:border-tg-button"
              >
                <option value="sedentary">Минимальная (офис, без спорта)</option>
                <option value="light">Лёгкая (1–3 тренировки/нед)</option>
                <option value="moderate">Средняя (3–5 тренировок/нед)</option>
                <option value="active">Высокая (6–7 тренировок/нед)</option>
                <option value="athlete">Очень высокая (2 раза/день, физ. труд)</option>
              </select>
            </label>

            <label className="block">
              <span className="text-[11px] text-tg-hint">Цель</span>
              <select
                value={mGoal}
                onChange={(e) => setMGoal(e.target.value as NutritionGoal)}
                className="mt-1 w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs font-medium outline-none focus:border-tg-button"
              >
                <option value="cut_aggressive">Активная сушка (−20%)</option>
                <option value="cut">Плавное похудение (−15%)</option>
                <option value="maintain">Поддержание / рекомпозиция (0%)</option>
                <option value="lean_bulk">Качественный набор (+10%)</option>
                <option value="bulk">Массонабор (+15%)</option>
              </select>
            </label>

            {/* Результат КБЖУ */}
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 space-y-2.5">
              <div className="flex items-baseline justify-between">
                <div>
                  <div className="text-xs text-tg-hint">Рекомендовано в день</div>
                  <div className="text-[10px] text-tg-hint">
                    Формула:{' '}
                    {macroResult.formula === 'katch_mcardle'
                      ? 'Кэтч-МакАрдл (по сухой массе)'
                      : 'Миффлин-Сан Жеор'}
                  </div>
                </div>
                <div className="text-2xl font-extrabold text-amber-400">
                  {macroResult.targetCalories} ккал
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-center">
                <div className="rounded-xl bg-black/25 p-2">
                  <div className="text-[11px] text-blue-300">Белки</div>
                  <div className="text-base font-bold">{macroResult.proteinG} г</div>
                  <div className="text-[10px] text-tg-hint">{pPct}%</div>
                </div>
                <div className="rounded-xl bg-black/25 p-2">
                  <div className="text-[11px] text-amber-300">Жиры</div>
                  <div className="text-base font-bold">{macroResult.fatG} г</div>
                  <div className="text-[10px] text-tg-hint">{fPct}%</div>
                </div>
                <div className="rounded-xl bg-black/25 p-2">
                  <div className="text-[11px] text-emerald-300">Углеводы</div>
                  <div className="text-base font-bold">{macroResult.carbsG} г</div>
                  <div className="text-[10px] text-tg-hint">{cPct}%</div>
                </div>
              </div>

              <div className="flex h-2 overflow-hidden rounded-full bg-black/30">
                <div style={{ width: `${pPct}%` }} className="bg-blue-500" />
                <div style={{ width: `${fPct}%` }} className="bg-amber-400" />
                <div style={{ width: `${cPct}%` }} className="bg-emerald-500" />
              </div>

              <div className="flex justify-between text-[11px] text-tg-hint">
                <span>Базовый обмен (BMR): {macroResult.bmr} ккал</span>
                <span>Поддержание (TDEE): {macroResult.tdee} ккал</span>
              </div>
            </div>

            <button
              disabled={savingMacros}
              onClick={saveMacrosToProfile}
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-tg-button py-2.5 text-xs font-semibold text-tg-buttonText disabled:opacity-40"
            >
              <Check className="h-4 w-4" />
              {savingMacros ? 'Сохраняем...' : 'Сохранить цель КБЖУ в профиль'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}

import { useState } from 'react';
import { Bell, Plus, Ruler, Trash2 } from 'lucide-react';
import { api } from '../lib/api';
import { syncWorkoutReminders } from '../lib/localNotifications';
import { calcUsNavyBodyFat } from '../lib/fitnessMath';
import { hapticNotify } from '../lib/telegram';
import type { BodyMeasurement, ReminderSettings, UserProfile } from '../types';
import { LineChart, type ChartPoint } from './LineChart';

interface BodyTabProps {
  profile: UserProfile;
  measurements: BodyMeasurement[];
  reminders: ReminderSettings;
  onMeasurementAdded: (m: BodyMeasurement) => void;
  onMeasurementDeleted: (id: number) => void;
  onRemindersUpdated: (r: ReminderSettings) => void;
}

const WEEKDAYS = [
  { id: 1, label: 'Пн' },
  { id: 2, label: 'Вт' },
  { id: 3, label: 'Ср' },
  { id: 4, label: 'Чт' },
  { id: 5, label: 'Пт' },
  { id: 6, label: 'Сб' },
  { id: 0, label: 'Вс' },
];

export function BodyTab({
  profile,
  measurements,
  reminders,
  onMeasurementAdded,
  onMeasurementDeleted,
  onRemindersUpdated,
}: BodyTabProps) {
  const [chartMetric, setChartMetric] = useState<'weight' | 'fat'>('weight');
  const [showForm, setShowForm] = useState(false);

  const [weightKg, setWeightKg] = useState('');
  const [waistCm, setWaistCm] = useState('');
  const [neckCm, setNeckCm] = useState('');
  const [hipCm, setHipCm] = useState('');
  const [chestCm, setChestCm] = useState('');
  const [shoulderCm, setShoulderCm] = useState('');
  const [bicepCm, setBicepCm] = useState('');
  const [thighCm, setThighCm] = useState('');
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const weightEntries = measurements.filter((m) => m.weightKg !== null);
  const latestWeight = weightEntries[0]?.weightKg ?? null;
  const prevWeight = weightEntries[1]?.weightKg ?? null;
  const weightDelta =
    latestWeight !== null && prevWeight !== null
      ? Math.round((latestWeight - prevWeight) * 10) / 10
      : null;

  const estimateFat = (m: BodyMeasurement) => {
    if (m.bodyFatPct !== null) return m.bodyFatPct;
    if (m.waistCm === null || m.neckCm === null || (profile.sex === 'female' && m.hipCm === null)) return null;
    const result = calcUsNavyBodyFat({ sex: profile.sex, heightCm: profile.heightCm, neckCm: m.neckCm, waistCm: m.waistCm, hipCm: m.hipCm, weightKg: m.weightKg });
    return 'bodyFatPct' in result ? result.bodyFatPct : null;
  };
  const latestFat = measurements.map(estimateFat).find((value) => value !== null) ?? null;
  const latestRatioMeasurement = measurements.find((m) => m.waistCm !== null && m.shoulderCm != null && m.shoulderCm > 0);
  const waistShoulderRatio = latestRatioMeasurement
    ? Math.round((latestRatioMeasurement.waistCm! / latestRatioMeasurement.shoulderCm!) * 100) / 100
    : null;

  const chartPoints: ChartPoint[] = measurements
    .slice()
    .reverse()
    .filter((m) => (chartMetric === 'weight' ? m.weightKg !== null : estimateFat(m) !== null))
    .map((m) => ({
      label: m.measuredAt.slice(5, 10),
      value: chartMetric === 'weight' ? m.weightKg! : estimateFat(m)!,
      detail: m.note || undefined,
    }));

  const submitMeasurement = async () => {
    const num = (s: string) => (s.trim() ? Number(s) : null);
    if (!weightKg && !waistCm && !neckCm && !chestCm && !bicepCm && !shoulderCm) return;
    setSaving(true);
    try {
      const created = await api.addMeasurement({
        weightKg: num(weightKg),
        waistCm: num(waistCm),
        neckCm: num(neckCm),
        hipCm: num(hipCm),
        chestCm: num(chestCm),
        shoulderCm: num(shoulderCm),
        bicepCm: num(bicepCm),
        thighCm: num(thighCm),
        note,
      });
      onMeasurementAdded(created);
      hapticNotify('success');
      setShowForm(false);
      setWeightKg('');
      setWaistCm('');
      setNeckCm('');
      setHipCm('');
      setChestCm('');
      setShoulderCm('');
      setBicepCm('');
      setThighCm('');
      setNote('');
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (id: number) => {
    await api.deleteMeasurement(id);
    onMeasurementDeleted(id);
  };

  const toggleReminderEnabled = async () => {
    const tzOffsetMin = -new Date().getTimezoneOffset();
    const updated = await api.updateReminders({
      enabled: !reminders.enabled,
      timezoneOffsetMin: tzOffsetMin,
    });
    onRemindersUpdated(updated);
    if (updated.enabled && !(await syncWorkoutReminders(updated))) {
      window.alert('Разреши уведомления FitLog в настройках телефона, чтобы получать напоминания.');
    } else if (!updated.enabled) {
      await syncWorkoutReminders(updated);
    }
    hapticNotify('success');
  };

  const toggleDay = async (dayId: number) => {
    const exists = reminders.days.includes(dayId);
    const nextDays = exists
      ? reminders.days.filter((d) => d !== dayId)
      : [...reminders.days, dayId];
    const updated = await api.updateReminders({
      days: nextDays,
      timezoneOffsetMin: -new Date().getTimezoneOffset(),
    });
    onRemindersUpdated(updated);
    if (updated.enabled) await syncWorkoutReminders(updated);
  };

  const changeTime = async (timeHhmm: string) => {
    const updated = await api.updateReminders({
      timeHhmm,
      timezoneOffsetMin: -new Date().getTimezoneOffset(),
    });
    onRemindersUpdated(updated);
    if (updated.enabled) await syncWorkoutReminders(updated);
  };

  return (
    <div className="space-y-4 pb-6">
      {/* Текущие метрики тела */}
      <div className="grid grid-cols-2 gap-2">
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">Вес тела</div>
          <div className="mt-1 text-lg font-extrabold">
            {latestWeight !== null ? `${latestWeight} кг` : '—'}
          </div>
          {weightDelta !== null && (
            <div
              className={`text-[10px] font-medium ${
                weightDelta <= 0 ? 'text-emerald-400' : 'text-amber-400'
              }`}
            >
              {weightDelta > 0 ? `+${weightDelta}` : weightDelta} кг
            </div>
          )}
        </div>
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">% жира</div>
          <div className="mt-1 text-lg font-extrabold">
            {latestFat !== null ? `${latestFat}%` : '—'}
          </div>
          <div className="text-[10px] text-tg-hint">{latestFat !== null ? 'расчёт по замерам' : 'нужны замеры'}</div>
        </div>
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">Талия / плечи</div>
          <div className="mt-1 text-lg font-extrabold">{waistShoulderRatio !== null ? waistShoulderRatio.toFixed(2) : '—'}</div>
          <div className="text-[10px] text-tg-hint">отношение обхватов</div>
        </div>
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">Цель КБЖУ</div>
          <div className="mt-1 text-lg font-extrabold">
            {profile.targetCalories ? `${profile.targetCalories}` : '—'}
          </div>
          <div className="text-[10px] text-tg-hint">
            {profile.targetProtein
              ? `${profile.targetProtein}/${profile.targetFat}/${profile.targetCarbs}`
              : 'ккал/день'}
          </div>
        </div>
      </div>

      {/* График веса / % жира */}
      <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Динамика тела</h2>
          <div className="flex rounded-xl bg-black/25 p-1 text-[11px]">
            <button
              onClick={() => setChartMetric('weight')}
              className={`rounded-lg px-2.5 py-1 font-semibold ${
                chartMetric === 'weight' ? 'bg-tg-button text-tg-buttonText' : 'text-tg-hint'
              }`}
            >
              Вес (кг)
            </button>
            <button
              onClick={() => setChartMetric('fat')}
              className={`rounded-lg px-2.5 py-1 font-semibold ${
                chartMetric === 'fat' ? 'bg-tg-button text-tg-buttonText' : 'text-tg-hint'
              }`}
            >
              % Жира
            </button>
          </div>
        </div>

        <LineChart
          points={chartPoints}
          unit={chartMetric === 'weight' ? 'кг' : '%'}
          accentColor={chartMetric === 'weight' ? '#10b981' : '#f59e0b'}
          height={165}
        />
      </div>

      {/* Добавление замера */}
      <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Ruler className="h-4 w-4 text-tg-link" />
            <h2 className="text-sm font-bold">Журнал замеров</h2>
          </div>
          <button
            onClick={() => setShowForm((v) => !v)}
            className="flex items-center gap-1 rounded-xl bg-tg-button px-3 py-1.5 text-xs font-semibold text-tg-buttonText"
          >
            <Plus className="h-3.5 w-3.5" />
            {showForm ? 'Скрыть' : 'Добавить'}
          </button>
        </div>

        {showForm && (
          <div className="space-y-3 rounded-xl bg-black/25 p-3">
            <div className="grid grid-cols-2 gap-2.5">
              <label className="block">
                <span className="text-[11px] text-tg-hint">Вес (кг)</span>
                <input
                  type="number"
                  step="0.1"
                  placeholder="78.5"
                  value={weightKg}
                  onChange={(e) => setWeightKg(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Талия (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="82"
                  value={waistCm}
                  onChange={(e) => setWaistCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Шея (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="38"
                  value={neckCm}
                  onChange={(e) => setNeckCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Грудь (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="102"
                  value={chestCm}
                  onChange={(e) => setChestCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Плечи (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="115"
                  value={shoulderCm}
                  onChange={(e) => setShoulderCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Бицепс (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="37"
                  value={bicepCm}
                  onChange={(e) => setBicepCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Бёдра (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="96"
                  value={hipCm}
                  onChange={(e) => setHipCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
              <label className="block">
                <span className="text-[11px] text-tg-hint">Квадрицепс (см)</span>
                <input
                  type="number"
                  step="0.5"
                  placeholder="58"
                  value={thighCm}
                  onChange={(e) => setThighCm(e.target.value)}
                  className="mt-1 w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
                />
              </label>
            </div>
            <input
              type="text"
              placeholder="Заметка (напр. утром натощак)"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full rounded-lg border border-white/10 bg-black/30 px-2.5 py-2 text-xs outline-none focus:border-tg-button"
            />
            <button
              disabled={saving}
              onClick={submitMeasurement}
              className="w-full rounded-xl bg-emerald-600 py-2.5 text-xs font-semibold text-white"
            >
              {saving ? 'Сохраняем...' : 'Сохранить замер'}
            </button>
          </div>
        )}

        {measurements.length === 0 ? (
          <div className="text-center text-xs text-tg-hint py-4">
              Пока нет замеров. Нажми «Добавить», чтобы начать журнал и расчёты.
          </div>
        ) : (
          <div className="space-y-2">
            {measurements.slice(0, 12).map((m) => (
              <div
                key={m.id}
                className="flex items-start justify-between rounded-xl bg-black/20 p-3 text-xs"
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold">
                      {m.measuredAt.slice(0, 10)}
                    </span>
                    {m.weightKg !== null && (
                      <span className="rounded bg-emerald-500/15 px-1.5 py-0.5 font-bold text-emerald-300">
                        {m.weightKg} кг
                      </span>
                    )}
                    {estimateFat(m) !== null && (
                      <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-bold text-amber-300">
                        {estimateFat(m)}% жира
                      </span>
                    )}
                  </div>
                  <div className="flex flex-wrap gap-x-3 gap-y-0.5 text-[11px] text-tg-hint">
                    {m.waistCm !== null && <span>Талия: {m.waistCm} см</span>}
                    {m.neckCm !== null && <span>Шея: {m.neckCm} см</span>}
                    {m.chestCm !== null && <span>Грудь: {m.chestCm} см</span>}
                    {m.shoulderCm != null && <span>Плечи: {m.shoulderCm} см</span>}
                    {m.bicepCm !== null && <span>Бицепс: {m.bicepCm} см</span>}
                    {m.hipCm !== null && <span>Бёдра: {m.hipCm} см</span>}
                    {m.thighCm !== null && <span>Нога: {m.thighCm} см</span>}
                  </div>
                  {m.note && <div className="text-[11px] italic text-tg-hint">{m.note}</div>}
                </div>
                <button
                  onClick={() => handleDelete(m.id)}
                  className="p-1 text-tg-hint hover:text-red-400"
                  aria-label="Удалить замер"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Напоминания о тренировках */}
      <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Bell className="h-4 w-4 text-amber-400" />
            <div>
              <h2 className="text-sm font-bold">Напоминания о тренировках</h2>
              <p className="text-[11px] text-tg-hint">Напоминания сработают даже оффлайн</p>
            </div>
          </div>
          <button
            onClick={toggleReminderEnabled}
            className={`rounded-full px-3 py-1 text-xs font-semibold transition ${
              reminders.enabled
                ? 'bg-emerald-500 text-white'
                : 'bg-white/10 text-tg-hint'
            }`}
          >
            {reminders.enabled ? 'Вкл' : 'Выкл'}
          </button>
        </div>

        <div className="flex justify-between gap-1">
          {WEEKDAYS.map((day) => {
            const active = reminders.days.includes(day.id);
            return (
              <button
                key={day.id}
                onClick={() => toggleDay(day.id)}
                className={`flex-1 rounded-xl py-2 text-xs font-semibold transition ${
                  active ? 'bg-tg-button text-tg-buttonText' : 'bg-black/25 text-tg-hint'
                }`}
              >
                {day.label}
              </button>
            );
          })}
        </div>

        <div className="flex items-center justify-between rounded-xl bg-black/25 px-3 py-2">
          <span className="text-xs text-tg-hint">Время напоминания</span>
          <input
            type="time"
            value={reminders.timeHhmm}
            onChange={(e) => changeTime(e.target.value)}
            className="rounded-lg bg-black/40 px-2.5 py-1 text-xs font-bold outline-none"
          />
        </div>
      </div>
    </div>
  );
}

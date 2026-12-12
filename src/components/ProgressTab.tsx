import { useEffect, useState } from 'react';
import { Award, BarChart3, Dumbbell, TrendingUp } from 'lucide-react';
import { api } from '../lib/api';
import type { AnalyticsOverview, ExerciseItem, ExerciseProgressPoint } from '../types';
import { LineChart, type ChartPoint } from './LineChart';

interface ProgressTabProps {
  exercises: ExerciseItem[];
  overview: AnalyticsOverview | null;
}

type MetricKey = 'estimated1RM' | 'bestWeight' | 'tonnage';

export function ProgressTab({ exercises, overview }: ProgressTabProps) {
  const [selectedExId, setSelectedExId] = useState<number>(() => {
    const withHistory = exercises.find((e) => e.lastPerformance !== null);
    return withHistory?.id ?? exercises[0]?.id ?? 1;
  });
  const [metric, setMetric] = useState<MetricKey>('estimated1RM');
  const [points, setPoints] = useState<ExerciseProgressPoint[]>([]);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!selectedExId) return;
    setLoading(true);
    api
      .getExerciseProgress(selectedExId)
      .then(setPoints)
      .catch(() => setPoints([]))
      .finally(() => setLoading(false));
  }, [selectedExId]);

  const chartPoints: ChartPoint[] = points.map((p) => {
    const dt = new Date(p.date.replace(' ', 'T') + (p.date.includes('Z') ? '' : 'Z'));
    const label = Number.isNaN(dt.getTime())
      ? p.date.slice(5, 10)
      : dt.toLocaleDateString('ru-RU', { day: '2-digit', month: '2-digit' });
    return {
      label,
      value: p[metric],
      detail: p.setsSummary,
    };
  });

  const maxSetsInMuscle = Math.max(
    1,
    ...(overview?.muscleBreakdown.map((m) => m.sets) ?? [1])
  );
  const maxWeeklyTonnage = Math.max(
    1,
    ...(overview?.weeklyTonnage.map((w) => w.tonnageKg) ?? [1])
  );

  return (
    <div className="space-y-4 pb-6">
      {/* Общая сводка */}
      <div className="grid grid-cols-3 gap-2">
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">Тренировок</div>
          <div className="mt-1 text-xl font-extrabold">{overview?.totalWorkouts ?? 0}</div>
          <div className="text-[10px] text-emerald-400">
            +{overview?.workoutsLast30d ?? 0} за 30 дн.
          </div>
        </div>
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">Подходов</div>
          <div className="mt-1 text-xl font-extrabold">{overview?.totalSets ?? 0}</div>
          <div className="text-[10px] text-tg-hint">выполнено</div>
        </div>
        <div className="rounded-2xl bg-tg-secondary p-3">
          <div className="text-[11px] text-tg-hint">Тоннаж</div>
          <div className="mt-1 text-xl font-extrabold">
            {overview
              ? overview.totalTonnageKg >= 1000
                ? `${(overview.totalTonnageKg / 1000).toFixed(1)} т`
                : `${overview.totalTonnageKg} кг`
              : '0 кг'}
          </div>
          <div className="text-[10px] text-tg-hint">за всё время</div>
        </div>
      </div>

      {/* Большая тройка */}
      <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Award className="h-4 w-4 text-amber-400" />
            <h2 className="text-sm font-bold">Большая тройка (расч. 1ПМ)</h2>
          </div>
          {overview && overview.bigThree.totalEstimated1RM > 0 && (
            <span className="rounded-lg bg-amber-500/15 px-2 py-0.5 text-xs font-bold text-amber-300">
              Сумма: {overview.bigThree.totalEstimated1RM} кг
            </span>
          )}
        </div>

        <div className="grid grid-cols-3 gap-2">
          {(
            [
              { key: 'bench', title: 'Жим лёжа' },
              { key: 'squat', title: 'Присед' },
              { key: 'deadlift', title: 'Становая' },
            ] as const
          ).map((item) => {
            const stat = overview?.bigThree[item.key];
            return (
              <div key={item.key} className="rounded-xl bg-black/25 p-2.5 text-center">
                <div className="text-[11px] text-tg-hint">{item.title}</div>
                {stat ? (
                  <>
                    <div className="mt-1 text-base font-extrabold text-tg-link">
                      {stat.estimated1RM} кг
                    </div>
                    <div className="text-[10px] text-tg-hint">
                      {stat.bestWeight}×{stat.bestReps}
                    </div>
                  </>
                ) : (
                  <div className="mt-2 text-xs text-tg-hint">—</div>
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* График прогресса по упражнению */}
      <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
        <div className="flex items-center gap-2">
          <TrendingUp className="h-4 w-4 text-tg-link" />
          <h2 className="text-sm font-bold">Прогресс по упражнению</h2>
        </div>

        <select
          value={selectedExId}
          onChange={(e) => setSelectedExId(Number(e.target.value))}
          className="w-full rounded-xl border border-white/10 bg-black/30 px-3 py-2.5 text-xs font-semibold outline-none focus:border-tg-button"
        >
          {exercises.map((ex) => (
            <option key={ex.id} value={ex.id}>
              {ex.muscleGroup}: {ex.name}
              {ex.lastPerformance ? ` (PR ${ex.lastPerformance.prWeight} кг)` : ''}
            </option>
          ))}
        </select>

        <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-black/25 p-1">
          {(
            [
              { key: 'estimated1RM', label: 'Расч. 1ПМ' },
              { key: 'bestWeight', label: 'Макс. вес' },
              { key: 'tonnage', label: 'Тоннаж' },
            ] as const
          ).map((m) => (
            <button
              key={m.key}
              onClick={() => setMetric(m.key)}
              className={`rounded-lg py-1.5 text-[11px] font-semibold transition ${
                metric === m.key ? 'bg-tg-button text-tg-buttonText' : 'text-tg-hint'
              }`}
            >
              {m.label}
            </button>
          ))}
        </div>

        {loading ? (
          <div className="flex h-36 items-center justify-center text-xs text-tg-hint">
            Загружаем график...
          </div>
        ) : (
          <LineChart
            points={chartPoints}
            unit="кг"
            accentColor={
              metric === 'estimated1RM'
                ? '#3b82f6'
                : metric === 'bestWeight'
                  ? '#10b981'
                  : '#f59e0b'
            }
          />
        )}

        {points.length > 0 && (
          <div className="space-y-1.5 border-t border-white/5 pt-2">
            <div className="text-[11px] font-medium text-tg-hint">Последние сессии</div>
            {points
              .slice(-4)
              .reverse()
              .map((p, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between rounded-xl bg-black/20 px-3 py-2 text-xs"
                >
                  <div>
                    <div className="font-medium">{p.workoutTitle}</div>
                    <div className="text-[10px] text-tg-hint">{p.date.slice(0, 10)}</div>
                  </div>
                  <div className="text-right">
                    <div className="font-mono text-[11px] text-tg-link">{p.setsSummary}</div>
                    <div className="text-[10px] text-tg-hint">1ПМ ~ {p.estimated1RM} кг</div>
                  </div>
                </div>
              ))}
          </div>
        )}
      </div>

      {/* Тоннаж по неделям */}
      {overview && overview.weeklyTonnage.length > 0 && (
        <div className="rounded-2xl bg-tg-secondary p-4 space-y-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="h-4 w-4 text-emerald-400" />
            <h2 className="text-sm font-bold">Недельный тоннаж</h2>
          </div>

          <div className="flex items-end gap-2 h-28 pt-2">
            {overview.weeklyTonnage.map((w) => {
              const pct = Math.max(8, Math.round((w.tonnageKg / maxWeeklyTonnage) * 100));
              return (
                <div key={w.weekLabel} className="flex flex-1 flex-col items-center gap-1 h-full justify-end">
                  <span className="text-[9px] text-tg-hint">
                    {w.tonnageKg >= 1000
                      ? `${(w.tonnageKg / 1000).toFixed(1)}т`
                      : `${w.tonnageKg}`}
                  </span>
                  <div
                    style={{ height: `${pct}%` }}
                    className="w-full max-w-[32px] rounded-t-lg bg-gradient-to-t from-emerald-600 to-emerald-400"
                  />
                  <span className="text-[10px] text-tg-hint">{w.weekLabel}</span>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Нагрузка по группам мышц */}
      {overview && overview.muscleBreakdown.length > 0 && (
        <div className="rounded-2xl bg-tg-secondary p-4 space-y-2.5">
          <div className="flex items-center gap-2">
            <Dumbbell className="h-4 w-4 text-purple-400" />
            <h2 className="text-sm font-bold">Подходы по группам мышц</h2>
          </div>
          <div className="space-y-2">
            {overview.muscleBreakdown.map((m) => (
              <div key={m.muscleGroup} className="space-y-1">
                <div className="flex justify-between text-xs">
                  <span className="font-medium">{m.muscleGroup}</span>
                  <span className="text-tg-hint">
                    {m.sets} подх. · {m.tonnageKg.toLocaleString('ru-RU')} кг
                  </span>
                </div>
                <div className="h-2 overflow-hidden rounded-full bg-black/30">
                  <div
                    style={{ width: `${Math.round((m.sets / maxSetsInMuscle) * 100)}%` }}
                    className="h-full rounded-full bg-purple-500"
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}

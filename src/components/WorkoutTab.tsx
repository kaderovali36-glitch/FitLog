import { useEffect, useMemo, useState } from 'react';
import {
  Check,
  ChevronDown,
  ChevronUp,
  Clock,
  Dumbbell,
  History,
  Minus,
  Play,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Timer,
  Trash2,
  Trophy,
  X,
} from 'lucide-react';
import { api } from '../lib/api';
import { calcEpley } from '../lib/fitnessMath';
import { hapticImpact, hapticNotify } from '../lib/telegram';
import type {
  ExerciseItem,
  FinishWorkoutResult,
  TemplateItem,
  WorkoutDetail,
  WorkoutExerciseDetail,
  WorkoutSetItem,
} from '../types';

interface WorkoutTabProps {
  activeWorkout: WorkoutDetail | null;
  templates: TemplateItem[];
  exercises: ExerciseItem[];
  history: WorkoutDetail[];
  onWorkoutChanged: (w: WorkoutDetail | null) => void;
  onRefreshAll: () => Promise<void>;
}

const MUSCLE_GROUPS = ['Все', 'Грудь', 'Спина', 'Ноги', 'Плечи', 'Бицепс', 'Трицепс', 'Пресс'];

function formatDuration(startedAt: string): string {
  const iso = startedAt.includes('T') ? startedAt : startedAt.replace(' ', 'T') + 'Z';
  const startMs = Date.parse(iso);
  if (Number.isNaN(startMs)) return '00:00';
  const sec = Math.max(0, Math.floor((Date.now() - startMs) / 1000));
  const h = Math.floor(sec / 3600);
  const m = Math.floor((sec % 3600) / 60);
  const s = sec % 60;
  if (h > 0) {
    return `${h}:${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function WorkoutTab({
  activeWorkout,
  templates,
  exercises,
  history,
  onWorkoutChanged,
  onRefreshAll,
}: WorkoutTabProps) {
  const [tick, setTick] = useState(0);
  const [restSec, setRestSec] = useState<number>(0);
  const [defaultRestSec, setDefaultRestSec] = useState<number>(90);

  // Модалки
  const [showExPicker, setShowExPicker] = useState(false);
  const [exSearch, setExSearch] = useState('');
  const [exMuscle, setExMuscle] = useState('Все');
  const [newExName, setNewExName] = useState('');
  const [newExMuscle, setNewExMuscle] = useState('Грудь');
  const [newExEquipment, setNewExEquipment] = useState('Свободный вес');
  const [showLibraryForm, setShowLibraryForm] = useState(false);
  const [showNewExForm, setShowNewExForm] = useState(false);

  const [showTplModal, setShowTplModal] = useState(false);
  const [tplName, setTplName] = useState('');
  const [tplDesc, setTplDesc] = useState('');
  const [tplItems, setTplItems] = useState<
    Array<{ exerciseId: number; targetSets: number; repMin: number; repMax: number }>
  >([]);

  const [finishResult, setFinishResult] = useState<FinishWorkoutResult | null>(null);
  const [expandedHistoryId, setExpandedHistoryId] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const [setNumberDrafts, setSetNumberDrafts] = useState<Record<string, string>>({});
  const [templateNumberDrafts, setTemplateNumberDrafts] = useState<Record<string, string>>({});

  // Живой таймер длительности и таймер отдыха
  useEffect(() => {
    if (!activeWorkout && restSec <= 0) return;
    const id = setInterval(() => {
      setTick((t) => t + 1);
      setRestSec((r) => (r > 0 ? r - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, [activeWorkout, restSec > 0]);

  const filteredExercises = useMemo(() => {
    return exercises.filter((ex) => {
      const matchMuscle = exMuscle === 'Все' || ex.muscleGroup === exMuscle;
      const matchSearch =
        !exSearch.trim() ||
        ex.name.toLowerCase().includes(exSearch.trim().toLowerCase()) ||
        ex.muscleGroup.toLowerCase().includes(exSearch.trim().toLowerCase());
      return matchMuscle && matchSearch;
    });
  }, [exercises, exMuscle, exSearch]);

  const handleStartWorkout = async (opts: {
    title?: string;
    templateId?: number;
    repeatWorkoutId?: number;
  }) => {
    setBusy(true);
    try {
      const w = await api.startWorkout(opts);
      onWorkoutChanged(w);
      hapticImpact('medium');
    } finally {
      setBusy(false);
    }
  };

  const handleAddExercise = async (exerciseId: number) => {
    if (!activeWorkout) return;
    const updated = await api.addExerciseToWorkout(activeWorkout.id, exerciseId);
    onWorkoutChanged(updated);
    setShowExPicker(false);
    hapticImpact('light');
  };

  const handleCreateCustomExercise = async () => {
    if (!newExName.trim()) return;
    const created = await api.createExercise({
      name: newExName.trim(),
      muscleGroup: newExMuscle,
      equipment: newExEquipment.trim() || 'Свободный вес',
    });
    await onRefreshAll();
    setNewExName('');
    setNewExEquipment('Свободный вес');
    setShowNewExForm(false);
    if (activeWorkout) {
      await handleAddExercise(created.id);
    }
  };

  const handleRemoveExercise = async (weId: number) => {
    if (!activeWorkout) return;
    await api.removeExerciseFromWorkout(weId);
    const updated = await api.getActiveWorkout();
    onWorkoutChanged(updated);
  };

  const patchLocalSet = (weId: number, updatedSet: WorkoutSetItem) => {
    if (!activeWorkout) return;
    const exercisesNext = activeWorkout.exercises.map((ex) => {
      if (ex.id !== weId) return ex;
      return {
        ...ex,
        sets: ex.sets.map((s) => (s.id === updatedSet.id ? updatedSet : s)),
      };
    });
    let tonnageKg = 0;
    let completedSets = 0;
    for (const ex of exercisesNext) {
      for (const s of ex.sets) {
        if (s.completed) {
          completedSets += 1;
          tonnageKg += s.weightKg * s.reps;
        }
      }
    }
    onWorkoutChanged({
      ...activeWorkout,
      exercises: exercisesNext,
      tonnageKg: Math.round(tonnageKg),
      completedSets,
    });
  };

  const handleUpdateSet = async (
    weId: number,
    setItem: WorkoutSetItem,
    patch: Parameters<typeof api.updateSet>[1]
  ) => {
    const optimistic = { ...setItem, ...patch };
    patchLocalSet(weId, optimistic);
    if (patch.completed === true && !setItem.completed) {
      hapticNotify('success');
      setRestSec(defaultRestSec);
    } else if (patch.completed === false) {
      hapticImpact('light');
    }
    const saved = await api.updateSet(setItem.id, patch);
    patchLocalSet(weId, saved);
  };

  const handleApplySuggestion = async (ex: WorkoutExerciseDetail) => {
    const prog = ex.lastPerformance?.progression;
    if (!prog) return;
    const pending = ex.sets.filter((s) => !s.completed);
    if (pending.length === 0) return;
    hapticImpact('medium');
    for (const s of pending) {
      await handleUpdateSet(ex.id, s, {
        weightKg: prog.suggestedWeight,
        reps: prog.suggestedReps,
      });
    }
  };

  const handleAddSet = async (weId: number) => {
    const created = await api.addSet(weId);
    if (!activeWorkout) return;
    onWorkoutChanged({
      ...activeWorkout,
      exercises: activeWorkout.exercises.map((ex) =>
        ex.id === weId ? { ...ex, sets: [...ex.sets, created] } : ex
      ),
    });
    hapticImpact('light');
  };

  const handleDeleteSet = async (weId: number, setId: number) => {
    await api.deleteSet(setId);
    const updated = await api.getActiveWorkout();
    onWorkoutChanged(updated);
    void weId;
  };

  const handleFinishWorkout = async () => {
    if (!activeWorkout) return;
    setBusy(true);
    try {
      const res = await api.finishWorkout(activeWorkout.id);
      setFinishResult(res);
      setRestSec(0);
      hapticNotify('success');
      await onRefreshAll();
    } finally {
      setBusy(false);
    }
  };

  const handleCancelWorkout = async () => {
    if (!activeWorkout) return;
    await api.deleteWorkout(activeWorkout.id);
    setRestSec(0);
    await onRefreshAll();
  };

  const handleCreateTemplate = async () => {
    if (!tplName.trim() || tplItems.length === 0) return;
    await api.createTemplate({
      name: tplName.trim(),
      description: tplDesc.trim(),
      exercises: tplItems,
    });
    setTplName('');
    setTplDesc('');
    setTplItems([]);
    setShowTplModal(false);
    await onRefreshAll();
    hapticNotify('success');
  };

  // --- ЭКРАН АКТИВНОЙ ТРЕНИРОВКИ ---
  if (activeWorkout) {
    void tick;
    const durationText = formatDuration(activeWorkout.startedAt);

    return (
      <div className="space-y-3 pb-8">
        {/* Шапка активной тренировки */}
        <div className="sticky top-0 z-20 -mx-3 bg-tg-bg/95 px-3 pb-2.5 pt-1 backdrop-blur border-b border-white/5">
          <div className="flex items-center justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="inline-block h-2 w-2 animate-pulse rounded-full bg-emerald-400" />
                <h1 className="truncate text-base font-extrabold">{activeWorkout.title}</h1>
              </div>
              <div className="mt-0.5 flex items-center gap-3 text-[11px] text-tg-hint">
                <span className="flex items-center gap-1">
                  <Clock className="h-3 w-3" /> {durationText}
                </span>
                <span>Подходов: {activeWorkout.completedSets}</span>
                <span>Тоннаж: {activeWorkout.tonnageKg.toLocaleString('ru-RU')} кг</span>
              </div>
            </div>

            <div className="flex items-center gap-1.5">
              <button
                onClick={handleCancelWorkout}
                className="rounded-xl bg-white/5 p-2 text-tg-hint hover:text-red-400"
                title="Отменить тренировку"
              >
                <Trash2 className="h-4 w-4" />
              </button>
              <button
                disabled={busy}
                onClick={handleFinishWorkout}
                className="rounded-xl bg-emerald-600 px-3.5 py-2 text-xs font-bold text-white shadow"
              >
                Завершить
              </button>
            </div>
          </div>

          {/* Таймер отдыха */}
          <div className="mt-2 flex items-center justify-between rounded-xl bg-tg-secondary px-3 py-1.5 text-xs">
            <div className="flex items-center gap-2">
              <Timer
                className={`h-3.5 w-3.5 ${restSec > 0 ? 'text-amber-400 animate-pulse' : 'text-tg-hint'}`}
              />
              {restSec > 0 ? (
                <span className="font-mono font-bold text-amber-300">
                  Отдых: {Math.floor(restSec / 60)}:
                  {String(restSec % 60).padStart(2, '0')}
                </span>
              ) : (
                <span className="text-tg-hint">Таймер отдыха</span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {[60, 90, 120].map((sec) => (
                <button
                  key={sec}
                  onClick={() => {
                    setDefaultRestSec(sec);
                    setRestSec(sec);
                  }}
                  className={`rounded-lg px-2 py-0.5 text-[11px] font-semibold ${
                    defaultRestSec === sec
                      ? 'bg-tg-button/25 text-tg-link'
                      : 'bg-black/25 text-tg-hint'
                  }`}
                >
                  {sec}с
                </button>
              ))}
              {restSec > 0 && (
                <>
                  <button
                    onClick={() => setRestSec((r) => r + 15)}
                    className="rounded-lg bg-black/25 px-2 py-0.5 text-[11px] text-tg-text"
                  >
                    +15
                  </button>
                  <button
                    onClick={() => setRestSec(0)}
                    className="rounded-lg bg-red-500/20 px-1.5 py-0.5 text-[11px] text-red-300"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Карточки упражнений */}
        {activeWorkout.exercises.length === 0 ? (
          <div className="rounded-2xl bg-tg-secondary p-6 text-center space-y-3">
            <Dumbbell className="mx-auto h-8 w-8 text-tg-hint" />
            <div className="text-sm font-semibold">Добавь первое упражнение</div>
            <p className="text-xs text-tg-hint">
              При выборе подтянутся твои прошлые рабочие веса и повторения.
            </p>
          </div>
        ) : (
          activeWorkout.exercises.map((ex) => {
            const last = ex.lastPerformance;
            return (
              <div key={ex.id} className="rounded-2xl bg-tg-secondary p-3.5 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <div className="text-sm font-bold leading-snug">{ex.name}</div>
                    <div className="text-[11px] text-tg-hint">
                      {ex.muscleGroup} · цель {ex.repMin}–{ex.repMax} повт.
                    </div>
                  </div>
                  <button
                    onClick={() => handleRemoveExercise(ex.id)}
                    className="p-1 text-tg-hint hover:text-red-400"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>

                {/* Прошлая тренировка + умная подсказка рабочих весов */}
                {last ? (
                  <div className="rounded-xl bg-black/25 p-2.5 space-y-1.5 text-[11px]">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-tg-hint">
                        Прошлый раз:{' '}
                        <span className="font-mono font-semibold text-tg-text">
                          {last.workingSets.map((s) => `${s.weightKg}×${s.reps}`).join(' · ')}
                        </span>
                      </span>
                      <span className="shrink-0 rounded bg-amber-500/15 px-1.5 py-0.5 font-semibold text-amber-300">
                        PR {last.prWeight} кг
                      </span>
                    </div>
                    {last.progression && (
                      <div className="flex items-center justify-between gap-2 border-t border-white/5 pt-1.5">
                        <span className="flex items-start gap-1 text-tg-link">
                          <Sparkles className="mt-0.5 h-3 w-3 shrink-0" />
                          <span>{last.progression.hint}</span>
                        </span>
                        <button
                          onClick={() => handleApplySuggestion(ex)}
                          className="shrink-0 rounded-lg bg-tg-button/20 px-2 py-1 font-semibold text-tg-link"
                        >
                          {last.progression.suggestedWeight}×{last.progression.suggestedReps}
                        </button>
                      </div>
                    )}
                  </div>
                ) : (
                  <div className="rounded-xl bg-black/20 px-2.5 py-1.5 text-[11px] text-tg-hint">
                    Первая запись по этому упражнению — зафиксируй рабочий вес!
                  </div>
                )}

                {/* Подходы */}
                <div className="space-y-1.5">
                  <div className="grid grid-cols-[32px_1fr_1fr_42px_36px] gap-1.5 px-1 text-[10px] font-medium text-tg-hint">
                    <span>Сет</span>
                    <span className="text-center">Вес (кг)</span>
                    <span className="text-center">Повторы</span>
                    <span className="text-center">1ПМ</span>
                    <span className="text-center">Ок</span>
                  </div>

                  {ex.sets.map((s) => {
                    const nextType: Record<WorkoutSetItem['setType'], WorkoutSetItem['setType']> = {
                      working: 'warmup',
                      warmup: 'failure',
                      failure: 'working',
                    };
                    const typeBadge =
                      s.setType === 'warmup'
                        ? { text: 'РАЗ', cls: 'bg-sky-500/20 text-sky-300' }
                        : s.setType === 'failure'
                          ? { text: 'ОТК', cls: 'bg-red-500/20 text-red-300' }
                          : { text: String(s.setNumber), cls: 'bg-white/10 text-tg-text' };
                    const est1rm = Math.round(calcEpley(s.weightKg, s.reps));

                    return (
                      <div
                        key={s.id}
                        className={`grid grid-cols-[32px_1fr_1fr_42px_36px] items-center gap-1.5 rounded-xl p-1 transition ${
                          s.completed ? 'bg-emerald-500/15 ring-1 ring-emerald-500/30' : 'bg-black/20'
                        }`}
                      >
                        <button
                          onClick={() =>
                            handleUpdateSet(ex.id, s, { setType: nextType[s.setType] })
                          }
                          onContextMenu={(e) => {
                            e.preventDefault();
                            handleDeleteSet(ex.id, s.id);
                          }}
                          title="Нажми для смены типа (Рабочий / Разминка / Отказ)"
                          className={`h-8 rounded-lg text-[10px] font-bold ${typeBadge.cls}`}
                        >
                          {typeBadge.text}
                        </button>

                        {/* Вес с +/- шагом */}
                        <div className="flex items-center rounded-lg bg-black/30">
                          <button
                            onClick={() =>
                              handleUpdateSet(ex.id, s, {
                                weightKg: Math.max(0, s.weightKg - ex.defaultIncrementKg),
                              })
                            }
                            className="px-1.5 py-2 text-tg-hint active:text-white"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            step="0.5"
                            value={setNumberDrafts[`w${s.id}`] ?? String(s.weightKg)}
                            onChange={(e) => setSetNumberDrafts((drafts) => ({ ...drafts, [`w${s.id}`]: e.target.value }))}
                            onBlur={(e) => { const value = e.target.value; const key = `w${s.id}`; if (value.trim()) void handleUpdateSet(ex.id, s, { weightKg: Math.max(0, Number(value) || 0) }).then(() => setSetNumberDrafts((drafts) => { const next = { ...drafts }; delete next[key]; return next; })); }}
                            className="w-full bg-transparent text-center text-xs font-bold outline-none"
                          />
                          <button
                            onClick={() =>
                              handleUpdateSet(ex.id, s, {
                                weightKg: s.weightKg + ex.defaultIncrementKg,
                              })
                            }
                            className="px-1.5 py-2 text-tg-hint active:text-white"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        {/* Повторения с +/- */}
                        <div className="flex items-center rounded-lg bg-black/30">
                          <button
                            onClick={() =>
                              handleUpdateSet(ex.id, s, {
                                reps: Math.max(0, s.reps - 1),
                              })
                            }
                            className="px-1.5 py-2 text-tg-hint active:text-white"
                          >
                            <Minus className="h-3 w-3" />
                          </button>
                          <input
                            type="number"
                            value={setNumberDrafts[`r${s.id}`] ?? String(s.reps)}
                            onChange={(e) => setSetNumberDrafts((drafts) => ({ ...drafts, [`r${s.id}`]: e.target.value }))}
                            onBlur={(e) => { const value = e.target.value; const key = `r${s.id}`; if (value.trim()) void handleUpdateSet(ex.id, s, { reps: Math.max(0, Math.round(Number(value) || 0)) }).then(() => setSetNumberDrafts((drafts) => { const next = { ...drafts }; delete next[key]; return next; })); }}
                            className="w-full bg-transparent text-center text-xs font-bold outline-none"
                          />
                          <button
                            onClick={() =>
                              handleUpdateSet(ex.id, s, {
                                reps: s.reps + 1,
                              })
                            }
                            className="px-1.5 py-2 text-tg-hint active:text-white"
                          >
                            <Plus className="h-3 w-3" />
                          </button>
                        </div>

                        <div className="text-center font-mono text-[10px] text-tg-hint">
                          {est1rm > 0 ? est1rm : '—'}
                        </div>

                        <button
                          onClick={() =>
                            handleUpdateSet(ex.id, s, { completed: !s.completed })
                          }
                          className={`flex h-8 w-9 items-center justify-center rounded-lg transition ${
                            s.completed
                              ? 'bg-emerald-500 text-white'
                              : 'bg-white/10 text-tg-hint'
                          }`}
                        >
                          <Check className="h-4 w-4" />
                        </button>
                      </div>
                    );
                  })}
                </div>

                <div className="flex items-center justify-between pt-1">
                  <button
                    onClick={() => handleAddSet(ex.id)}
                    className="flex items-center gap-1 rounded-xl bg-white/5 px-3 py-1.5 text-xs font-semibold text-tg-link"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Добавить подход
                  </button>
                  {ex.sets.length > 1 && (
                    <button
                      onClick={() => handleDeleteSet(ex.id, ex.sets[ex.sets.length - 1].id)}
                      className="text-[11px] text-tg-hint hover:text-red-400"
                    >
                      Убрать последний
                    </button>
                  )}
                </div>
              </div>
            );
          })
        )}

        <button
          onClick={() => setShowExPicker(true)}
          className="flex w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-tg-button/50 bg-tg-button/10 py-3.5 text-sm font-bold text-tg-link"
        >
          <Plus className="h-4 w-4" />
          Добавить упражнение
        </button>

        {/* Модалка выбора упражнения */}
        {showExPicker && (
          <div className="fixed inset-0 z-50 flex flex-col bg-tg-bg p-4">
            <div className="flex items-center justify-between pb-3">
              <h2 className="text-base font-bold">Выбрать упражнение</h2>
              <button
                onClick={() => setShowExPicker(false)}
                className="rounded-xl bg-tg-secondary p-2 text-tg-hint"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="relative mb-2">
              <Search className="absolute left-3 top-2.5 h-4 w-4 text-tg-hint" />
              <input
                type="text"
                placeholder="Поиск упражнения..."
                value={exSearch}
                onChange={(e) => setExSearch(e.target.value)}
                className="w-full rounded-xl bg-tg-secondary py-2 pl-9 pr-3 text-sm outline-none"
              />
            </div>

            <div className="flex gap-1.5 overflow-x-auto pb-2">
              {MUSCLE_GROUPS.map((mg) => (
                <button
                  key={mg}
                  onClick={() => setExMuscle(mg)}
                  className={`shrink-0 rounded-xl px-3 py-1.5 text-xs font-semibold ${
                    exMuscle === mg
                      ? 'bg-tg-button text-tg-buttonText'
                      : 'bg-tg-secondary text-tg-hint'
                  }`}
                >
                  {mg}
                </button>
              ))}
            </div>

            <div className="flex-1 space-y-2 overflow-y-auto py-2">
              {filteredExercises.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() => handleAddExercise(ex.id)}
                  className="flex w-full items-center justify-between rounded-2xl bg-tg-secondary p-3 text-left active:scale-[0.99]"
                >
                  <div>
                    <div className="text-sm font-semibold">{ex.name}</div>
                    <div className="text-[11px] text-tg-hint">
                      {ex.muscleGroup} · {ex.equipment}
                    </div>
                  </div>
                  {ex.lastPerformance ? (
                    <div className="text-right">
                      <div className="text-xs font-bold text-tg-link">
                        {ex.lastPerformance.bestWeight} кг × {ex.lastPerformance.bestRepsAtTop}
                      </div>
                      <div className="text-[10px] text-tg-hint">
                        1ПМ {ex.lastPerformance.estimated1RM}
                      </div>
                    </div>
                  ) : (
                    <Plus className="h-4 w-4 text-tg-hint" />
                  )}
                </button>
              ))}
            </div>

            {showNewExForm ? (
              <div className="mt-2 space-y-2 rounded-2xl bg-tg-secondary p-3">
                <input
                  type="text"
                  placeholder="Название своего упражнения"
                  value={newExName}
                  onChange={(e) => setNewExName(e.target.value)}
                  className="w-full rounded-xl bg-black/30 px-3 py-2 text-xs outline-none"
                />
                <div className="flex gap-2">
                  <select
                    value={newExMuscle}
                    onChange={(e) => setNewExMuscle(e.target.value)}
                    className="flex-1 rounded-xl bg-black/30 px-2 py-2 text-xs outline-none"
                  >
                    {MUSCLE_GROUPS.filter((m) => m !== 'Все').map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                  <button
                    onClick={handleCreateCustomExercise}
                    className="rounded-xl bg-tg-button px-4 py-2 text-xs font-semibold text-tg-buttonText"
                  >
                    Создать и добавить
                  </button>
                </div>
              </div>
            ) : (
              <button
                onClick={() => setShowNewExForm(true)}
                className="mt-2 rounded-xl bg-tg-secondary py-2.5 text-xs font-semibold text-tg-link"
              >
                + Создать своё упражнение
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  // --- ЭКРАН ВЫБОРА ТРЕНИРОВКИ / ШАБЛОНОВ / ИСТОРИИ ---
  return (
    <div className="space-y-5 pb-6">
      {/* Модалка итогов завершённой тренировки */}
      {finishResult && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
          <div className="w-full max-w-sm rounded-3xl bg-tg-secondary p-5 space-y-4">
            <div className="text-center space-y-1">
              <Trophy className="mx-auto h-10 w-10 text-amber-400" />
              <h2 className="text-lg font-extrabold">Тренировка завершена!</h2>
              <p className="text-xs text-tg-hint">{finishResult.workout.title}</p>
            </div>

            <div className="grid grid-cols-2 gap-2 text-center">
              <div className="rounded-xl bg-black/25 p-3">
                <div className="text-[11px] text-tg-hint">Подходов</div>
                <div className="text-xl font-extrabold">
                  {finishResult.workout.completedSets}
                </div>
              </div>
              <div className="rounded-xl bg-black/25 p-3">
                <div className="text-[11px] text-tg-hint">Тоннаж</div>
                <div className="text-xl font-extrabold">
                  {finishResult.workout.tonnageKg.toLocaleString('ru-RU')} кг
                </div>
              </div>
            </div>

            {finishResult.newRecords.length > 0 && (
              <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3 space-y-1.5">
                <div className="text-xs font-bold text-amber-300">Новые рекорды (PR)!</div>
                {finishResult.newRecords.map((rec, i) => (
                  <div key={i} className="flex justify-between text-xs">
                    <span>{rec.exerciseName}</span>
                    <span className="font-bold text-amber-300">
                      {rec.weightKg}×{rec.reps} (1ПМ {rec.estimated1RM})
                    </span>
                  </div>
                ))}
              </div>
            )}

            <button
              onClick={() => setFinishResult(null)}
              className="w-full rounded-xl bg-tg-button py-3 text-sm font-bold text-tg-buttonText"
            >
              Отлично!
            </button>
          </div>
        </div>
      )}

      {/* Быстрый старт */}
      <button
        disabled={busy}
        onClick={() => handleStartWorkout({ title: 'Свободная тренировка' })}
        className="flex w-full items-center justify-center gap-2 rounded-2xl bg-tg-button py-3.5 text-sm font-bold text-tg-buttonText shadow-lg shadow-blue-500/20 active:scale-[0.99]"
      >
        <Play className="h-4 w-4 fill-current" />
        Начать пустую тренировку
      </button>

      <div className="rounded-2xl bg-tg-secondary p-3">
        <button onClick={() => setShowLibraryForm((shown) => !shown)} className="flex w-full items-center justify-between text-left text-xs font-semibold text-tg-link">
          <span><Plus className="mr-1 inline h-3.5 w-3.5" />Добавить своё упражнение</span>
          {showLibraryForm ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
        </button>
        {showLibraryForm && (
          <div className="mt-3 space-y-2">
            <input value={newExName} onChange={(e) => setNewExName(e.target.value)} maxLength={100} placeholder="Название упражнения" className="w-full rounded-xl bg-black/30 px-3 py-2 text-xs outline-none" />
            <div className="flex gap-2">
              <select value={newExMuscle} onChange={(e) => setNewExMuscle(e.target.value)} className="flex-1 rounded-xl bg-black/30 px-2 py-2 text-xs outline-none">
                {MUSCLE_GROUPS.filter((m) => m !== 'Все').map((m) => <option key={m} value={m}>{m}</option>)}
              </select>
              <input value={newExEquipment} onChange={(e) => setNewExEquipment(e.target.value)} maxLength={100} placeholder="Инвентарь" className="flex-1 rounded-xl bg-black/30 px-3 py-2 text-xs outline-none" />
            </div>
            <button disabled={!newExName.trim() || busy} onClick={() => { void handleCreateCustomExercise(); }} className="w-full rounded-xl bg-tg-button py-2.5 text-xs font-semibold text-tg-buttonText disabled:opacity-40">Сохранить в мои упражнения</button>
          </div>
        )}
      </div>

      {/* Шаблоны тренировок */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold">Программы и шаблоны</h2>
          <button
            onClick={() => setShowTplModal(true)}
            className="flex items-center gap-1 rounded-xl bg-tg-secondary px-3 py-1.5 text-xs font-semibold text-tg-link"
          >
            <Plus className="h-3.5 w-3.5" />
            Создать шаблон
          </button>
        </div>

        {templates.map((tpl) => (
          <div key={tpl.id} className="rounded-2xl bg-tg-secondary p-4 space-y-2.5">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h3 className="text-sm font-bold">{tpl.name}</h3>
                {tpl.description && (
                  <p className="text-[11px] text-tg-hint">{tpl.description}</p>
                )}
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  onClick={async () => {
                    await api.deleteTemplate(tpl.id);
                    await onRefreshAll();
                  }}
                  className="p-1.5 text-tg-hint hover:text-red-400"
                  title="Удалить шаблон"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
                <button
                  disabled={busy}
                  onClick={() => handleStartWorkout({ templateId: tpl.id })}
                  className="flex items-center gap-1 rounded-xl bg-tg-button px-3 py-1.5 text-xs font-bold text-tg-buttonText"
                >
                  <Play className="h-3 w-3 fill-current" />
                  Старт
                </button>
              </div>
            </div>

            <div className="space-y-1 border-t border-white/5 pt-2">
              {tpl.exercises.map((item) => (
                <div key={item.id} className="flex items-center justify-between text-xs">
                  <span className="truncate pr-2">
                    {item.name}{' '}
                    <span className="text-tg-hint">
                      ({item.targetSets}×{item.repMin}–{item.repMax})
                    </span>
                  </span>
                  {item.lastPerformance ? (
                    <span className="shrink-0 font-mono text-[11px] text-tg-link">
                      {item.lastPerformance.bestWeight} кг × {item.lastPerformance.bestRepsAtTop}
                    </span>
                  ) : (
                    <span className="shrink-0 text-[11px] text-tg-hint">новый</span>
                  )}
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>

      {/* История тренировок */}
      <div className="space-y-2.5">
        <div className="flex items-center gap-2">
          <History className="h-4 w-4 text-tg-hint" />
          <h2 className="text-sm font-bold">История тренировок</h2>
        </div>

        {history.length === 0 ? (
          <div className="rounded-2xl bg-tg-secondary p-5 text-center text-xs text-tg-hint">
            Завершённых тренировок пока нет. Выбери шаблон выше и начни первую!
          </div>
        ) : (
          history.map((w) => {
            const expanded = expandedHistoryId === w.id;
            return (
              <div key={w.id} className="rounded-2xl bg-tg-secondary p-3.5 space-y-2">
                <div
                  onClick={() => setExpandedHistoryId(expanded ? null : w.id)}
                  className="flex cursor-pointer items-center justify-between gap-2"
                >
                  <div>
                    <div className="text-sm font-bold">{w.title}</div>
                    <div className="text-[11px] text-tg-hint">
                      {(w.finishedAt || w.startedAt).slice(0, 10)} · {w.completedSets} подх. ·{' '}
                      {w.tonnageKg.toLocaleString('ru-RU')} кг
                    </div>
                  </div>
                  <div className="flex items-center gap-2">
                    <button
                      onClick={(e) => {
                        e.stopPropagation();
                        handleStartWorkout({ repeatWorkoutId: w.id });
                      }}
                      className="flex items-center gap-1 rounded-lg bg-white/10 px-2.5 py-1 text-[11px] font-semibold text-tg-link"
                    >
                      <RotateCcw className="h-3 w-3" />
                      Повторить
                    </button>
                    {expanded ? (
                      <ChevronUp className="h-4 w-4 text-tg-hint" />
                    ) : (
                      <ChevronDown className="h-4 w-4 text-tg-hint" />
                    )}
                  </div>
                </div>

                {expanded && (
                  <div className="space-y-2 border-t border-white/5 pt-2 text-xs">
                    {w.exercises.map((ex) => (
                      <div key={ex.id} className="space-y-0.5">
                        <div className="font-semibold">{ex.name}</div>
                        <div className="font-mono text-[11px] text-tg-hint">
                          {ex.sets
                            .filter((s) => s.completed)
                            .map((s) => `${s.weightKg}×${s.reps}`)
                            .join(' · ') || 'Нет выполненных подходов'}
                        </div>
                      </div>
                    ))}
                    <div className="flex justify-end pt-1">
                      <button
                        onClick={async () => {
                          await api.deleteWorkout(w.id);
                          await onRefreshAll();
                        }}
                        className="text-[11px] text-red-400"
                      >
                        Удалить запись
                      </button>
                    </div>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Модалка создания шаблона */}
      {showTplModal && (
        <div className="fixed inset-0 z-50 flex flex-col bg-tg-bg p-4">
          <div className="flex items-center justify-between pb-3">
            <h2 className="text-base font-bold">Новый шаблон тренировки</h2>
            <button
              onClick={() => setShowTplModal(false)}
              className="rounded-xl bg-tg-secondary p-2 text-tg-hint"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="flex-1 space-y-3 overflow-y-auto pb-4">
            <input
              type="text"
              placeholder="Название (напр. Верх тела A)"
              value={tplName}
              onChange={(e) => setTplName(e.target.value)}
              className="w-full rounded-xl bg-tg-secondary px-3 py-2.5 text-sm outline-none"
            />
            <input
              type="text"
              placeholder="Краткое описание (необязательно)"
              value={tplDesc}
              onChange={(e) => setTplDesc(e.target.value)}
              className="w-full rounded-xl bg-tg-secondary px-3 py-2 text-xs outline-none"
            />

            {tplItems.length > 0 && (
              <div className="space-y-2">
                <div className="text-xs font-semibold text-tg-hint">
                  Упражнения в шаблоне ({tplItems.length})
                </div>
                {tplItems.map((it, idx) => {
                  const ex = exercises.find((e) => e.id === it.exerciseId);
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between gap-2 rounded-xl bg-tg-secondary p-2.5 text-xs"
                    >
                      <span className="truncate font-semibold">{ex?.name}</span>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <input
                          type="number"
                          value={templateNumberDrafts[`s${idx}`] ?? String(it.targetSets)}
                          onChange={(e) => setTemplateNumberDrafts((drafts) => ({ ...drafts, [`s${idx}`]: e.target.value }))}
                          onBlur={(e) => { if (e.target.value.trim()) { const value = Math.max(1, Number(e.target.value) || 1); setTplItems((arr) => arr.map((x, i) => i === idx ? { ...x, targetSets: value } : x)); setTemplateNumberDrafts((drafts) => { const next = { ...drafts }; delete next[`s${idx}`]; return next; }); } }}
                          className="w-10 rounded bg-black/30 py-1 text-center"
                        />
                        <span>×</span>
                        <input
                          type="number"
                          value={templateNumberDrafts[`min${idx}`] ?? String(it.repMin)}
                          onChange={(e) => setTemplateNumberDrafts((drafts) => ({ ...drafts, [`min${idx}`]: e.target.value }))}
                          onBlur={(e) => { if (e.target.value.trim()) { const value = Number(e.target.value); setTplItems((arr) => arr.map((x, i) => i === idx ? { ...x, repMin: value } : x)); setTemplateNumberDrafts((drafts) => { const next = { ...drafts }; delete next[`min${idx}`]; return next; }); } }}
                          className="w-10 rounded bg-black/30 py-1 text-center"
                        />
                        <span>-</span>
                        <input
                          type="number"
                          value={templateNumberDrafts[`max${idx}`] ?? String(it.repMax)}
                          onChange={(e) => setTemplateNumberDrafts((drafts) => ({ ...drafts, [`max${idx}`]: e.target.value }))}
                          onBlur={(e) => { if (e.target.value.trim()) { const value = Number(e.target.value); setTplItems((arr) => arr.map((x, i) => i === idx ? { ...x, repMax: value } : x)); setTemplateNumberDrafts((drafts) => { const next = { ...drafts }; delete next[`max${idx}`]; return next; }); } }}
                          className="w-10 rounded bg-black/30 py-1 text-center"
                        />
                        <button
                          onClick={() =>
                            setTplItems((arr) => arr.filter((_, i) => i !== idx))
                          }
                          className="text-red-400"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            <div className="text-xs font-semibold text-tg-hint">
              Нажми на упражнение, чтобы добавить в шаблон:
            </div>
            <div className="space-y-1.5">
              {exercises.map((ex) => (
                <button
                  key={ex.id}
                  onClick={() =>
                    setTplItems((arr) => [
                      ...arr,
                      { exerciseId: ex.id, targetSets: 3, repMin: 8, repMax: 12 },
                    ])
                  }
                  className="flex w-full items-center justify-between rounded-xl bg-tg-secondary px-3 py-2 text-left text-xs"
                >
                  <span>
                    {ex.name} <span className="text-tg-hint">({ex.muscleGroup})</span>
                  </span>
                  <Plus className="h-3.5 w-3.5 text-tg-link" />
                </button>
              ))}
            </div>
          </div>

          <button
            disabled={!tplName.trim() || tplItems.length === 0}
            onClick={handleCreateTemplate}
            className="w-full rounded-xl bg-tg-button py-3 text-sm font-bold text-tg-buttonText disabled:opacity-40"
          >
            Сохранить шаблон
          </button>
        </div>
      )}
    </div>
  );
}

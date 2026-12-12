import { useCallback, useEffect, useRef, useState } from 'react';
import { Calculator, Dumbbell, LineChart as ChartIcon, Scale } from 'lucide-react';
import { BodyTab } from './components/BodyTab';
import { CalculatorsTab } from './components/CalculatorsTab';
import { ProgressTab } from './components/ProgressTab';
import { WorkoutTab } from './components/WorkoutTab';
import { api } from './lib/api';
import { syncWorkoutReminders } from './lib/localNotifications';
import { initTelegramWebApp } from './lib/telegram';
import { translate, type Language } from './lib/i18n';
import type {
  AnalyticsOverview,
  BodyMeasurement,
  ExerciseItem,
  ReminderSettings,
  TemplateItem,
  UserProfile,
  WorkoutDetail,
} from './types';

type TabKey = 'workout' | 'progress' | 'body' | 'calc';
const textValues = new WeakMap<Text, { source: string; translated: string }>();
const attributeValues = new WeakMap<Element, Map<string, { source: string; translated: string }>>();

export function App() {
  const rootRef = useRef<HTMLDivElement>(null);
  const [language, setLanguage] = useState<Language>(() => localStorage.getItem('fitlog-language') === 'en' ? 'en' : 'ru');
  const [tab, setTab] = useState<TabKey>('workout');
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [exercises, setExercises] = useState<ExerciseItem[]>([]);
  const [templates, setTemplates] = useState<TemplateItem[]>([]);
  const [activeWorkout, setActiveWorkout] = useState<WorkoutDetail | null>(null);
  const [history, setHistory] = useState<WorkoutDetail[]>([]);
  const [overview, setOverview] = useState<AnalyticsOverview | null>(null);
  const [measurements, setMeasurements] = useState<BodyMeasurement[]>([]);
  const [reminders, setReminders] = useState<ReminderSettings>({
    enabled: false,
    days: [1, 3, 5],
    timeHhmm: '18:30',
    timezoneOffsetMin: 180,
  });

  const loadAll = useCallback(async () => {
    try {
      const [prof, exs, tpls, active, hist, ov, meas, rem] = await Promise.all([
        api.getProfile(),
        api.listExercises(),
        api.listTemplates(),
        api.getActiveWorkout(),
        api.listHistory(25),
        api.getAnalyticsOverview(),
        api.listMeasurements(),
        api.getReminders(),
      ]);
      setProfile(prof);
      setExercises(exs);
      setTemplates(tpls);
      setActiveWorkout(active);
      setHistory(hist);
      setOverview(ov);
      setMeasurements(meas);
      setReminders(rem);
      void syncWorkoutReminders(rem);
      setError(null);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Не удалось загрузить данные');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    initTelegramWebApp();
    loadAll();
  }, [loadAll]);

  useEffect(() => {
    localStorage.setItem('fitlog-language', language);
    document.documentElement.lang = language;
    const root = rootRef.current;
    if (!root) return;
    const updateText = (node: Node) => {
      if (node.nodeType === Node.TEXT_NODE && node.nodeValue !== null && node.nodeValue.length > 0) {
        const textNode = node as Text;
        const currentText = textNode.nodeValue ?? '';
        const previous = textValues.get(textNode);
        const source = previous && currentText === previous.translated ? previous.source : currentText;
        const translated = translate(source, language);
        textValues.set(textNode, { source, translated });
        const nextText = language === 'ru' ? source : translated;
        if (textNode.nodeValue !== nextText) textNode.nodeValue = nextText;
      }
      if (node instanceof HTMLElement) {
        let values = attributeValues.get(node);
        if (!values) { values = new Map(); attributeValues.set(node, values); }
        for (const attr of ['placeholder', 'title', 'aria-label']) {
          const value = node.getAttribute(attr);
          if (value) {
            const previous = values.get(attr);
            const source = previous && value === previous.translated ? previous.source : value;
            const translated = translate(source, language);
            values.set(attr, { source, translated });
            const nextValue = language === 'ru' ? source : translated;
            if (value !== nextValue) node.setAttribute(attr, nextValue);
          }
        }
        node.childNodes.forEach(updateText);
      }
    };
    updateText(root);
    const observer = new MutationObserver((records) => records.forEach((record) => {
      if (record.type === 'characterData') updateText(record.target);
      record.addedNodes.forEach(updateText);
    }));
    observer.observe(root, { childList: true, characterData: true, subtree: true });
    return () => observer.disconnect();
  }, [language, loading, error]);

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-tg-bg text-sm text-tg-hint">
        Загружаем дневник тренировок...
      </div>
    );
  }

  if (error || !profile) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center gap-3 bg-tg-bg p-6 text-center">
        <div className="text-sm font-semibold text-red-400">
          {error || 'Ошибка инициализации'}
        </div>
        <button
          onClick={loadAll}
          className="rounded-xl bg-tg-button px-4 py-2 text-xs font-bold text-tg-buttonText"
        >
          Повторить
        </button>
      </div>
    );
  }

  return (
    <div ref={rootRef} className="mx-auto min-h-screen max-w-md bg-tg-bg pb-20">
      <div className="flex justify-end px-3 pt-2">
        <button onClick={() => setLanguage((current) => current === 'ru' ? 'en' : 'ru')} className="rounded-lg bg-tg-secondary px-3 py-1.5 text-xs font-bold text-tg-link" aria-label={language === 'ru' ? 'Switch language to English' : 'Переключить язык на русский'}>
          {language === 'ru' ? 'EN' : 'RU'}
        </button>
      </div>
      <main className="px-3 pt-3">
        {tab === 'workout' && (
          <WorkoutTab
            activeWorkout={activeWorkout}
            templates={templates}
            exercises={exercises}
            history={history}
            onWorkoutChanged={setActiveWorkout}
            onRefreshAll={loadAll}
          />
        )}

        {tab === 'progress' && (
          <ProgressTab exercises={exercises} overview={overview} />
        )}

        {tab === 'body' && (
          <BodyTab
            profile={profile}
            measurements={measurements}
            reminders={reminders}
            onMeasurementAdded={(m) => setMeasurements((prev) => [m, ...prev])}
            onMeasurementDeleted={(id) =>
              setMeasurements((prev) => prev.filter((m) => m.id !== id))
            }
            onRemindersUpdated={setReminders}
          />
        )}

        {tab === 'calc' && (
          <CalculatorsTab
            profile={profile}
            overview={overview}
            measurements={measurements}
            onProfileUpdated={setProfile}
          />
        )}
      </main>

      {/* Нижняя навигация */}
      <nav className="fixed bottom-0 left-0 right-0 z-30 border-t border-white/10 bg-tg-secondary/95 backdrop-blur">
        <div className="mx-auto grid max-w-md grid-cols-4">
          {(
            [
              { id: 'workout', label: 'Тренировка', icon: Dumbbell, badge: Boolean(activeWorkout) },
              { id: 'progress', label: 'Прогресс', icon: ChartIcon, badge: false },
              { id: 'body', label: 'Тело', icon: Scale, badge: false },
              { id: 'calc', label: 'Расчёты', icon: Calculator, badge: false },
            ] as const
          ).map((item) => {
            const Icon = item.icon;
            const active = tab === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setTab(item.id)}
                className={`relative flex flex-col items-center justify-center gap-0.5 py-2.5 text-[10px] font-semibold transition ${
                  active ? 'text-tg-link' : 'text-tg-hint'
                }`}
              >
                <div className="relative">
                  <Icon className="h-5 w-5" />
                  {item.badge && (
                    <span className="absolute -right-1 -top-1 h-2 w-2 rounded-full bg-emerald-400" />
                  )}
                </div>
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </nav>
    </div>
  );
}

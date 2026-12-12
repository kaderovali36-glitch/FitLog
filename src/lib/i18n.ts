export type Language = 'ru' | 'en';

const en: Record<string, string> = {
  'Загружаем дневник тренировок...':'Loading FitLog…','Ошибка инициализации':'Initialization error',
  'Тренировка':'Workout','Прогресс':'Progress','Тело':'Body','Расчёты':'Calculators',
  'Начать пустую тренировку':'Start empty workout','Добавить своё упражнение':'Add custom exercise','Сохранить в мои упражнения':'Save to my exercises','Сохранить замер':'Save measurement','Журнал замеров':'Measurement log','Добавить':'Add','Скрыть':'Hide','Вес тела':'Body weight','% жира':'Body fat','расчёт по замерам':'estimated from measurements','нужны замеры':'measurements needed','Талия / плечи':'Waist / shoulders','отношение обхватов':'circumference ratio','Цель КБЖУ':'Macro target','ккал/день':'kcal/day','Динамика тела':'Body trends','Вес (кг)':'Weight (kg)','% Жира':'Body fat %','Пока нет замеров. Нажми «Добавить», чтобы начать журнал и расчёты.':'No measurements yet. Tap “Add” to start your log and estimates.',
  'Плечи (см)':'Shoulders (cm)','Грудь (см)':'Chest (cm)','Талия (см)':'Waist (cm)','Шея (см)':'Neck (cm)','Бёдра (см)':'Hips (cm)','Квадрицепс (см)':'Thigh (cm)','Бицепс (см)':'Biceps (cm)','Заметка (напр. утром натощак)':'Note (e.g. morning, fasted)','Пока нет замеров.':'No measurements yet.',
  'Напоминания о тренировках':'Workout reminders','Вкл':'On','Выкл':'Off','Время напоминания':'Reminder time','Напоминания сработают даже оффлайн':'Reminders work offline',
  'Тренировок':'Workouts','за 30 дн.':'in 30 days','Подходов':'Sets','выполнено':'completed','Тоннаж':'Volume','за всё время':'all time','Большая тройка (расч. 1ПМ)':'Big Three (estimated 1RM)','Жим лёжа':'Bench press','Присед':'Squat','Становая':'Deadlift','Сумма:':'Total:','Выбери упражнение':'Choose an exercise','Показать график':'Show chart','Нет данных':'No data',
  '1ПМ':'1RM','КБЖУ':'Macros','Подставлено из твоего лучшего подхода в дневнике':'Loaded from your best set in the log','По этому упражнению пока нет записей в дневнике':'No entries for this exercise yet','Сохранено в профиль':'Saved to profile','Сохранить цель КБЖУ':'Save macro target','Мужчина':'Male','Женщина':'Female','Возраст':'Age','Рост':'Height','Вес тела (кг)':'Body weight (kg)','Активность':'Activity','Цель':'Goal',
  'Грудь':'Chest','Спина':'Back','Ноги':'Legs','Плечи':'Shoulders','Бицепс':'Biceps','Трицепс':'Triceps','Пресс':'Abs','Все':'All',
  'Жим штанги лёжа':'Barbell bench press','Жим гантелей на наклонной скамье':'Incline dumbbell press','Сведение рук в тренажёре (Бабочка)':'Pec deck','Отжимания на брусьях':'Dips','Становая тяга классическая':'Conventional deadlift','Подтягивания широким хватом':'Wide-grip pull-up','Тяга штанги в наклоне':'Bent-over barbell row','Тяга верхнего блока к груди':'Lat pulldown','Тяга горизонтального блока':'Seated cable row','Приседания со штангой':'Barbell squat','Жим ногами в тренажёре':'Leg press','Румынская тяга с гантелями/штангой':'Romanian deadlift','Разгибание ног сидя':'Leg extension','Сгибание ног лёжа':'Lying leg curl','Подъём на носки стоя':'Standing calf raise','Армейский жим штанги стоя':'Standing overhead press','Жим гантелей сидя':'Seated dumbbell press','Махи гантелями в стороны':'Dumbbell lateral raise','Тяга каната к лицу (Face Pull)':'Face pull','Подъём штанги на бицепс':'Barbell curl','Молотки с гантелями':'Dumbbell hammer curl','Французский жим EZ-грифом':'EZ-bar skull crusher','Разгибание рук на верхнем блоке':'Cable triceps pushdown','Скручивания на римском стуле / блоке':'Cable crunch','Подъём ног в висе':'Hanging leg raise',
  'Штанга':'Barbell','Гантели':'Dumbbells','Тренажёр':'Machine','Блок':'Cable','Свободный вес':'Free weights','Свой вес':'Bodyweight','Свой вес / Доп. вес':'Bodyweight / weighted',
  'Грудь + Трицепс':'Chest + Triceps','Спина + Бицепс':'Back + Biceps','Ноги + Плечи':'Legs + Shoulders','Новый шаблон тренировки':'New workout template','Создать шаблон':'Create template','Сохранить шаблон':'Save template','Название (напр. Верх тела A)':'Name (e.g. Upper A)','Краткое описание (необязательно)':'Short description (optional)','Упражнения в шаблоне':'Exercises in template','Нажми на упражнение, чтобы добавить в шаблон:':'Tap an exercise to add it to the template:',
  'Выбрать упражнение':'Choose exercise','Поиск упражнения...':'Search exercises…','Создать своё упражнение':'Create custom exercise','Название своего упражнения':'Custom exercise name','Создать и добавить':'Create and add','Добавить упражнение':'Add exercise','История тренировок':'Workout history','Повторить':'Repeat','Удалить запись':'Delete entry','Отменить тренировку':'Cancel workout','Завершить тренировку':'Finish workout','Тренировка завершена!':'Workout complete!','Отлично!':'Done!','Свободная тренировка':'Free workout','Старт':'Start','новый':'new','Рабочий':'Working','Разминка':'Warm-up','До отказа':'Failure','Нет выполненных подходов':'No completed sets',
  'Расчёт калькулятора':'Calculator','Калькулятор 1ПМ (Одноповторный максимум)':'1RM calculator','Таблица рабочих весов от 1ПМ':'Working weights by 1RM','Повторения ~':'Estimated reps','Вес':'Weight','Сохранить':'Save',
  'Нога:':'Thigh:',
};

export function translate(text: string, language: Language): string {
  if (language === 'ru') return text;
  const trimmed = text.trim();
  const translated = en[trimmed];
  if (translated) return text.replace(trimmed, translated);
  return text
    .replace(/Жим штанги лёжа/g, 'Barbell bench press')
    .replace(/Становая тяга классическая/g, 'Conventional deadlift')
    .replace(/Приседания со штангой/g, 'Barbell squat')
    .replace(/(\d+(?:[.,]\d+)?) кг/g, '$1 kg')
    .replace(/(\d+(?:[.,]\d+)?) см/g, '$1 cm')
    .replace(/(\d+(?:[.,]\d+)?)% жира/g, '$1% body fat');
}

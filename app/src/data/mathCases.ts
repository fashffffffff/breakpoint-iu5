import { DebugCase, SensorReading } from './types';

function clampNum(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

export const MATH_CASES: DebugCase[] = [
  {
    id: 'math-equiv-sum',
    subject: 'math',
    title: 'Эквивалентность в разности',
    shortTag: 'Матан · Пределы',
    trapLabel: 'Замена эквивалентными в сумме',
    difficulty: 2,
    rkTopic: 'РК-1 · Пределы и эквивалентные бесконечно малые',
    problemText:
      'Вычислите предел отношения разности тангенса и синуса к кубу аргумента при стремлении x к нулю.',
    problemTex: '\\lim_{x \\to 0} \\frac{\\tan x - \\sin x}{x^3}',
    bugSummary:
      'Замена эквивалентных бесконечно малых внутри разности обнулила главные члены, скрыв слагаемые порядка x³.',
    steps: [
      {
        id: 'mes-1',
        stepNumber: 1,
        title: 'Фиксация неопределённости',
        tex: '\\lim_{x \\to 0} \\frac{\\tan x - \\sin x}{x^3} = \\left[\\frac{0 - 0}{0}\\right] = \\left[\\frac{0}{0}\\right]',
        note: 'При x → 0 числитель и знаменатель одновременно стремятся к нулю.',
        isBug: false,
        wrongClickHint:
          'На этом шаге мы только подставили x = 0 и определили тип неопределённости 0/0. Никаких замен ещё не делали, шаг корректен.',
      },
      {
        id: 'mes-2',
        stepNumber: 2,
        title: 'Замена эквивалентными в числителе',
        tex: '\\tan x \\sim x,\\quad \\sin x \\sim x \\implies \\frac{\\tan x - \\sin x}{x^3} \\sim \\frac{x - x}{x^3}',
        note: 'Подставляем табличные эквивалентности для малых углов.',
        isBug: true,
        bugRevealTitle: 'Ошибка найдена: сокращение главных членов',
        bugRevealBody:
          'Эквивалентные бесконечно малые разрешено подставлять только в произведения и частные. В разности tan x - sin x первые члены x взаимно уничтожаются, и ответ полностью определяется кубическими слагаемыми.',
      },
      {
        id: 'mes-3',
        stepNumber: 3,
        title: 'Сокращение числителя',
        tex: '\\frac{x - x}{x^3} = \\frac{0}{x^3} = 0',
        note: 'После вычитания в числителе остаётся тождественный ноль.',
        isBug: false,
        wrongClickHint:
          'Если бы на прошлом шаге действительно стояло (x - x)/x³, переход к нулю при x ≠ 0 был бы алгебраически верен. Ошибка произошла раньше, при самой замене в разности.',
      },
      {
        id: 'mes-4',
        stepNumber: 4,
        title: 'Итоговый ответ',
        tex: '\\lim_{x \\to 0} 0 = 0',
        note: 'Предел тождественного нуля равен нулю.',
        isBug: false,
        wrongClickHint:
          'Предел нуля действительно равен нулю. Неверный ответ получился не здесь, а на шаге с заменой слагаемых на эквивалентные.',
      },
    ],
    patches: [
      {
        id: 'mes-p1',
        label: 'Разложение по Тейлору до o(x³) (или вынос sin x)',
        tex: '\\frac{\\left(x + \\frac{x^3}{3} + o(x^3)\\right) - \\left(x - \\frac{x^3}{6} + o(x^3)\\right)}{x^3} = \\frac{\\frac{1}{2}x^3 + o(x^3)}{x^3} \\to \\frac{1}{2}',
        isCorrect: true,
        feedback:
          'Верно! Первые члены x взаимно уничтожаются, а кубические дают (1/3 + 1/6)x³ = x³/2. Также можно вынести sin x: sin x · (1 - cos x) / (x³ cos x) → 1/2.',
      },
      {
        id: 'mes-p2',
        label: 'Уточнить до x³ только для tan x',
        tex: '\\frac{\\left(x + \\frac{x^3}{3}\\right) - x}{x^3} = \\frac{1}{3}',
        isCorrect: false,
        feedback:
          'Ловушка точности: у sin x тоже есть слагаемое порядка x³, а именно -x³/6. Если его отбросить, потеряется вклад +1/6 в итоговом ответе.',
      },
      {
        id: 'mes-p3',
        label: 'Разбить дробь на разность пределов',
        tex: '\\lim_{x \\to 0}\\frac{\\tan x}{x^3} - \\lim_{x \\to 0}\\frac{\\sin x}{x^3} = (+\\infty) - (+\\infty) = 0',
        isCorrect: false,
        feedback:
          'Разбивать предел разности на разность пределов можно только когда оба предела конечны. Неопределённость ∞ - ∞ нельзя приравнивать к нулю.',
      },
    ],
    rkRule:
      'Заменять f(x) ~ g(x) в сумме или разности нельзя, если главные члены компенсируются. Всегда раскладывайте по формуле Тейлора до первого несокращающегося члена или сводите выражение к произведению.',
    crossLinkCaseId: 'phys-pendulum-angle',
    crossLinkReason:
      'Та же линейная подмена sin θ ≈ θ при больших углах отклонения маятника скрывает нелинейный рост периода колебаний.',
    defaultParams: {
      zoom: 0.7,
      probeX: 0.35,
    },
    paramControls: [
      {
        key: 'zoom',
        label: 'Масштаб по x',
        unit: 'рад',
        min: 0.1,
        max: 1.2,
        step: 0.05,
        decimals: 2,
      },
      {
        key: 'probeX',
        label: 'Точка проверки x₀',
        unit: 'рад',
        min: -0.9,
        max: 0.9,
        step: 0.02,
        decimals: 2,
      },
    ],
    computeSensors: (params: Record<string, number>): SensorReading[] => {
      const x0 = clampNum(params.probeX ?? 0.35, -0.9, 0.9);
      const isHole = Math.abs(x0) < 1e-4;
      const realVal = isHole ? NaN : (Math.tan(x0) - Math.sin(x0)) / (x0 * x0 * x0);
      const hasReal = Number.isFinite(realVal);
      const diff = hasReal ? Math.abs(realVal - 0) : 0.5;

      return [
        {
          label: `Значение f(x₀) при x₀ = ${x0.toFixed(2)}`,
          bugValue: '0.0000',
          realityValue: hasReal ? realVal.toFixed(4) : 'не опред. (0/0)',
          status: 'danger',
        },
        {
          label: 'Предел при x → 0',
          bugValue: '0.0000',
          realityValue: '0.5000',
          status: 'danger',
        },
        {
          label: 'Отклонение |ошибка − правда|',
          bugValue: diff.toFixed(4),
          realityValue: '0.0000',
          status: diff > 0.1 ? 'danger' : 'warn',
        },
      ];
    },
  },

  {
    id: 'math-lhopital-trap',
    subject: 'math',
    title: 'Ловушка правила Лопиталя',
    shortTag: 'Матан · Лопиталь',
    trapLabel: 'Слепое правило Лопиталя',
    difficulty: 2,
    rkTopic: 'РК-1 · Правило Лопиталя и теорема о двух милиционерах',
    problemText:
      'Исследуйте существование и значение предела отношения (x + sin x) / x при стремлении x к плюс бесконечности.',
    problemTex: '\\lim_{x \\to +\\infty} \\frac{x + \\sin x}{x}',
    bugSummary:
      'Правило Лопиталя применено без проверки существования предела производных, что привело к ложному выводу о несуществовании предела.',
    steps: [
      {
        id: 'mlt-1',
        stepNumber: 1,
        title: 'Проверка типа неопределённости',
        tex: '\\lim_{x \\to +\\infty} \\frac{x + \\sin x}{x} = \\left[\\frac{\\infty}{\\infty}\\right]',
        note: 'Числитель и знаменатель растут к бесконечности при x → +∞.',
        isBug: false,
        wrongClickHint:
          'При x → +∞ слагаемое sin x ограничено на [-1, 1], поэтому x + sin x → +∞. Неопределённость действительно имеет вид ∞/∞.',
      },
      {
        id: 'mlt-2',
        stepNumber: 2,
        title: 'Применение правила Лопиталя',
        tex: "\\lim_{x \\to +\\infty} \\frac{x + \\sin x}{x} = \\lim_{x \\to +\\infty} \\frac{(x + \\sin x)'}{x'} = \\lim_{x \\to +\\infty} (1 + \\cos x)",
        note: 'Берём производные числителя и знаменателя по отдельности.',
        isBug: true,
        bugRevealTitle: 'Ошибка найдена: правило Лопиталя работает в одну сторону',
        bugRevealBody:
          "Теорема Лопиталя требует, чтобы предел отношения производных f'(x)/g'(x) существовал. Если 1 + cos x колеблется и не имеет предела, правило неприменимо, а исходный предел при этом может спокойно существовать.",
      },
      {
        id: 'mlt-3',
        stepNumber: 3,
        title: 'Анализ поведения косинуса',
        tex: '\\cos x \\in [-1, 1],\\quad 1 + \\cos x \\text{ колеблется от } 0 \\text{ до } 2',
        note: 'Выражение 1 + cos x не стабилизируется на бесконечности.',
        isBug: false,
        wrongClickHint:
          'Функция 1 + cos x действительно не имеет предела при x → +∞. Ошибка произошла на шаге 2, когда исходный предел приравняли к пределу производных.',
      },
      {
        id: 'mlt-4',
        stepNumber: 4,
        title: 'Ложный вывод об отсутствии предела',
        tex: '\\lim_{x \\to +\\infty} \\frac{x + \\sin x}{x} \\text{ не существует}',
        note: 'Отсутствие предела производных перенесено на исходную дробь.',
        isBug: false,
        wrongClickHint:
          'Этот вывод лишь повторяет следствие ошибочного равенства с шага 2. Нужно заменить сам шаг 2, отказавшись от Лопиталя.',
      },
    ],
    patches: [
      {
        id: 'mlt-p1',
        label: 'Почленное деление и оценка по сжатию',
        tex: '\\frac{x + \\sin x}{x} = 1 + \\frac{\\sin x}{x},\\quad \\left|\\frac{\\sin x}{x}\\right| \\le \\frac{1}{x} \\xrightarrow{x \\to +\\infty} 0 \\implies \\lim = 1',
        isCorrect: true,
        feedback:
          'Верно! Ограниченная функция sin x при делении на x → +∞ зажимается в коридоре [-1/x, 1/x] и стремится к 0. Поэтому предел существует и равен 1.',
      },
      {
        id: 'mlt-p2',
        label: 'Продифференцировать ещё раз по Лопиталю',
        tex: "\\lim_{x \\to +\\infty} \\frac{(1 + \\cos x)'}{1'} = \\lim_{x \\to +\\infty} (-\\sin x)",
        isCorrect: false,
        feedback:
          'Выражение 1 + cos x уже не является дробью с неопределённостью 0/0 или ∞/∞. Повторное дифференцирование здесь незаконно и не убирает колебания.',
      },
      {
        id: 'mlt-p3',
        label: 'Использовать эквивалентность sin x ~ x',
        tex: '\\lim_{x \\to +\\infty} \\frac{x + x}{x} = 2',
        isCorrect: false,
        feedback:
          'Замена sin x ~ x справедлива только в окрестности нуля (x → 0). При x → +∞ синус остаётся ограниченным на [-1, 1].',
      },
    ],
    rkRule:
      'Правило Лопиталя даёт достаточное, но не необходимое условие существования предела. Если отношение производных осциллирует, выделите главную часть алгебраически или примените теорему о двух милиционерах.',
    defaultParams: {
      horizon: 40,
      probeX: 18,
    },
    paramControls: [
      {
        key: 'horizon',
        label: 'Горизонт Xmax',
        min: 10,
        max: 100,
        step: 5,
        decimals: 0,
      },
      {
        key: 'probeX',
        label: 'Точка проверки x₀',
        min: 2,
        max: 95,
        step: 1,
        decimals: 0,
      },
    ],
    computeSensors: (params: Record<string, number>): SensorReading[] => {
      const horizon = clampNum(params.horizon ?? 40, 10, 100);
      const x0 = clampNum(params.probeX ?? 18, 2, horizon);
      const realVal = 1 + Math.sin(x0) / x0;
      const bugVal = 1 + Math.cos(x0);
      const corridor = 1 / x0;

      return [
        {
          label: `Значение в x₀ = ${x0.toFixed(0)}`,
          bugValue: bugVal.toFixed(4),
          realityValue: realVal.toFixed(4),
          status: Math.abs(bugVal - realVal) > 0.15 ? 'danger' : 'warn',
        },
        {
          label: 'Амплитуда коридора 1/x₀',
          bugValue: '±1.0000 (не затухает)',
          realityValue: `±${corridor.toFixed(4)}`,
          status: 'danger',
        },
        {
          label: 'Предел при x → +∞',
          bugValue: 'не существует',
          realityValue: '1.0000',
          status: 'danger',
        },
      ];
    },
  },

  {
    id: 'math-sqrt-sign',
    subject: 'math',
    title: 'Знак под корнем на -∞',
    shortTag: 'Матан · Бесконечность',
    trapLabel: 'Потеря модуля √(x²) = |x|',
    difficulty: 1,
    rkTopic: 'РК-1 · Пределы иррациональных выражений при x → -∞',
    problemText:
      'Вычислите предел отношения квадратного корня √(x² + 3x) к x при стремлении аргумента к минус бесконечности.',
    problemTex: '\\lim_{x \\to -\\infty} \\frac{\\sqrt{x^2 + 3x}}{x}',
    bugSummary:
      'При вынесении x² из-под квадратного корня потерян модуль |x|, из-за чего при x < 0 знак предела сменился с -1 на +1.',
    steps: [
      {
        id: 'mss-1',
        stepNumber: 1,
        title: 'Вынесение x² под знаком корня',
        tex: '\\lim_{x \\to -\\infty} \\frac{\\sqrt{x^2\\left(1 + \\frac{3}{x}\\right)}}{x}',
        note: 'Выделяем старшую степень x² внутри подкоренного выражения.',
        isBug: false,
        wrongClickHint:
          'Внутри корня при x ≠ 0 величина x² положительна, поэтому вынесение x² за скобку внутри радикала полностью корректно.',
      },
      {
        id: 'mss-2',
        stepNumber: 2,
        title: 'Извлечение корня из x²',
        tex: '\\sqrt{x^2\\left(1 + \\frac{3}{x}\\right)} = x\\sqrt{1 + \\frac{3}{x}}',
        note: 'Выносим корень из квадрата за знак радикала.',
        isBug: true,
        bugRevealTitle: 'Ошибка найдена: потерян модуль |x|',
        bugRevealBody:
          'Арифметический квадратный корень всегда неотрицателен: √(x²) = |x|. Так как x → -∞ (x < 0), то |x| = -x. Запись x без минуса меняет знак числителя на противоположный.',
      },
      {
        id: 'mss-3',
        stepNumber: 3,
        title: 'Сокращение на x',
        tex: '\\lim_{x \\to -\\infty} \\frac{x\\sqrt{1 + \\frac{3}{x}}}{x} = \\lim_{x \\to -\\infty} \\sqrt{1 + \\frac{3}{x}}',
        note: 'Сокращаем общий множитель x в числителе и знаменателе.',
        isBug: false,
        wrongClickHint:
          'Само сокращение на ненулевой множитель x законно. Ошибка заложена на шаге 2: перед корнем должен был появиться знак минус.',
      },
      {
        id: 'mss-4',
        stepNumber: 4,
        title: 'Предельный переход',
        tex: '\\lim_{x \\to -\\infty} \\sqrt{1 + \\frac{3}{x}} = \\sqrt{1 + 0} = 1',
        note: 'При x → -∞ дробь 3/x стремится к нулю.',
        isBug: false,
        wrongClickHint:
          'Предел самого корня √(1 + 3/x) равен 1. Но из-за потерянного минуса на шаге 2 знак итогового ответа перевернулся.',
      },
    ],
    patches: [
      {
        id: 'mss-p1',
        label: 'Раскрыть √(x²) = |x| = -x при x < 0',
        tex: '\\frac{|x|\\sqrt{1 + \\frac{3}{x}}}{x} = \\frac{-x\\sqrt{1 + \\frac{3}{x}}}{x} = -\\sqrt{1 + \\frac{3}{x}} \\xrightarrow{x \\to -\\infty} -1',
        isCorrect: true,
        feedback:
          'Верно! Для отрицательных x имеем |x| = -x. Числитель неотрицателен, знаменатель отрицателен, поэтому вся дробь меньше нуля и стремится к -1.',
      },
      {
        id: 'mss-p2',
        label: 'Домножить числитель и знаменатель на корень',
        tex: '\\frac{x^2 + 3x}{x\\sqrt{x^2 + 3x}} = \\frac{x + 3}{\\sqrt{x^2 + 3x}} \\to +1',
        isCorrect: false,
        feedback:
          'При последующем вынесении x из корня в знаменателе без модуля снова потеряется знак минус и получится тот же ошибочный ответ +1.',
      },
      {
        id: 'mss-p3',
        label: 'Отбросить младший член 3x сразу',
        tex: '\\lim_{x \\to -\\infty} \\frac{\\sqrt{x^2}}{x} = \\lim_{x \\to -\\infty} \\frac{x}{x} = 1',
        isCorrect: false,
        feedback:
          'Даже если отбросить 3x, величина √(x²) равна |x| = -x при x < 0, а не +x.',
      },
    ],
    rkRule:
      'При вынесении чётной степени из-под корня на луче x → -∞ всегда пишите √(x²) = |x| = -x и сверяйте знак исходной дроби до перехода к пределу.',
    defaultParams: {
      probeX: -14,
      shift: 3,
    },
    paramControls: [
      {
        key: 'probeX',
        label: 'Точка проверки x₀',
        min: -60,
        max: -4,
        step: 1,
        decimals: 0,
      },
      {
        key: 'shift',
        label: 'Коэффициент a в √(x²+ax)',
        min: 1,
        max: 6,
        step: 0.5,
        decimals: 1,
      },
    ],
    computeSensors: (params: Record<string, number>): SensorReading[] => {
      const x0 = clampNum(params.probeX ?? -14, -60, -4);
      const a = clampNum(params.shift ?? 3, 1, 6);
      const radicand = x0 * x0 + a * x0;
      const defined = radicand >= 0;

      const realVal = defined ? Math.sqrt(radicand) / x0 : NaN;
      const bugVal = defined ? Math.sqrt(1 + a / x0) : NaN;

      return [
        {
          label: `Значение в x₀ = ${x0.toFixed(0)} (a = ${a.toFixed(1)})`,
          bugValue: defined ? `+${bugVal.toFixed(4)}` : 'вне ОДЗ (x²+ax < 0)',
          realityValue: defined ? realVal.toFixed(4) : 'вне ОДЗ (x²+ax < 0)',
          status: defined ? 'danger' : 'warn',
        },
        {
          label: 'Раскрытие √(x²)',
          bugValue: 'x < 0 (потерян модуль)',
          realityValue: '|x| = -x > 0',
          status: 'danger',
        },
        {
          label: 'Предел при x → -∞',
          bugValue: '+1.0000',
          realityValue: '-1.0000',
          status: 'danger',
        },
      ];
    },
  },

  {
    id: 'math-newton-leibniz',
    subject: 'math',
    title: 'Ньютон-Лейбниц через разрыв',
    shortTag: 'Матан · Интегралы',
    trapLabel: 'Слепая формула Ньютона-Лейбница',
    difficulty: 3,
    rkTopic: 'РК-2 · Несобственные интегралы II рода',
    problemText:
      'Вычислите интеграл от положительной функции 1/x² на отрезке [-1, 1], проходящем через точку разрыва x = 0.',
    problemTex: '\\int_{-1}^{1} \\frac{dx}{x^2}',
    bugSummary:
      'Формула Ньютона-Лейбница применена на отрезке с бесконечным разрывом в x = 0, что дало абсурдный отрицательный ответ -2.',
    steps: [
      {
        id: 'mnl-1',
        stepNumber: 1,
        title: 'Нахождение первообразной',
        tex: '\\int \\frac{dx}{x^2} = -\\frac{1}{x} + C',
        note: 'Ищем первообразную для степенной функции x⁻².',
        isBug: false,
        wrongClickHint:
          'Функция F(x) = -1/x действительно является первообразной для 1/x² на каждом интервале, не содержащем ноль.',
      },
      {
        id: 'mnl-2',
        stepNumber: 2,
        title: 'Применение формулы Ньютона-Лейбница',
        tex: '\\int_{-1}^{1} \\frac{dx}{x^2} = \\left[-\\frac{1}{x}\\right]_{-1}^{1}',
        note: 'Записываем приращение первообразной от -1 до 1.',
        isBug: true,
        bugRevealTitle: 'Ошибка найдена: разрыв внутри отрезка [-1, 1]',
        bugRevealBody:
          'Формула Ньютона-Лейбница справедлива только для функций, непрерывных на всём отрезке интегрирования. В точке x = 0 функция 1/x² не ограничена, поэтому здесь скрыт несобственный интеграл II рода.',
      },
      {
        id: 'mnl-3',
        stepNumber: 3,
        title: 'Подстановка граничных точек',
        tex: '\\left(-\\frac{1}{1}\\right) - \\left(-\\frac{1}{-1}\\right) = -1 - 1',
        note: 'Вычисляем значения F(1) и F(-1).',
        isBug: false,
        wrongClickHint:
          'Значения F(1) = -1 и F(-1) = 1 вычислены верно. Ошибка заключается в самой попытке связать интеграл на [-1, 1] с разностью F(1) - F(-1).',
      },
      {
        id: 'mnl-4',
        stepNumber: 4,
        title: 'Отрицательная площадь',
        tex: '\\int_{-1}^{1} \\frac{dx}{x^2} = -2',
        note: 'Получаем число -2 для строго положительной функции.',
        isBug: false,
        wrongClickHint:
          'Равенство -1 - 1 = -2 арифметически верно. Отрицательный ответ лишь доказывает, что формулу Ньютона-Лейбница нельзя было применять на шаге 2.',
      },
    ],
    patches: [
      {
        id: 'mnl-p1',
        label: 'Разбить интеграл в x = 0 на два несобственных с независимыми ε₁, ε₂ → 0⁺',
        tex: '\\lim_{\\varepsilon_1 \\to 0^+}\\int_{-1}^{-\\varepsilon_1}\\frac{dx}{x^2} + \\lim_{\\varepsilon_2 \\to 0^+}\\int_{\\varepsilon_2}^{1}\\frac{dx}{x^2} = (+\\infty) + (+\\infty) = +\\infty',
        isCorrect: true,
        feedback:
          'Верно! По определению несобственного интеграла II рода разрыв x = 0 разбивается на два независимых предела (а не симметричный v.p.). Оба слагаемых расходятся к +∞.',
      },
      {
        id: 'mnl-p2',
        label: 'Взять модуль от результата из-за положительности',
        tex: '\\int_{-1}^{1} \\frac{dx}{x^2} = |-2| = 2',
        isCorrect: false,
        feedback:
          'Площадь под гиперболой 1/x² возле x = 0 не равна 2 — она неограниченно растёт. Модуль не исправляет незаконное применение формулы через разрыв.',
      },
      {
        id: 'mnl-p3',
        label: 'Сократить симметричные вклады по Коши',
        tex: '\\text{v.p.}\\int_{-1}^{1} \\frac{dx}{x^2} = 0',
        isCorrect: false,
        feedback:
          'Функция 1/x² чётная и положительная по обе стороны от нуля. Левый и правый вклады складываются (+∞ + ∞), а не компенсируют друг друга.',
      },
    ],
    rkRule:
      'Перед применением формулы Ньютона-Лейбница проверьте непрерывность подынтегральной функции на всём [a, b]. И сразу проверяйте знак ответа: интеграл от положительной функции не может быть меньше нуля.',
    defaultParams: {
      eps: 0.22,
    },
    paramControls: [
      {
        key: 'eps',
        label: 'Вырез вокруг разрыва ε',
        min: 0.04,
        max: 0.7,
        step: 0.02,
        decimals: 2,
      },
    ],
    computeSensors: (params: Record<string, number>): SensorReading[] => {
      const eps = clampNum(params.eps ?? 0.22, 0.04, 0.7);
      const partialIntegral = 2 * (1 / eps - 1);

      return [
        {
          label: `Усечённый интеграл (ε = ${eps.toFixed(2)})`,
          bugValue: '-2.00 (фикс.)',
          realityValue: `+${partialIntegral.toFixed(2)}`,
          status: 'danger',
        },
        {
          label: 'Знак площади (1/x² > 0)',
          bugValue: 'отриц. (−)',
          realityValue: 'полож. (+)',
          status: 'danger',
        },
        {
          label: 'Предел при ε → 0⁺',
          bugValue: '-2',
          realityValue: '+∞ (расходится)',
          status: 'danger',
        },
      ];
    },
  },
];

import type { DebugCase } from './types';

const G = 9.81;

/** Exact nonlinear pendulum period T via Arithmetic-Geometric Mean (AGM). */
function computePendulumPeriod(lengthMeters: number, theta0Rad: number): number {
  const t0 = 2 * Math.PI * Math.sqrt(lengthMeters / G);
  const halfAngle = Math.min(Math.max(Math.abs(theta0Rad) / 2, 0), Math.PI / 2 - 1e-4);
  let a = 1;
  let b = Math.cos(halfAngle);
  for (let i = 0; i < 6; i++) {
    const nextA = 0.5 * (a + b);
    const nextB = Math.sqrt(a * b);
    a = nextA;
    b = nextB;
  }
  return t0 / a;
}

export const PHYSICS_CASES: DebugCase[] = [
  {
    id: 'phys-static-friction',
    subject: 'physics',
    title: 'Брусок на наклонной плоскости',
    shortTag: 'Трение покоя',
    trapLabel: 'Слепая подстановка μN',
    difficulty: 1,
    rkTopic: 'РК-1 · Динамика и законы трения',
    problemText:
      'На наклонной плоскости с углом α = 20° лежит брусок массы m = 2 кг. Коэффициент трения μ = 0.5. Найдите ускорение бруска и силу трения (g = 9.81 м/с²).',
    problemTex:
      '\\begin{gathered}\\alpha = 20^\\circ,\\quad m = 2\\text{ кг},\\quad \\mu = 0.5,\\\\ g = 9.81\\text{ м/с}^2 \\implies a = ?,\\; F_{\\text{тр}} = ?\\end{gathered}',
    bugSummary:
      'Потолок трения скольжения μN подставили прямо в уравнение движения без проверки порога покоя, и по расчёту брусок сам поехал вверх по склону.',
    steps: [
      {
        id: 'psf-1',
        stepNumber: 1,
        title: 'Проекции второго закона Ньютона',
        tex: 'Oy:\\; N - mg\\cos\\alpha = 0 \\implies N = mg\\cos\\alpha; \\qquad Ox:\\; ma = mg\\sin\\alpha - F_{\\text{тр}}',
        note: 'Ось Ox направлена вниз вдоль склона, ось Oy перпендикулярна плоскости.',
        isBug: false,
        wrongClickHint:
          'Оси выбраны корректно, перпендикулярно опоре ускорения нет, поэтому N = mg cos α и уравнения Ньютона записаны верно.',
      },
      {
        id: 'psf-2',
        stepNumber: 2,
        title: 'Подстановка закона трения в уравнение движения',
        tex: 'F_{\\text{тр}} = \\mu N = \\mu mg\\cos\\alpha \\implies a = g(\\sin\\alpha - \\mu\\cos\\alpha) \\approx -1.25\\text{ м/с}^2',
        note: 'Считаем силу трения равной μN сразу при записи движения вдоль оси Ox.',
        isBug: true,
        bugRevealTitle: 'Трение покоя перепутано с трением скольжения',
        bugRevealBody:
          'Величина μN задаёт только максимум силы трения покоя. Пока скатывающая составляющая mg sin α не превышает μN, трение покоя подстраивается под неё (F_тр = mg sin α) и не может разогнать брусок вверх по склону.',
      },
      {
        id: 'psf-3',
        stepNumber: 3,
        title: 'Численный расчёт нормальной реакции опоры',
        tex: 'N = 2 \\cdot 9.81 \\cdot \\cos 20^\\circ \\approx 18.44\\text{ Н}',
        note: 'Находим силу нормального давления бруска на наклонную плоскость.',
        isBug: false,
        wrongClickHint:
          'Арифметика нормальной реакции опоры здесь точна: N действительно около 18.44 Н при α = 20°.',
      },
      {
        id: 'psf-4',
        stepNumber: 4,
        title: 'Оценка предельного значения трения скольжения',
        tex: 'F_{\\text{тр.макс}} = \\mu N = 0.5 \\cdot 18.44 \\approx 9.22\\text{ Н}',
        note: 'Вычисляем верхнюю границу силы трения для заданных μ и α.',
        isBug: false,
        wrongClickHint:
          'Само предельное значение μN = 9.22 Н вычислено верно. Ошибка была раньше: это порог срыва, а не действующая сила в покое.',
      },
    ],
    patches: [
      {
        id: 'psf-p1',
        label: 'Проверять условие покоя tan α ≤ μ перед подстановкой μN',
        tex: '\\text{Если } \\tan\\alpha \\le \\mu:\\; a = 0,\\; F_{\\text{тр}} = mg\\sin\\alpha; \\quad \\text{если } \\tan\\alpha > \\mu:\\; a = g(\\sin\\alpha - \\mu\\cos\\alpha)',
        isCorrect: true,
        feedback:
          'Верно! При α = 20° имеем tan 20° ≈ 0.364 ≤ 0.5, значит скатывающая сила 6.71 Н меньше порога 9.22 Н. Брусок покоится, a = 0.',
      },
      {
        id: 'psf-p2',
        label: 'Взять модуль ускорения |a|, чтобы убрать знак минус',
        tex: 'a = |g(\\sin\\alpha - \\mu\\cos\\alpha)| \\approx 1.25\\text{ м/с}^2',
        isCorrect: false,
        feedback:
          'Смена знака не спасёт физику: при μ = 0.5 и α = 20° брусок вообще не движется, его реальное ускорение строго равно нулю.',
      },
      {
        id: 'psf-p3',
        label: 'Убрать μ из расчёта, так как брусок вначале покоится',
        tex: 'F_{\\text{тр}} = 0 \\implies a = g\\sin\\alpha \\approx 3.36\\text{ м/с}^2',
        isCorrect: false,
        feedback:
          'Трение покоя на шероховатой плоскости не равно нулю: именно оно удерживает брусок на склоне до угла срыва.',
      },
    ],
    rkRule:
      'В задачах с сухим трением всегда сначала сравнивай сдвигающую силу с порогом μN. Формула F_тр = μN работает только после срыва (или ровно на границе скольжения), иначе трение покоя равно сдвигающей силе, а ускорение нулевое.',
    defaultParams: { alpha: 20, mu: 0.5 },
    paramControls: [
      { key: 'alpha', label: 'Угол наклона α', unit: '°', min: 5, max: 55, step: 1, decimals: 0 },
      { key: 'mu', label: 'Коэффициент трения μ', min: 0.1, max: 0.9, step: 0.05, decimals: 2 },
    ],
    computeSensors: (params) => {
      const alpha = params.alpha ?? 20;
      const mu = params.mu ?? 0.5;
      const m = 2;
      const rad = (alpha * Math.PI) / 180;
      const sinA = Math.sin(rad);
      const cosA = Math.cos(rad);
      const tanA = Math.tan(rad);

      const aBug = G * (sinA - mu * cosA);
      const isSliding = tanA > mu;
      const aReal = isSliding ? aBug : 0;

      const fGravX = m * G * sinA;
      const fMax = mu * m * G * cosA;
      const fReal = isSliding ? fMax : fGravX;
      const ratio = mu > 0 ? tanA / mu : 99;

      return [
        {
          label: 'Ускорение a',
          bugValue: `${aBug.toFixed(2)} м/с²`,
          realityValue: `${aReal.toFixed(2)} м/с²`,
          status: aBug < -0.005 ? 'danger' : 'ok',
        },
        {
          label: 'Сила трения F_тр',
          bugValue: `${fMax.toFixed(2)} Н`,
          realityValue: `${fReal.toFixed(2)} Н`,
          status: isSliding ? 'ok' : 'warn',
        },
        {
          label: 'Порог tan α / μ',
          bugValue: 'игнорируется',
          realityValue: `${ratio.toFixed(2)} (${isSliding ? 'срыв' : 'покой'})`,
          status: isSliding ? 'warn' : 'ok',
        },
      ];
    },
  },
  {
    id: 'phys-inelastic-energy',
    subject: 'physics',
    title: 'Абсолютно неупругий удар тележек',
    shortTag: 'ЗСЭ vs ЗСИ',
    trapLabel: 'Сохранение энергии при слипании',
    difficulty: 1,
    rkTopic: 'РК-1 · Законы сохранения импульса и энергии',
    problemText:
      'Тележка массы m₁ = 2 кг со скоростью v₁ = 6 м/с налетает на покоящуюся тележку массы m₂ = 2 кг и сцепляется с ней. Найдите скорость после удара u и выделившееся тепло Q.',
    problemTex:
      '\\begin{gathered}m_1 = 2\\text{ кг},\\quad v_1 = 6\\text{ м/с},\\quad m_2 = 2\\text{ кг},\\\\ v_2 = 0 \\implies u = ?,\\; Q = ?\\end{gathered}',
    bugSummary:
      'К абсолютно неупругому столкновению применили сохранение кинетической энергии вместо импульса, создав +41% лишнего импульса из воздуха.',
    steps: [
      {
        id: 'pie-1',
        stepNumber: 1,
        title: 'Импульс и энергия системы до удара',
        tex: 'p_0 = m_1 v_1 = 12\\text{ кг}\\cdot\\text{м/с}, \\qquad E_{k0} = \\frac{m_1 v_1^2}{2} = 36\\text{ Дж}',
        note: 'Вторая тележка покоится, поэтому её вклад в начальный импульс и энергию нулевой.',
        isBug: false,
        wrongClickHint:
          'Начальные значения импульса и кинетической энергии до удара вычислены совершенно точно.',
      },
      {
        id: 'pie-2',
        stepNumber: 2,
        title: 'Определение скорости сцепки через кинетическую энергию',
        tex: '\\frac{m_1 v_1^2}{2} = \\frac{(m_1 + m_2)u^2}{2} \\implies u = v_1\\sqrt{\\frac{m_1}{m_1 + m_2}} \\approx 4.24\\text{ м/с}',
        note: 'Приравниваем механическую энергию до и после столкновения.',
        isBug: true,
        bugRevealTitle: 'При неупругом ударе механическая энергия не сохраняется',
        bugRevealBody:
          'При пластической деформации и сцепке часть кинетической энергии необратимо переходит в тепло и звук. Зато внешние горизонтальные силы отсутствуют, поэтому строго сохраняется полный импульс системы.',
      },
      {
        id: 'pie-3',
        stepNumber: 3,
        title: 'Проверка замкнутости вдоль горизонтальной оси',
        tex: '\\sum F_{\\text{внеш}, x} = 0 \\implies \\frac{dp_x}{dt} = 0',
        note: 'Силы тяжести и реакции рельсов компенсируют друг друга по вертикали.',
        isBug: false,
        wrongClickHint:
          'Горизонтальная проекция внешних сил действительно равна нулю, и именно это обосновывает сохранение импульса.',
      },
      {
        id: 'pie-4',
        stepNumber: 4,
        title: 'Контрольный подсчёт импульса после сцепки',
        tex: 'p_{\\text{после}} = (m_1 + m_2)u',
        note: 'Записываем общий импульс двух сцепленных тележек со скоростью u.',
        isBug: false,
        wrongClickHint:
          'Сама формула p_после = (m₁ + m₂)u верна. Подстановка ошибочного u из шага 2 даёт 16.97 > 12 кг·м/с и сразу вскрывает подмену закона.',
      },
    ],
    patches: [
      {
        id: 'pie-p1',
        label: 'Сохранить импульс, а потерю энергии записать в тепло Q',
        tex: 'u = \\frac{m_1 v_1}{m_1 + m_2}, \\qquad Q = E_{k0} - E_{k1} = \\frac{m_1 m_2}{2(m_1 + m_2)}v_1^2',
        isCorrect: true,
        feedback:
          'Точно! При m₁ = m₂ = 2 кг и v₁ = 6 м/с скорость сцепки u = 3.00 м/с, импульс сохраняется (12 кг·м/с), а ровно половина энергии Q = 18 Дж переходит в тепло.',
      },
      {
        id: 'pie-p2',
        label: 'Усреднить скорости двух тележек по числу тел',
        tex: 'u = \\frac{v_1 + v_2}{2} = 3\\text{ м/с}',
        isCorrect: false,
        feedback:
          'Простое среднее арифметическое скоростей совпало с ответом лишь из-за равенства масс m₁ = m₂. Измени m₁ или m₂ на слайдере, и эта формула нарушит закон сохранения импульса.',
      },
      {
        id: 'pie-p3',
        label: 'Принять u = 0, так как энергия полностью ушла в деформацию',
        tex: 'u = 0, \\qquad Q = \\frac{m_1 v_1^2}{2}',
        isCorrect: false,
        feedback:
          'Остановка всей сцепки обнулила бы суммарный импульс системы без внешней силы. Полностью потерять можно только относительную кинетическую энергию в системе центра масс.',
      },
    ],
    rkRule:
      'Неупругий удар: всегда начинай с закона сохранения импульса m₁v₁ + m₂v₂ = (m₁ + m₂)u. Только после нахождения u считай потерянную механическую энергию Q = E_k0 - E_k1.',
    defaultParams: { m1: 2, m2: 2, v1: 6 },
    paramControls: [
      { key: 'm1', label: 'Масса m₁', unit: 'кг', min: 1, max: 6, step: 0.5, decimals: 1 },
      { key: 'm2', label: 'Масса m₂', unit: 'кг', min: 1, max: 6, step: 0.5, decimals: 1 },
      { key: 'v1', label: 'Скорость v₁', unit: 'м/с', min: 2, max: 10, step: 0.5, decimals: 1 },
    ],
    computeSensors: (params) => {
      const m1 = Math.max(0.1, params.m1 ?? 2);
      const m2 = Math.max(0.1, params.m2 ?? 2);
      const v1 = Math.max(0, params.v1 ?? 6);
      const totalM = m1 + m2;

      const uReal = (m1 * v1) / totalM;
      const uBug = v1 * Math.sqrt(m1 / totalM);

      const p0 = m1 * v1;
      const pBug = totalM * uBug;
      const pExcessPct = p0 > 0 ? ((pBug - p0) / p0) * 100 : 0;

      const qReal = (m1 * m2 * v1 * v1) / (2 * totalM);

      return [
        {
          label: 'Скорость сцепки u',
          bugValue: `${uBug.toFixed(2)} м/с`,
          realityValue: `${uReal.toFixed(2)} м/с`,
          status: 'danger',
        },
        {
          label: 'Импульс p_после',
          bugValue: `${pBug.toFixed(2)} (+${pExcessPct.toFixed(0)}%)`,
          realityValue: `${p0.toFixed(2)} кг·м/с`,
          status: 'danger',
        },
        {
          label: 'Выделенное тепло Q',
          bugValue: '0.00 Дж (игнор)',
          realityValue: `${qReal.toFixed(2)} Дж`,
          status: 'warn',
        },
      ];
    },
  },
  {
    id: 'phys-pendulum-angle',
    subject: 'physics',
    title: 'Математический маятник при большом отклонении',
    shortTag: 'Нелинейный период',
    trapLabel: 'sin θ ≈ θ при θ₀ = 80°',
    difficulty: 2,
    rkTopic: 'РК-2 · Колебания и нелинейные уравнения',
    problemText:
      'Математический маятник длины L = 1.0 м отклонили на большой угол θ₀ = 80° и отпустили без начальной скорости. Найдите период колебаний T.',
    problemTex:
      '\\begin{gathered}L = 1.0\\text{ м},\\quad \\theta_0 = 80^\\circ \\approx 1.40\\text{ рад},\\\\ \\ddot{\\theta} = -\\frac{g}{L}\\sin\\theta \\implies T = ?\\end{gathered}',
    bugSummary:
      'Линеаризацию sin θ ≈ θ применили при θ₀ = 80°: формула Гюйгенса занижает период на 14%, а фаза линейной модели быстро убегает вперёд.',
    steps: [
      {
        id: 'ppa-1',
        stepNumber: 1,
        title: 'Точное уравнение вращательного движения',
        tex: 'mL^2\\ddot{\\theta} = -mgL\\sin\\theta \\implies \\ddot{\\theta} + \\frac{g}{L}\\sin\\theta = 0',
        note: 'Момент силы тяжести пропорционален синусу угла отклонения θ.',
        isBug: false,
        wrongClickHint:
          'Уравнение динамики маятника записано абсолютно точно, без приближений.',
      },
      {
        id: 'ppa-2',
        stepNumber: 2,
        title: 'Замена синуса на угол при θ₀ = 80°',
        tex: '\\sin\\theta \\approx \\theta \\implies \\ddot{\\theta} + \\frac{g}{L}\\theta = 0 \\implies T = T_0 = 2\\pi\\sqrt{\\frac{L}{g}} \\approx 2.01\\text{ с}',
        note: 'Считаем малые колебания точными во всём диапазоне до θ₀ = 80°.',
        isBug: true,
        bugRevealTitle: 'Граница малоуглового приближения грубо нарушена',
        bugRevealBody:
          'Эквивалентность sin θ ~ θ держится в пределах ~1% только до 15°. При θ₀ = 80° ≈ 1.40 рад угол превышает sin(1.40) = 0.985 на +41.8%, возвращающая сила слабее линейной, и маятник качается заметно медленнее.',
      },
      {
        id: 'ppa-3',
        stepNumber: 3,
        title: 'Контроль размерности циклической частоты',
        tex: '\\omega_0 = \\sqrt{\\frac{g}{L}}, \\qquad [\\omega_0] = \\sqrt{\\frac{\\text{м/с}^2}{\\text{м}}} = \\text{с}^{-1}',
        note: 'Проверяем размерность параметра ω₀ перед подстановкой.',
        isBug: false,
        wrongClickHint:
          'Размерность циклической частоты с⁻¹ проверена верно.',
      },
      {
        id: 'ppa-4',
        stepNumber: 4,
        title: 'Закон сохранения энергии для маятника',
        tex: '\\frac{1}{2}mL^2\\dot{\\theta}^2 + mgL(1 - \\cos\\theta) = mgL(1 - \\cos\\theta_0)',
        note: 'Записываем первый интеграл нелинейного уравнения движения.',
        isBug: false,
        wrongClickHint:
          'Интеграл энергии верен для любого угла θ₀, именно из него получается точный эллиптический интеграл для периода T.',
      },
    ],
    patches: [
      {
        id: 'ppa-p1',
        label: 'Учитывать нелинейность sin θ и поправку к периоду при больших углах',
        tex: '\\ddot{\\theta} = -\\frac{g}{L}\\sin\\theta, \\qquad T \\approx T_0\\left(1 + \\frac{\\theta_0^2}{16} + \\frac{11\\theta_0^4}{3072}\\right) \\approx 2.28\\text{ с}',
        isCorrect: true,
        feedback:
          'Верно! Для θ₀ = 80° ≈ 1.396 рад поправка даёт +13.7%, период вырастает с 2.01 с до 2.28 с, что точно совпадает с численным интегрированием.',
      },
      {
        id: 'ppa-p2',
        label: 'Ввести убывание периода при росте θ₀ за счёт большей скорости внизу',
        tex: 'T \\approx T_0\\left(1 - \\frac{\\theta_0^2}{16}\\right)',
        isCorrect: false,
        feedback:
          'Знак поправки обратный: поскольку sin θ < θ при θ > 0, реальная возвращающая сила слабее линейной kx, значит колебание замедляется и период растёт.',
      },
      {
        id: 'ppa-p3',
        label: 'Заменить sin θ на tan θ при углах больше 45°',
        tex: '\\ddot{\\theta} + \\frac{g}{L}\\tan\\theta = 0',
        isCorrect: false,
        feedback:
          'Момент силы тяжести всегда пропорционален sin θ, а не tan θ. Подмена на tan θ делает силу бесконечной при 90°.',
      },
    ],
    rkRule:
      'Изохронность маятника T₀ = 2π√(L/g) действует лишь при θ₀ ≲ 15° (ошибка < 1%). Для больших отклонений используй поправку T ≈ T₀(1 + θ₀²/16 + 11θ₀⁴/3072) или точное уравнение θ̈ = -(g/L)sin θ.',
    crossLinkCaseId: 'math-equiv-sum',
    crossLinkReason:
      'Причина ошибки лежит в матанализе: эквивалентность sin θ ~ θ работает лишь при θ → 0, а при θ₀ = 1.40 рад отброшенный кубический член θ³/6 даёт гигантский промах.',
    defaultParams: { theta0: 80, length: 1.0 },
    paramControls: [
      { key: 'theta0', label: 'Угол отклонения θ₀', unit: '°', min: 10, max: 130, step: 5, decimals: 0 },
      { key: 'length', label: 'Длина нити L', unit: 'м', min: 0.5, max: 2.0, step: 0.1, decimals: 1 },
    ],
    computeSensors: (params) => {
      const theta0Deg = params.theta0 ?? 80;
      const length = Math.max(0.1, params.length ?? 1.0);
      const theta0Rad = (theta0Deg * Math.PI) / 180;

      const t0 = 2 * Math.PI * Math.sqrt(length / G);
      const tReal = computePendulumPeriod(length, theta0Rad);
      const periodErrPct = ((tReal - t0) / t0) * 100;

      const sinVal = Math.sin(theta0Rad);
      const approxErrPct = sinVal > 1e-4 ? ((theta0Rad - sinVal) / sinVal) * 100 : 0;

      return [
        {
          label: 'Период колебаний T',
          bugValue: `${t0.toFixed(2)} с`,
          realityValue: `${tReal.toFixed(2)} с`,
          status: periodErrPct > 2 ? 'danger' : 'ok',
        },
        {
          label: 'Сдвиг периода ΔT/T₀',
          bugValue: '0.0% (мнимо)',
          realityValue: `+${periodErrPct.toFixed(1)}%`,
          status: periodErrPct > 5 ? 'danger' : periodErrPct > 1.5 ? 'warn' : 'ok',
        },
        {
          label: 'Промах θ₀ против sin θ₀',
          bugValue: 'игнорируется',
          realityValue: `+${approxErrPct.toFixed(1)}%`,
          status: approxErrPct > 5 ? 'warn' : 'ok',
        },
      ];
    },
  },
  {
    id: 'phys-loop-the-loop',
    subject: 'physics',
    title: 'Мёртвая петля и условие отрыва',
    shortTag: 'Односторонняя связь',
    trapLabel: 'v_min = 0 наверху петли',
    difficulty: 2,
    rkTopic: 'РК-1 · Динамика криволинейного движения',
    problemText:
      'Шарик скатывается без трения с горки высоты h и входит в вертикальную мёртвую петлю радиуса R = 1.0 м. Найдите минимальную высоту старта h_min для прохождения петли без отрыва.',
    problemTex:
      '\\begin{gathered}R = 1.0\\text{ м},\\quad h = 2.1 R,\\\\ N \\ge 0 \\implies h_{\\min} = ?\\end{gathered}',
    bugSummary:
      'Решили, что наверху петли достаточно нулевой скорости (h_min = 2R), забыв: жёлоб не умеет тянуть шарик вверх, и при h < 2.5R шарик срывается в свободное падение.',
    steps: [
      {
        id: 'pltl-1',
        stepNumber: 1,
        title: 'Закон сохранения энергии от старта до вершины',
        tex: 'mgh = mg(2R) + \\frac{1}{2}mv_{\\text{верх}}^2',
        note: 'Трение отсутствует, поэтому полная механическая энергия постоянна на всей траектории.',
        isBug: false,
        wrongClickHint:
          'Закон сохранения энергии между стартом и верхней точкой записан верно.',
      },
      {
        id: 'pltl-2',
        stepNumber: 2,
        title: 'Условие прохождения верхней точки петли',
        tex: 'v_{\\text{верх, мин}} = 0 \\implies mgh_{\\min} = mg(2R) \\implies h_{\\min} = 2R',
        note: 'Полагаем, что шарику достаточно просто дотянуться до высоты 2R.',
        isBug: true,
        bugRevealTitle: 'При v = 0 наверху шарик отрывается ещё на подлёте',
        bugRevealBody:
          'Рельс петли работает как односторонняя связь: он давит на шарик только вниз (N ≥ 0). В верхней точке mg + N = mv²/R, поэтому при N ≥ 0 скорость обязана быть не меньше √(gR). При 2R ≤ h < 2.5R шарик отрывается раньше вершины на угле cos ψ = 2(h/R - 1)/3.',
      },
      {
        id: 'pltl-3',
        stepNumber: 3,
        title: 'Скорость шарика в нижней точке петли',
        tex: 'v_{\\text{низ}} = \\sqrt{2gh}',
        note: 'Переводим начальную потенциальную энергию в кинетическую на нулевом уровне.',
        isBug: false,
        wrongClickHint:
          'Формула скорости в самой нижней точке петли абсолютно точна.',
      },
      {
        id: 'pltl-4',
        stepNumber: 4,
        title: 'Реакция опоры в нижней точке входа',
        tex: 'N_{\\text{низ}} - mg = \\frac{mv_{\\text{низ}}^2}{R} \\implies N_{\\text{низ}} = mg\\left(1 + \\frac{2h}{R}\\right)',
        note: 'Контрольная проверка перегрузки на дне петли.',
        isBug: false,
        wrongClickHint:
          'В нижней точке ускорение направлено вверх, поэтому N_низ = mg(1 + 2h/R) верно.',
      },
    ],
    patches: [
      {
        id: 'pltl-p1',
        label: 'Потребовать N ≥ 0 в верхней точке: v_min = √(gR) и h_min = 2.5R',
        tex: '\\frac{mv^2}{R} = mg + N \\ge mg \\implies v_{\\min} = \\sqrt{gR}, \\qquad h_{\\min} = 2R + \\frac{v_{\\min}^2}{2g} = 2.5R',
        isCorrect: true,
        feedback:
          'Безупречно! Необходимая в вершине кинетическая энергия mgR/2 добавляет ещё 0.5R к высоте старта, давая классический ответ h_min = 2.5R.',
      },
      {
        id: 'pltl-p2',
        label: 'Заложить запас на трение воздуха +10%, приняв h_min = 2.2R',
        tex: 'h_{\\min} = 2.2R',
        isCorrect: false,
        feedback:
          'Дело не в воздухе: даже в идеальном вакууме без трения при h = 2.2R шарик оторвётся на угле ψ ≈ 36.9° от вертикали, не дойдя до верхней точки.',
      },
      {
        id: 'pltl-p3',
        label: 'Приравнять N = mg в верхней точке, получив v_min = √(2gR)',
        tex: '\\frac{mv^2}{R} = 2mg \\implies h_{\\min} = 3R',
        isCorrect: false,
        feedback:
          'В предельный момент прохождения шарик едва касается рельса (N = 0), а не давит с силой mg. Требование N = mg даёт завышенную высоту 3R.',
      },
    ],
    rkRule:
      'Для любой внутренней петли или сферы связь односторонняя: N ≥ 0. Отрыв происходит в точке, где N обнуляется (mv²/R = mg cos ψ), а минимальная высота старта равна 2.5R.',
    defaultParams: { hRatio: 2.1 },
    paramControls: [
      { key: 'hRatio', label: 'Высота старта h / R', unit: 'R', min: 1.5, max: 3.2, step: 0.1, decimals: 1 },
    ],
    computeSensors: (params) => {
      const hRatio = params.hRatio ?? 2.1;
      const nTopBug = 2 * hRatio - 5;
      const passesLoop = hRatio >= 2.5;
      const cosPsi = Math.min(1, Math.max(-1, (2 / 3) * (hRatio - 1)));
      const psiDeg = (Math.acos(cosPsi) * 180) / Math.PI;

      return [
        {
          label: 'Мин. высота h_min',
          bugValue: '2.00 R',
          realityValue: '2.50 R',
          status: passesLoop ? 'ok' : 'danger',
        },
        {
          label: 'Реакция наверху N/(mg)',
          bugValue: hRatio >= 2.0 ? `${nTopBug.toFixed(2)}${nTopBug < 0 ? ' (< 0!)' : ''}` : 'не долетает',
          realityValue: passesLoop ? `${nTopBug.toFixed(2)}` : '0.00 (отрыв)',
          status: passesLoop ? 'ok' : 'danger',
        },
        {
          label: 'Угол отрыва ψ от верха',
          bugValue: 'игнорируется',
          realityValue: passesLoop ? 'нет (пройдена)' : `${psiDeg.toFixed(1)}°`,
          status: passesLoop ? 'ok' : 'warn',
        },
      ];
    },
  },
];

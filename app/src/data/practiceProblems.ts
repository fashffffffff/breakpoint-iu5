import type { PracticeProblem } from './types';

export const PRACTICE_PROBLEMS: PracticeProblem[] = [
  {
    id: 'prac-math-limit-equiv',
    subject: 'math',
    title: 'Предел разности с логарифмом',
    topicTag: 'РК-1 · Пределы и эквивалентности',
    difficulty: 2,
    problemText:
      'Вычислите предел отношения (ln(1 + x) − x) к (1 − cos x) при x → 0.',
    problemTex: '\\lim_{x \\to 0} \\frac{\\ln(1 + x) - x}{1 - \\cos x}',
    hints: [
      'При x → 0 имеем ln(1 + x) ~ x, поэтому в числителе главные члены x − x взаимно уничтожаются.',
      'Разложите ln(1 + x) по формуле Маклорена до x², а знаменатель замените на эквивалентную x² / 2.',
      'Соберите коэффициент при x² в числителе и поделите на коэффициент в знаменателе.',
    ],
    options: [
      {
        id: 'pmle-a',
        label: '−1',
        tex: '-1',
        isCorrect: true,
        feedback:
          'Верно! В числителе остаётся −x²/2 + o(x²), в знаменателе x²/2 + o(x²), их отношение стремится к −1.',
      },
      {
        id: 'pmle-b',
        label: '0',
        tex: '0',
        isCorrect: false,
        feedback:
          'Ошибка: подстановка ln(1 + x) ~ x в разность обнулила линейный член и скрыла слагаемое порядка x².',
      },
      {
        id: 'pmle-c',
        label: '+1',
        tex: '1',
        isCorrect: false,
        feedback:
          'Потерян знак минус в разложении логарифма: ln(1 + x) = x − x²/2 + o(x²), а не x + x²/2.',
      },
      {
        id: 'pmle-d',
        label: '−1/2',
        tex: '-\\frac{1}{2}',
        isCorrect: false,
        feedback:
          'Проверьте знаменатель: при x → 0 функция 1 − cos x эквивалентна x²/2, а не x².',
      },
    ],
    solutionSteps: [
      {
        label: 'Разложение числителя до первого несокращающегося члена',
        tex: '\\begin{gathered}\\ln(1+x) = x - \\frac{x^2}{2} + o(x^2) \\\\ \\ln(1+x) - x = -\\frac{x^2}{2} + o(x^2)\\end{gathered}',
      },
      {
        label: 'Эквивалентность в знаменателе и вычисление предела',
        tex: '\\begin{gathered}1 - \\cos x = \\frac{x^2}{2} + o(x^2) \\\\ \\lim_{x \\to 0} \\frac{-\\frac{x^2}{2} + o(x^2)}{\\frac{x^2}{2} + o(x^2)} = -1\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-limits-equiv',
    linkedDebugCaseId: 'math-equiv-sum',
  },

  {
    id: 'prac-math-limit-sqrt',
    subject: 'math',
    title: 'Иррациональный предел при x → −∞',
    topicTag: 'РК-1 · Бесконечность и знак корня',
    difficulty: 2,
    problemText:
      'Вычислите предел дроби (√(4x² − 5x) + x) / (3x − 2) при стремлении x к минус бесконечности.',
    problemTex: '\\lim_{x \\to -\\infty} \\frac{\\sqrt{4x^2 - 5x} + x}{3x - 2}',
    hints: [
      'Вынесите x² за скобку внутри квадратного корня и вспомните, чему равно √(x²).',
      'Поскольку x → −∞, переменная x отрицательна, поэтому |x| = −x.',
      'Вынесите x в числителе и знаменателе, сократите и перейдите к пределу при 1/x → 0.',
    ],
    options: [
      {
        id: 'pmls-a',
        label: '−1/3',
        tex: '-\\frac{1}{3}',
        isCorrect: true,
        feedback:
          'Верно! При x < 0 корень даёт −2x + o(x), поэтому в числителе −2x + x = −x, а в знаменателе 3x, что даёт −1/3.',
      },
      {
        id: 'pmls-b',
        label: '1',
        tex: '1',
        isCorrect: false,
        feedback:
          'Потерян модуль при извлечении √(x²): вы записали +2x вместо −2x и получили (2x + x)/(3x) = 1.',
      },
      {
        id: 'pmls-c',
        label: '1/3',
        tex: '\\frac{1}{3}',
        isCorrect: false,
        feedback:
          'Сбился знак при сокращении на отрицательный x: сам корень положителен (−2x > 0), а знаменатель 3x отрицателен.',
      },
      {
        id: 'pmls-d',
        label: '2/3',
        tex: '\\frac{2}{3}',
        isCorrect: false,
        feedback:
          'Потеряно слагаемое +x в числителе и знак при раскрытии модуля |x| = −x.',
      },
    ],
    solutionSteps: [
      {
        label: 'Вынесение |x| = −x из-под корня при x < 0',
        tex: '\\begin{gathered}\\sqrt{4x^2 - 5x} = |x|\\sqrt{4 - \\frac{5}{x}} = -x\\sqrt{4 - \\frac{5}{x}}\\end{gathered}',
      },
      {
        label: 'Сокращение на x и предельный переход',
        tex: '\\begin{gathered}\\frac{-x\\sqrt{4 - \\frac{5}{x}} + x}{x\\left(3 - \\frac{2}{x}\\right)} = \\frac{1 - \\sqrt{4 - \\frac{5}{x}}}{3 - \\frac{2}{x}} \\xrightarrow{x \\to -\\infty} \\frac{1 - 2}{3} = -\\frac{1}{3}\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-lhopital',
    linkedDebugCaseId: 'math-sqrt-sign',
  },

  {
    id: 'prac-math-taylor',
    subject: 'math',
    title: 'Предел по формуле Маклорена',
    topicTag: 'РК-2 · Формула Тейлора',
    difficulty: 2,
    problemText:
      'Найдите предел отношения (sin x − x cos x) к x³ при x → 0 с помощью разложения по формуле Маклорена.',
    problemTex: '\\lim_{x \\to 0} \\frac{\\sin x - x\\cos x}{x^3}',
    hints: [
      'Знаменатель имеет степень x³, значит числитель нужно разложить с точностью до o(x³).',
      'Для x cos x достаточно разложить cos x до x², чтобы после умножения на x получить точность o(x³).',
      'Соберите коэффициенты при x и x³ в разности sin x − x cos x.',
    ],
    options: [
      {
        id: 'pmt-a',
        label: '1/3',
        tex: '\\frac{1}{3}',
        isCorrect: true,
        feedback:
          'Точно! (−1/6 + 1/2)x³ = (1/3)x³, поэтому предел равен 1/3.',
      },
      {
        id: 'pmt-b',
        label: '−1/6',
        tex: '-\\frac{1}{6}',
        isCorrect: false,
        feedback:
          'Вы учли x³/6 в синусе, но заменили cos x на 1, потеряв кубический член −x³/2 из произведения x cos x.',
      },
      {
        id: 'pmt-c',
        label: '−2/3',
        tex: '-\\frac{2}{3}',
        isCorrect: false,
        feedback:
          'Ошибка знака при раскрытии скобок: перед x cos x стоит минус, поэтому −(−x³/2) даёт +x³/2.',
      },
      {
        id: 'pmt-d',
        label: '0',
        tex: '0',
        isCorrect: false,
        feedback:
          'При линейной замене sin x ~ x и cos x ~ 1 члены x − x сокращаются, но кубические слагаемые не равны нулю.',
      },
    ],
    solutionSteps: [
      {
        label: 'Разложение sin x и x cos x до o(x³)',
        tex: '\\begin{gathered}\\sin x = x - \\frac{x^3}{6} + o(x^3) \\\\ x\\cos x = x\\left(1 - \\frac{x^2}{2} + o(x^2)\\right) = x - \\frac{x^3}{2} + o(x^3)\\end{gathered}',
      },
      {
        label: 'Подстановка в дробь и переход к пределу',
        tex: '\\begin{gathered}\\frac{\\left(x - \\frac{x^3}{6}\\right) - \\left(x - \\frac{x^3}{2}\\right) + o(x^3)}{x^3} = \\frac{\\frac{1}{3}x^3 + o(x^3)}{x^3} \\xrightarrow{x \\to 0} \\frac{1}{3}\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-derivatives',
    linkedDebugCaseId: 'math-equiv-sum',
  },

  {
    id: 'prac-math-extremum',
    subject: 'math',
    title: 'Локальный максимум функции x²e⁻ˣ',
    topicTag: 'РК-2 · Производная и экстремумы',
    difficulty: 2,
    problemText:
      'Найдите точку локального максимума функции f(x) = x²e⁻ˣ и значение функции в этой точке.',
    problemTex: 'f(x) = x^2 e^{-x} \\implies x_{\\max} = ?,\\; f(x_{\\max}) = ?',
    hints: [
      'Продифференцируйте произведение x² · e⁻ˣ и вынесите общие множители x и e⁻ˣ.',
      'Решите уравнение f\'(x) = 0, учитывая, что e⁻ˣ > 0 при любом действительном x.',
      'Проверьте знак производной слева и справа от найденных критических точек (или вычислите f\'\').',
    ],
    options: [
      {
        id: 'pme-a',
        label: 'x = 2, f(2) = 4/e²',
        tex: 'x_{\\max} = 2,\\quad f(2) = \\frac{4}{e^2}',
        isCorrect: true,
        feedback:
          'Верно! При переходе через x = 2 производная x(2 − x)e⁻ˣ меняет знак с «+» на «−», значит это локальный максимум.',
      },
      {
        id: 'pme-b',
        label: 'x = 0, f(0) = 0',
        tex: 'x_{\\max} = 0,\\quad f(0) = 0',
        isCorrect: false,
        feedback:
          'В точке x = 0 производная меняет знак с «−» на «+» (и f(x) ≥ 0 везде), так что x = 0 — локальный минимум, а не максимум.',
      },
      {
        id: 'pme-c',
        label: 'x = 2, f(2) = 2/e²',
        tex: 'x_{\\max} = 2,\\quad f(2) = \\frac{2}{e^2}',
        isCorrect: false,
        feedback:
          'Точка максимума найдена верно, но при вычислении f(2) забыт квадрат в x²: 2² · e⁻² = 4/e².',
      },
      {
        id: 'pme-d',
        label: 'Экстремумов нет, так как e⁻ˣ > 0',
        tex: 'e^{-x} > 0 \\implies \\text{нет экстремумов}',
        isCorrect: false,
        feedback:
          'Множитель e⁻ˣ действительно не обращается в ноль, но первый сомножитель x(2 − x) обнуляется при x = 0 и x = 2.',
      },
    ],
    solutionSteps: [
      {
        label: 'Нахождение производной и критических точек',
        tex: '\\begin{gathered}f\'(x) = 2xe^{-x} - x^2 e^{-x} = x(2 - x)e^{-x} = 0 \\\\ x_1 = 0,\\qquad x_2 = 2\\end{gathered}',
      },
      {
        label: 'Исследование знака f\'(x) и вычисление f(2)',
        tex: '\\begin{gathered}x \\in (0, 2):\\; f\'(x) > 0;\\qquad x \\in (2, +\\infty):\\; f\'(x) < 0 \\\\ x_{\\max} = 2,\\qquad f(2) = 2^2 e^{-2} = \\frac{4}{e^2}\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-derivatives',
  },

  {
    id: 'prac-math-improper-integral',
    subject: 'math',
    title: 'Несобственный интеграл II рода с особенностью на границе',
    topicTag: 'РК-2 · Несобственные интегралы',
    difficulty: 2,
    problemText:
      'Вычислите интеграл от 0 до 4 функции 1 / √(4 − x) или установите его расходимость.',
    problemTex: '\\int_{0}^{4} \\frac{dx}{\\sqrt{4 - x}}',
    hints: [
      'В точке x = 4 подынтегральная функция стремится к +∞, поэтому это несобственный интеграл II рода.',
      'Запишите предел ∫₀^{4−ε} (4 − x)^{−1/2} dx при ε → 0⁺.',
      'Найдите первообразную для (4 − x)^{−1/2}, не забыв про знак минус от дифференциала d(4 − x) = −dx.',
    ],
    options: [
      {
        id: 'pmii-a',
        label: 'Сходится, равен 4',
        tex: '4',
        isCorrect: true,
        feedback:
          'Верно! Первообразная равна −2√(4 − x), и при ε → 0⁺ предел равен −2·0 + 2·√4 = 4.',
      },
      {
        id: 'pmii-b',
        label: 'Расходится к +∞',
        tex: '+\\infty',
        isCorrect: false,
        feedback:
          'Неограниченность подынтегральной функции в точке x = 4 не означает автоматическую расходимость: показатель степени p = 1/2 < 1, значит интеграл сходится.',
      },
      {
        id: 'pmii-c',
        label: 'Сходится, равен 2',
        tex: '2',
        isCorrect: false,
        feedback:
          'Потерян коэффициент 2 при интегрировании (4 − x)^{−1/2}: интеграл от u^{−1/2} равен 2u^{1/2}, а не u^{1/2}.',
      },
      {
        id: 'pmii-d',
        label: 'Сходится, равен −4',
        tex: '-4',
        isCorrect: false,
        feedback:
          'Положительная функция не может дать отрицательный интеграл на [0, 4]: потерян знак минус из замены u = 4 − x, du = −dx.',
      },
    ],
    solutionSteps: [
      {
        label: 'Выделение особенности в правом конце x = 4',
        tex: '\\begin{gathered}\\int_{0}^{4} \\frac{dx}{\\sqrt{4 - x}} = \\lim_{\\varepsilon \\to 0^+} \\int_{0}^{4 - \\varepsilon} (4 - x)^{-1/2}\\,dx\\end{gathered}',
      },
      {
        label: 'Вычисление первообразной и предельный переход',
        tex: '\\begin{gathered}\\lim_{\\varepsilon \\to 0^+} \\Bigl[-2\\sqrt{4 - x}\\Bigr]_{0}^{4 - \\varepsilon} = \\lim_{\\varepsilon \\to 0^+} (4 - 2\\sqrt{\\varepsilon}) = 4\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-integrals',
    linkedDebugCaseId: 'math-newton-leibniz',
  },

  {
    id: 'prac-phys-kinematics',
    subject: 'physics',
    title: 'Путь за последние секунды торможения',
    topicTag: 'РК-1 · Кинематика',
    difficulty: 1,
    problemText:
      'Автомобиль тормозит с постоянным ускорением от скорости v₀ = 20 м/с до полной остановки за t = 5 с. Какой путь он пройдёт за последние 2 с торможения?',
    problemTex:
      '\\begin{gathered}v_0 = 20\\text{ м/с},\\quad t_{\\text{торм}} = 5\\text{ с},\\quad v_{\\text{кон}} = 0 \\\\ \\Delta t_{\\text{посл}} = 2\\text{ с} \\implies s_{\\text{посл}} = ?\\end{gathered}',
    hints: [
      'Сначала найдите модуль ускорения торможения: a = v₀ / t_торм.',
      'Движение до остановки за последние 2 с симметрично разгону из покоя с тем же ускорением a за 2 с.',
      'Либо вычтите путь за первые 3 с из полного тормозного пути за 5 с.',
    ],
    options: [
      {
        id: 'ppk-a',
        label: '8 м',
        tex: '8\\text{ м}',
        isCorrect: true,
        feedback:
          'Верно! Модуль ускорения a = 20/5 = 4 м/с², поэтому за последние 2 с до остановки автомобиль проходит s = 4·2²/2 = 8 м.',
      },
      {
        id: 'ppk-b',
        label: '32 м',
        tex: '32\\text{ м}',
        isCorrect: false,
        feedback:
          '32 м = 20·2 − 4·2²/2 — это путь за первые 2 с торможения, а в задаче спрашивается про последние 2 с.',
      },
      {
        id: 'ppk-c',
        label: '20 м',
        tex: '20\\text{ м}',
        isCorrect: false,
        feedback:
          'Вы умножили среднюю скорость на всём пути (10 м/с) на 2 с, но в конце торможения скорость линейно падает от 8 м/с до 0.',
      },
      {
        id: 'ppk-d',
        label: '16 м',
        tex: '16\\text{ м}',
        isCorrect: false,
        feedback:
          'В формуле равноускоренного пути s = a(Δt)²/2 потеряна деление на 2.',
      },
    ],
    solutionSteps: [
      {
        label: 'Определение модуля ускорения торможения',
        tex: 'a = \\frac{v_0}{t_{\\text{торм}}} = \\frac{20}{5} = 4\\text{ м/с}^2',
      },
      {
        label: 'Обращение времени от момента остановки',
        tex: 's_{\\text{посл}} = \\frac{a(\\Delta t_{\\text{посл}})^2}{2} = \\frac{4 \\cdot 2^2}{2} = 8\\text{ м}',
      },
    ],
    linkedTheoryId: 'theory-dynamics-friction',
  },

  {
    id: 'prac-phys-friction',
    subject: 'physics',
    title: 'Трение покоя на горизонтальной поверхности',
    topicTag: 'РК-1 · Динамика и сухое трение',
    difficulty: 1,
    problemText:
      'Брусок массы m = 4 кг покоится на горизонтальном полу (μ = 0.4, g = 10 м/с²). К нему прикладывают горизонтальную силу F = 12 Н. Найдите силу трения и ускорение бруска.',
    problemTex:
      '\\begin{gathered}m = 4\\text{ кг},\\quad \\mu = 0.4,\\quad g = 10\\text{ м/с}^2,\\\\ F = 12\\text{ Н} \\implies F_{\\text{тр}} = ?,\\; a = ?\\end{gathered}',
    hints: [
      'Сначала вычислите максимальную силу трения покоя F_тр.макс = μN = μmg.',
      'Сравните приложенную тягу F = 12 Н с порогом срыва μN.',
      'Если F ≤ μN, тело не сдвигается с места и сила трения равна приложенной силе.',
    ],
    options: [
      {
        id: 'ppf-a',
        label: 'F_тр = 12 Н, a = 0 м/с²',
        tex: 'F_{\\text{тр}} = 12\\text{ Н},\\quad a = 0\\text{ м/с}^2',
        isCorrect: true,
        feedback:
          'Точно! Порог срыва μN = 16 Н больше приложенной силы 12 Н, поэтому брусок покоится, а трение покоя уравновешивает тягу.',
      },
      {
        id: 'ppf-b',
        label: 'F_тр = 16 Н, a = −1 м/с²',
        tex: 'F_{\\text{тр}} = 16\\text{ Н},\\quad a = -1\\text{ м/с}^2',
        isCorrect: false,
        feedback:
          'Классическая ошибка: потолок трения μN = 16 Н подставили без проверки покоя, и брусок поехал против приложенной силы.',
      },
      {
        id: 'ppf-c',
        label: 'F_тр = 16 Н, a = 0 м/с²',
        tex: 'F_{\\text{тр}} = 16\\text{ Н},\\quad a = 0\\text{ м/с}^2',
        isCorrect: false,
        feedback:
          'Если брусок покоится (a = 0), сумма горизонтальных сил обязана быть нулевой, а при F_тр = 16 Н и F = 12 Н равнодействующая не равна нулю.',
      },
      {
        id: 'ppf-d',
        label: 'F_тр = 0 Н, a = 3 м/с²',
        tex: 'F_{\\text{тр}} = 0\\text{ Н},\\quad a = 3\\text{ м/с}^2',
        isCorrect: false,
        feedback:
          'На шероховатой опоре с μ = 0.4 трение покоя препятствует сдвигу, пока F не превысит 16 Н.',
      },
    ],
    solutionSteps: [
      {
        label: 'Расчёт максимального трения покоя',
        tex: 'N = mg = 40\\text{ Н},\\qquad F_{\\text{тр.макс}} = \\mu N = 0.4 \\cdot 40 = 16\\text{ Н}',
      },
      {
        label: 'Проверка условия покоя F ≤ F_тр.макс',
        tex: 'F = 12\\text{ Н} \\le 16\\text{ Н} \\implies a = 0\\text{ м/с}^2,\\quad F_{\\text{тр}} = F = 12\\text{ Н}',
      },
    ],
    linkedTheoryId: 'theory-dynamics-friction',
    linkedDebugCaseId: 'phys-static-friction',
  },

  {
    id: 'prac-phys-inelastic',
    subject: 'physics',
    title: 'Неупругое столкновение двух шаров',
    topicTag: 'РК-1 · Законы сохранения',
    difficulty: 2,
    problemText:
      'Шар массы m₁ = 3 кг, движущийся со скоростью v₁ = 6 м/с, догоняет шар массы m₂ = 1 кг, движущийся в ту же сторону со скоростью v₂ = 2 м/с, и слипается с ним. Найдите скорость сцепки u и выделившееся тепло Q.',
    problemTex:
      '\\begin{gathered}m_1 = 3\\text{ кг},\\; v_1 = 6\\text{ м/с};\\quad m_2 = 1\\text{ кг},\\; v_2 = 2\\text{ м/с} \\\\ \\implies u = ?,\\; Q = ?\\end{gathered}',
    hints: [
      'При неупругом ударе механическая энергия не сохраняется, поэтому начинайте с закона сохранения импульса.',
      'Найдите общую скорость u из равенства m₁v₁ + m₂v₂ = (m₁ + m₂)u.',
      'Вычислите разность начальной и конечной кинетической энергии Q = E_k0 − E_k1.',
    ],
    options: [
      {
        id: 'ppi-a',
        label: 'u = 5 м/с, Q = 6 Дж',
        tex: 'u = 5\\text{ м/с},\\quad Q = 6\\text{ Дж}',
        isCorrect: true,
        feedback:
          'Верно! Импульс 3·6 + 1·2 = 20 кг·м/с даёт u = 20/4 = 5 м/с, а потеря энергии 56 − 50 = 6 Дж.',
      },
      {
        id: 'ppi-b',
        label: 'u ≈ 5.29 м/с, Q = 0 Дж',
        tex: 'u = \\sqrt{28}\\text{ м/с},\\quad Q = 0\\text{ Дж}',
        isCorrect: false,
        feedback:
          'Вы приравняли кинетическую энергию до и после слипания. При неупругом ударе часть энергии обязательно уходит в тепло.',
      },
      {
        id: 'ppi-c',
        label: 'u = 4 м/с, Q = 24 Дж',
        tex: 'u = 4\\text{ м/с},\\quad Q = 24\\text{ Дж}',
        isCorrect: false,
        feedback:
          'Простое среднее (v₁ + v₂)/2 = 4 м/с верно лишь при равных массах m₁ = m₂, а здесь m₁ = 3 кг, m₂ = 1 кг.',
      },
      {
        id: 'ppi-d',
        label: 'u = 5 м/с, Q = 50 Дж',
        tex: 'u = 5\\text{ м/с},\\quad Q = 50\\text{ Дж}',
        isCorrect: false,
        feedback:
          'Скорость u = 5 м/с верна, но 50 Дж — это оставшаяся кинетическая энергия сцепки, а не выделившееся тепло Q = E_k0 − E_k1.',
      },
    ],
    solutionSteps: [
      {
        label: 'Закон сохранения импульса (ЗСИ)',
        tex: 'u = \\frac{m_1 v_1 + m_2 v_2}{m_1 + m_2} = \\frac{3 \\cdot 6 + 1 \\cdot 2}{3 + 1} = 5\\text{ м/с}',
      },
      {
        label: 'Выделение тепла как разность кинетических энергий',
        tex: '\\begin{gathered}E_{k0} = \\frac{3\\cdot 6^2}{2} + \\frac{1\\cdot 2^2}{2} = 56\\text{ Дж},\\quad E_{k1} = \\frac{4\\cdot 5^2}{2} = 50\\text{ Дж} \\\\ Q = E_{k0} - E_{k1} = 6\\text{ Дж}\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-conservation',
    linkedDebugCaseId: 'phys-inelastic-energy',
  },

  {
    id: 'prac-phys-loop',
    subject: 'physics',
    title: 'Сила давления в верхней точке мёртвой петли',
    topicTag: 'РК-1 · Криволинейное движение',
    difficulty: 2,
    problemText:
      'Шарик массы m = 0.2 кг скатывается без трения с высоты h = 3R и проходит вертикальную мёртвую петлю радиуса R (g = 10 м/с²). Найдите силу давления N шарика на рельс в самой верхней точке петли.',
    problemTex:
      '\\begin{gathered}m = 0.2\\text{ кг},\\quad h = 3R,\\quad g = 10\\text{ м/с}^2 \\\\ \\implies N_{\\text{верх}} = ?\\end{gathered}',
    hints: [
      'Сначала проверьте, что h = 3R ≥ 2.5R, значит шарик проходит петлю без отрыва.',
      'Найдите квадрат скорости наверху v² из закона сохранения энергии: mg(3R) = mg(2R) + mv²/2.',
      'Запишите второй закон Ньютона в верхней точке: и mg, и N направлены вниз, к центру петли.',
    ],
    options: [
      {
        id: 'ppl-a',
        label: '2 Н',
        tex: '2\\text{ Н}',
        isCorrect: true,
        feedback:
          'Верно! Наверху v² = 2gR, поэтому mg + N = mv²/R = 2mg, откуда N = mg = 0.2 · 10 = 2 Н.',
      },
      {
        id: 'ppl-b',
        label: '6 Н',
        tex: '6\\text{ Н}',
        isCorrect: false,
        feedback:
          'Ошибка знака в уравнении Ньютона: вы записали N − mg = mv²/R, перепутав верхнюю точку петли с нижней.',
      },
      {
        id: 'ppl-c',
        label: '10 Н',
        tex: '10\\text{ Н}',
        isCorrect: false,
        feedback:
          'В законе сохранения энергии забыта потенциальная энергия шарика mg(2R) в верхней точке петли.',
      },
      {
        id: 'ppl-d',
        label: '0 Н',
        tex: '0\\text{ Н}',
        isCorrect: false,
        feedback:
          'Реакция опоры N обнуляется только при предельной высоте старта h = 2.5R. При h = 3R шарик прижимается к рельсу.',
      },
    ],
    solutionSteps: [
      {
        label: 'Скорость на высоте 2R из закона сохранения энергии',
        tex: 'mg(3R) = mg(2R) + \\frac{mv_{\\text{верх}}^2}{2} \\implies v_{\\text{верх}}^2 = 2gR',
      },
      {
        label: 'Второй закон Ньютона в проекции на центр петли',
        tex: 'mg + N = \\frac{mv_{\\text{верх}}^2}{R} = 2mg \\implies N = mg = 0.2 \\cdot 10 = 2\\text{ Н}',
      },
    ],
    linkedTheoryId: 'theory-curvilinear',
    linkedDebugCaseId: 'phys-loop-the-loop',
  },

  {
    id: 'prac-phys-pendulum',
    subject: 'physics',
    title: 'Масштабирование частоты и скорости маятника',
    topicTag: 'РК-2 · Гармонические колебания',
    difficulty: 2,
    problemText:
      'Длину нити математического маятника увеличили в 4 раза, а максимальный угол малых колебаний (θ₀ ≪ 1) уменьшили в 2 раза. Как изменятся циклическая частота ω₀ и максимальная скорость груза v_max?',
    problemTex:
      '\\begin{gathered}L\' = 4L,\\quad \\theta_0\' = \\frac{\\theta_0}{2}\\; (\\theta_0 \\ll 1) \\\\ \\implies \\frac{\\omega_0\'}{\\omega_0} = ?,\\; \\frac{v_{\\max}\'}{v_{\\max}} = ?\\end{gathered}',
    hints: [
      'Запишите формулу циклической частоты математического маятника ω₀ = √(g/L).',
      'Линейная амплитуда колебаний по дуге зависит от длины нити: A = Lθ₀.',
      'Подставьте L\' = 4L и θ₀\' = θ₀/2 в v_max = ω₀ A = θ₀√(gL).',
    ],
    options: [
      {
        id: 'ppp-a',
        label: 'ω₀ уменьшится в 2 раза, v_max не изменится',
        tex: '\\omega_0\' = \\frac{\\omega_0}{2},\\quad v_{\\max}\' = v_{\\max}',
        isCorrect: true,
        feedback:
          'Верно! Частота ω₀ = √(g/L) падает в √4 = 2 раза, зато дуговая амплитуда A = Lθ₀ растёт в 4/2 = 2 раза, и их произведение v_max = ω₀A остаётся прежним.',
      },
      {
        id: 'ppp-b',
        label: 'ω₀ уменьшится в 2 раза, v_max уменьшится в 2 раза',
        tex: '\\omega_0\' = \\frac{\\omega_0}{2},\\quad v_{\\max}\' = \\frac{v_{\\max}}{2}',
        isCorrect: false,
        feedback:
          'Вы учли уменьшение угла θ₀ в 2 раза, но забыли, что при удлинении нити в 4 раза дуга A = Lθ₀ увеличивается.',
      },
      {
        id: 'ppp-c',
        label: 'ω₀ уменьшится в 4 раза, v_max уменьшится в 2 раза',
        tex: '\\omega_0\' = \\frac{\\omega_0}{4},\\quad v_{\\max}\' = \\frac{v_{\\max}}{2}',
        isCorrect: false,
        feedback:
          'В формуле ω₀ = √(g/L) длина L стоит под квадратным корнем, поэтому при росте L в 4 раза частота падает в 2 раза, а не в 4.',
      },
      {
        id: 'ppp-d',
        label: 'ω₀ уменьшится в 2 раза, v_max уменьшится в 4 раза',
        tex: '\\omega_0\' = \\frac{\\omega_0}{2},\\quad v_{\\max}\' = \\frac{v_{\\max}}{4}',
        isCorrect: false,
        feedback:
          'Так менялось бы максимальное ускорение при постоянной дуговой амплитуде, а для скорости v_max = θ₀√(gL) оба множителя компенсируют друг друга.',
      },
    ],
    solutionSteps: [
      {
        label: 'Изменение циклической частоты',
        tex: '\\omega_0\' = \\sqrt{\\frac{g}{4L}} = \\frac{1}{2}\\sqrt{\\frac{g}{L}} = \\frac{\\omega_0}{2}',
      },
      {
        label: 'Максимальная скорость через угловую амплитуду',
        tex: '\\begin{gathered}A = L\\theta_0,\\qquad v_{\\max} = \\omega_0 A = \\theta_0\\sqrt{gL} \\\\ v_{\\max}\' = \\frac{\\theta_0}{2}\\sqrt{g \\cdot 4L} = \\theta_0\\sqrt{gL} = v_{\\max}\\end{gathered}',
      },
    ],
    linkedTheoryId: 'theory-oscillations',
    linkedDebugCaseId: 'phys-pendulum-angle',
  },
];

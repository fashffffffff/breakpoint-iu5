import fs from 'node:fs';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

function loadEnvFile(filePath) {
  if (!fs.existsSync(filePath)) return;
  const raw = fs.readFileSync(filePath, 'utf8');
  for (const line of raw.split(/\r?\n/)) {
    const trimmed = line.trim();
    if (!trimmed || trimmed.startsWith('#')) continue;
    const eqIdx = trimmed.indexOf('=');
    if (eqIdx <= 0) continue;
    const key = trimmed.slice(0, eqIdx).trim();
    const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvFile(path.join(__dirname, '.env'));

const BOT_TOKEN = (process.env.BOT_TOKEN ?? '').trim();
const WEBAPP_URL = (process.env.WEBAPP_URL ?? 'https://study.fashf.ru').replace(/\/+$/, '');
const API_BASE = (process.env.TELEGRAM_API_BASE ?? 'https://api.telegram.org').replace(/\/+$/, '');
const SOCKS_PROXY = (process.env.TELEGRAM_SOCKS_PROXY ?? '').trim();

if (!BOT_TOKEN) {
  console.error(
    '[breakpoint-bot] BOT_TOKEN пуст. Впишите токен от @BotFather в файл bot/.env (или переменную окружения BOT_TOKEN).'
  );
  process.exit(1);
}

function curlViaSocks(url, payload) {
  return new Promise((resolve, reject) => {
    const args = [
      '--silent',
      '--show-error',
      '--max-time',
      '35',
      '--socks5-hostname',
      SOCKS_PROXY,
      '-K',
      '-',
    ];
    const child = spawn('curl', args, { stdio: ['pipe', 'pipe', 'pipe'] });
    const lines = [`url = ${JSON.stringify(url)}`];
    if (payload !== undefined) {
      lines.push('request = "POST"');
      lines.push('header = "content-type: application/json"');
      lines.push(`data-raw = ${JSON.stringify(JSON.stringify(payload))}`);
    }
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => {
      stdout += chunk;
    });
    child.stderr.on('data', (chunk) => {
      stderr += chunk;
    });
    child.on('error', reject);
    child.on('close', (code) => {
      if (code !== 0) {
        reject(new Error(`curl exited ${code}: ${stderr.trim() || 'network error'}`));
        return;
      }
      resolve(stdout);
    });
    child.stdin.end(`${lines.join('\n')}\n`);
  });
}

async function tgCall(method, payload = undefined) {
  const url = `${API_BASE}/bot${BOT_TOKEN}/${method}`;
  let data;
  if (SOCKS_PROXY) {
    const raw = await curlViaSocks(url, payload);
    data = JSON.parse(raw);
  } else {
    const res = await fetch(url, {
      method: payload ? 'POST' : 'GET',
      headers: payload ? { 'content-type': 'application/json' } : undefined,
      body: payload ? JSON.stringify(payload) : undefined,
      signal: AbortSignal.timeout(35000),
    });
    data = await res.json();
  }
  if (!data.ok) {
    throw new Error(`Telegram ${method} failed: ${data.description ?? 'unknown error'}`);
  }
  return data.result;
}

function buildMainMenuKeyboard() {
  return {
    inline_keyboard: [
      [
        {
          text: '🚀 Открыть БРЕЙКПОИНТ',
          web_app: { url: `${WEBAPP_URL}/#/` },
        },
      ],
      [
        {
          text: '📘 Теория 1 курса',
          web_app: { url: `${WEBAPP_URL}/#/theory` },
        },
        {
          text: '🎯 Практика и дебаг',
          web_app: { url: `${WEBAPP_URL}/#/practice` },
        },
      ],
      [
        {
          text: '⚡ Блиц-свайп (60с)',
          web_app: { url: `${WEBAPP_URL}/#/practice?tab=blitz` },
        },
        {
          text: '📝 Пробные билеты РК',
          web_app: { url: `${WEBAPP_URL}/#/exams` },
        },
      ],
    ],
  };
}

async function setupBotProfile() {
  await tgCall('setMyCommands', {
    commands: [
      { command: 'start', description: 'Открыть меню и Mini App' },
      { command: 'theory', description: 'Конспекты к РК по матану и физике' },
      { command: 'practice', description: 'Дебаггер решений и задачи' },
      { command: 'blitz', description: 'Блиц-свайп на 60 секунд' },
      { command: 'exams', description: 'Пробные билеты РК на время' },
    ],
  });

  await tgCall('setChatMenuButton', {
    menu_button: {
      type: 'web_app',
      text: 'БРЕЙКПОИНТ',
      web_app: { url: `${WEBAPP_URL}/#/` },
    },
  });
}

async function handleMessage(msg) {
  if (!msg?.chat?.id) return;
  const chatId = msg.chat.id;
  const text = (msg.text ?? '').trim();
  const cmd = text.split(/\s+/)[0]?.toLowerCase() ?? '';

  if (cmd === '/theory') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '📘 Краткие конспекты по матану и физике: формулы, таблицы эквивалентностей и главные ловушки РК.',
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Открыть Теорию', web_app: { url: `${WEBAPP_URL}/#/theory` } }],
        ],
      },
    });
    return;
  }

  if (cmd === '/practice') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '🎯 Практика: 8 живых разломов на 60fps осциллографе и 10 задач с пошаговыми подсказками.',
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Открыть Практику', web_app: { url: `${WEBAPP_URL}/#/practice` } }],
        ],
      },
    });
    return;
  }

  if (cmd === '/blitz') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '⚡ Блиц-свайп на 60 секунд: отличи верную формулу от типичной ловушки РК и собери серию.',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⚡ Запустить Блиц (60с)', web_app: { url: `${WEBAPP_URL}/#/practice?tab=blitz` } }],
        ],
      },
    });
    return;
  }

  if (cmd === '/exams') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '📝 Пробные билеты РК (теория + поймай баг + задача) с таймером и оценкой 0–100.',
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Решить билет РК', web_app: { url: `${WEBAPP_URL}/#/exams` } }],
        ],
      },
    });
    return;
  }

  const startArg = text.startsWith('/start ') ? text.slice(7).trim() : '';
  const challengeMatch = startArg.match(/^challenge_([a-z0-9-]+)_(\d+)_(\d+)$/i);

  if (challengeMatch) {
    const [, ticketId, score, sec] = challengeMatch;
    const totalSec = Number(sec);
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    const duelUrl = `${WEBAPP_URL}/#/exams?challenge=${encodeURIComponent(ticketId)}&target=${score}&time=${sec}`;

    await tgCall('sendMessage', {
      chat_id: chatId,
      text: `⚔️ Тебе бросили вызов в БРЕЙКПОИНТ!\nЦель: побить ${score}/100 за ${mm}:${ss}.`,
      reply_markup: {
        inline_keyboard: [
          [{ text: '⚔️ Принять вызов в Mini App', web_app: { url: duelUrl } }],
          ...buildMainMenuKeyboard().inline_keyboard.slice(1),
        ],
      },
    });
    return;
  }

  if (startArg === 'blitz') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '⚡ Блиц-свайп на 60 секунд: отличи верное утверждение от ловушки РК.',
      reply_markup: {
        inline_keyboard: [
          [{ text: '⚡ Запустить Блиц (60с)', web_app: { url: `${WEBAPP_URL}/#/practice?tab=blitz` } }],
          ...buildMainMenuKeyboard().inline_keyboard.slice(1),
        ],
      },
    });
    return;
  }

  const deepUrl = startArg ? `${WEBAPP_URL}/#/debug/${encodeURIComponent(startArg)}` : `${WEBAPP_URL}/#/`;

  await tgCall('sendMessage', {
    chat_id: chatId,
    text:
      'Привет! Это БРЕЙКПОИНТ для подготовки к РК по матану и физике (1 курс ИУ5).\n\n' +
      'Внутри:\n' +
      '• Теория: 8 конспектов с формулами и ловушками\n' +
      '• Практика: дебаггер решений с графиками и 10 задач с разбором\n' +
      '• Билеты РК: пробники на время с итоговым баллом',
    reply_markup: startArg
      ? {
          inline_keyboard: [
            [{ text: 'Открыть кейс в Mini App', web_app: { url: deepUrl } }],
            ...buildMainMenuKeyboard().inline_keyboard.slice(1),
          ],
        }
      : buildMainMenuKeyboard(),
  });
}

async function main() {
  const me = await tgCall('getMe');
  console.log(`[breakpoint-bot] запущен как @${me.username} -> ${WEBAPP_URL}`);
  await setupBotProfile();

  let offset = 0;
  while (true) {
    try {
      const updates = await tgCall('getUpdates', {
        offset,
        timeout: 25,
        allowed_updates: ['message'],
      });
      for (const upd of updates) {
        offset = Math.max(offset, upd.update_id + 1);
        if (upd.message) {
          await handleMessage(upd.message).catch((err) => {
            console.error('[breakpoint-bot] handleMessage error:', err.message);
          });
        }
      }
    } catch (err) {
      console.error('[breakpoint-bot] poll error:', err.message);
      await new Promise((r) => setTimeout(r, 3000));
    }
  }
}

main().catch((err) => {
  console.error('[breakpoint-bot] fatal:', err);
  process.exit(1);
});

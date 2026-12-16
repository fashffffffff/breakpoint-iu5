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

function curlViaSocks(url, payload, maxTimeSec = 25) {
  return new Promise((resolve, reject) => {
    const args = [
      '--silent',
      '--show-error',
      '--connect-timeout',
      '8',
      '--max-time',
      String(maxTimeSec),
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
  const isPoll = method === 'getUpdates';
  const maxTimeSec = isPoll ? 22 : 12;
  const maxAttempts = isPoll ? 1 : 3;

  for (let attempt = 1; attempt <= maxAttempts; attempt += 1) {
    try {
      let data;
      if (SOCKS_PROXY) {
        const raw = await curlViaSocks(url, payload, maxTimeSec);
        data = JSON.parse(raw);
      } else {
        const res = await fetch(url, {
          method: payload ? 'POST' : 'GET',
          headers: payload ? { 'content-type': 'application/json' } : undefined,
          body: payload ? JSON.stringify(payload) : undefined,
          signal: AbortSignal.timeout(maxTimeSec * 1000),
        });
        data = await res.json();
      }
      if (!data.ok) {
        const err = new Error(`Telegram ${method} failed: ${data.description ?? 'unknown error'}`);
        err.retryAfterSec = data.parameters?.retry_after;
        throw err;
      }
      return data.result;
    } catch (err) {
      const msg = err?.message ?? '';
      const isTransient =
        /curl exited (?:28|35|52|56):|fetch failed|TimeoutError|AbortError|ECONNRESET|ETIMEDOUT/i.test(msg);
      if (!isPoll && isTransient && attempt < maxAttempts) {
        await sleep(attempt === 1 ? 400 : 1000);
        continue;
      }
      throw err;
    }
  }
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
          text: '🎯 Практика',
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
      { command: 'practice', description: 'Поиск ошибок в решениях и задачи' },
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

let botUsername = '';

const SECTION_ARGS = new Set(['theory', 'practice', 'blitz', 'exams']);

async function handleMessage(msg) {
  if (!msg?.chat?.id) return;
  const chatId = msg.chat.id;
  const text = (msg.text ?? '').trim();
  const [rawCmd = '', startArg = ''] = text.split(/\s+/);
  const [cmd, addressee] = rawCmd.toLowerCase().split('@');

  console.log(`[breakpoint-bot] incoming ${cmd || 'msg'} (${msg.chat.type})`);

  // web_app buttons are valid in private chats only, and a bot in a group must not
  // reply to every message there
  if (msg.chat.type !== 'private') {
    const isStart = cmd === '/start' && (!addressee || addressee === botUsername.toLowerCase());
    const isDirectCmd = cmd.startsWith('/') && addressee === botUsername.toLowerCase();
    if (!isStart && !isDirectCmd) return;
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: 'БРЕЙКПОИНТ открывается в личном чате с ботом.',
      reply_markup: {
        inline_keyboard: [
          [{ text: '🚀 Открыть БРЕЙКПОИНТ', url: `https://t.me/${botUsername}?start=home` }],
        ],
      },
    });
    return;
  }

  // t.me/<bot>?start=theory works the same as the /theory command
  const section =
    cmd === '/start' && SECTION_ARGS.has(startArg.toLowerCase())
      ? startArg.toLowerCase()
      : cmd.slice(1);

  if (section === 'theory') {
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

  if (section === 'practice') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '🎯 Практика: 8 разборов ошибок с живыми графиками и 10 задач с пошаговыми подсказками.',
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Открыть Практику', web_app: { url: `${WEBAPP_URL}/#/practice` } }],
        ],
      },
    });
    return;
  }

  if (section === 'blitz') {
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

  if (section === 'exams') {
    await tgCall('sendMessage', {
      chat_id: chatId,
      text: '📝 Пробные билеты РК (теория + найди ошибку + задача) с таймером и оценкой 0–100.',
      reply_markup: {
        inline_keyboard: [
          [{ text: 'Решить билет РК', web_app: { url: `${WEBAPP_URL}/#/exams` } }],
        ],
      },
    });
    return;
  }

  const challengeMatch = cmd === '/start' && startArg.match(/^challenge_([a-z0-9-]+)_(\d+)_(\d+)$/i);

  if (challengeMatch) {
    const [, ticketId] = challengeMatch;
    const score = Math.min(100, Number(challengeMatch[2]));
    const totalSec = Math.min(3600, Number(challengeMatch[3]));
    const mm = String(Math.floor(totalSec / 60)).padStart(2, '0');
    const ss = String(totalSec % 60).padStart(2, '0');
    const duelUrl = `${WEBAPP_URL}/#/exams?challenge=${encodeURIComponent(ticketId)}&target=${score}&time=${totalSec}`;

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

  const caseId =
    cmd === '/start' && /^(math|phys)-[a-z0-9-]+$/i.test(startArg) ? startArg.toLowerCase() : '';

  await tgCall('sendMessage', {
    chat_id: chatId,
    text:
      'Привет! Это БРЕЙКПОИНТ для подготовки к РК по матану и физике (1 курс ИУ5).\n\n' +
      'Внутри:\n' +
      '• Теория: 8 конспектов с формулами и ловушками\n' +
      '• Практика: поиск ошибок в решениях с графиками и 10 задач с разбором\n' +
      '• Билеты РК: пробники на время с итоговым баллом',
    reply_markup: caseId
      ? {
          inline_keyboard: [
            [{ text: 'Открыть кейс в Mini App', web_app: { url: `${WEBAPP_URL}/#/debug/${caseId}` } }],
            ...buildMainMenuKeyboard().inline_keyboard.slice(1),
          ],
        }
      : buildMainMenuKeyboard(),
  });
}

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Waits for the network after a server reboot, but stops on a wrong token. */
async function connect() {
  while (true) {
    try {
      return await tgCall('getMe');
    } catch (err) {
      if (/Unauthorized|Not Found/i.test(err.message)) throw err;
      console.error('[breakpoint-bot] getMe error:', err.message);
      await sleep((err.retryAfterSec ?? 5) * 1000);
    }
  }
}

async function main() {
  const me = await connect();
  botUsername = me.username;
  console.log(`[breakpoint-bot] запущен как @${me.username} -> ${WEBAPP_URL}`);
  await setupBotProfile().catch((err) => {
    // The menu is cosmetic: the bot must answer even if it was not updated
    console.error('[breakpoint-bot] setupBotProfile error:', err.message);
  });

  let offset = 0;
  while (true) {
    try {
      const updates = await tgCall('getUpdates', {
        offset,
        timeout: 15,
        allowed_updates: ['message'],
      });
      for (const upd of updates) {
        offset = Math.max(offset, upd.update_id + 1);
        if (upd.message) {
          await handleMessage(upd.message)
            .then(() => {
              const firstToken = (upd.message.text ?? '').trim().split(/\s+/)[0] || 'msg';
              console.log(`[breakpoint-bot] replied to ${firstToken} (${upd.message.chat?.type ?? 'unknown'})`);
            })
            .catch((err) => {
              console.error('[breakpoint-bot] handleMessage error:', err.message);
            });
        }
      }
    } catch (err) {
      console.error('[breakpoint-bot] poll error:', err.message);
      await sleep((err.retryAfterSec ?? 1.5) * 1000);
    }
  }
}

main().catch((err) => {
  console.error('[breakpoint-bot] fatal:', err);
  process.exit(1);
});

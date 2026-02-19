import 'dotenv/config';
import TelegramBot from 'node-telegram-bot-api';
import cron from 'node-cron';
import CurrencyService from './currencyService.js';
import CurrencyAnalyzer from './analyzer.js';

// Инициализация сервисов
const token = process.env.TELEGRAM_BOT_TOKEN;
const bot = new TelegramBot(token, { polling: true });

// Сервисы для разных валют
const jpyService = new CurrencyService('JPY');
const usdService = new CurrencyService('USD');

// Анализаторы для каждой валюты
const jpyAnalyzer = new CurrencyAnalyzer(jpyService);
const usdAnalyzer = new CurrencyAnalyzer(usdService);

// Списки пользователей, подписанных на уведомления
const jpySubscribers = new Set();
const usdSubscribers = new Set();

// Команда /start
bot.onText(/\/start/, (msg) => {
  const chatId = msg.chat.id;
  const welcomeMessage = `
Привет! 👋

Я бот для мониторинга курсов валют (JPY и USD) к рублю.

📊 КОМАНДЫ ДЛЯ ЯПОНСКОЙ ЙЕНЫ:
/jpy - Текущий курс йены
/jpy_analyze - Анализ курса JPY
/jpy_subscribe - Подписаться на уведомления JPY
/jpy_unsubscribe - Отписаться от уведомлений JPY
/jpy_history - История курса JPY за неделю
/jpy_settings - Настройки анализа JPY

💵 КОМАНДЫ ДЛЯ ДОЛЛАРА США:
/usd - Текущий курс доллара
/usd_analyze - Анализ курса USD
/usd_subscribe - Подписаться на уведомления USD
/usd_unsubscribe - Отписаться от уведомлений USD
/usd_history - История курса USD за неделю
/usd_settings - Настройки анализа USD

ℹ️ ОБЩИЕ КОМАНДЫ:
/help - Подробная справка

Я буду проверять курсы каждый час и сообщать, когда наступит выгодный момент для покупки! 💴💵
  `;
  bot.sendMessage(chatId, welcomeMessage);
});

// Команда /help
bot.onText(/\/help/, (msg) => {
  const chatId = msg.chat.id;
  const helpMessage = `
📖 ПОДРОБНАЯ СПРАВКА

Бот мониторит курсы JPY (японская йена) и USD (доллар США) к рублю.

💴 КОМАНДЫ ДЛЯ ЯПОНСКОЙ ЙЕНЫ:
/jpy - Текущий курс йены
/jpy_analyze - Детальный анализ с рекомендациями
/jpy_subscribe - Подписаться на уведомления
/jpy_unsubscribe - Отписаться
/jpy_settings - Настроить порог уведомлений
  Пример: /jpy_settings 5 48
  (уведомлять при падении на 5% от среднего за 48 часов)
/jpy_history - Статистика за неделю

💵 КОМАНДЫ ДЛЯ ДОЛЛАРА США:
/usd - Текущий курс доллара
/usd_analyze - Детальный анализ с рекомендациями
/usd_subscribe - Подписаться на уведомления
/usd_unsubscribe - Отписаться
/usd_settings - Настроить порог уведомлений
  Пример: /usd_settings 3 24
/usd_history - Статистика за неделю

📊 ЧТО ПОКАЗЫВАЕТ АНАЛИЗ:
• Сравнение с средним курсом за выбранный период
• Максимум и минимум за период
• Процентное изменение от среднего
• Рекомендация - стоит ли покупать

⚙️ НАСТРОЙКИ ПО УМОЛЧАНИЮ:
Порог снижения: 3%
Период сравнения: 24 часа

Бот проверяет курсы каждый час!
  `;
  bot.sendMessage(chatId, helpMessage);
});

// ========== КОМАНДЫ ДЛЯ ЯПОНСКОЙ ЙЕНЫ (JPY) ==========

// Команда /jpy - текущий курс йены
bot.onText(/\/jpy$/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const rateData = await jpyService.getCurrentRate();
    const requestTime = new Date();
    const message = `
💴 ТЕКУЩИЙ КУРС JPY

100 японских йен = ${rateData.value.toFixed(2)} ₽
1 йена = ${rateData.rate.toFixed(4)} ₽

📅 Обновлено ЦБ РФ: ${rateData.timestamp.toLocaleString('ru-RU')}
🕐 Запрошено: ${requestTime.toLocaleString('ru-RU')}
📊 Предыдущий курс: ${rateData.previous.toFixed(2)} ₽
    `;
    bot.sendMessage(chatId, message);
  } catch (error) {
    bot.sendMessage(chatId, '❌ Ошибка при получении курса. Попробуйте позже.');
  }
});

// Команда /jpy_analyze - анализ курса JPY
bot.onText(/\/jpy_analyze/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const rateData = await jpyService.getCurrentRate();
    const analysis = jpyAnalyzer.analyzeRate(rateData.rate);
    const message = jpyAnalyzer.formatAnalysis(analysis);
    bot.sendMessage(chatId, message);
  } catch (error) {
    bot.sendMessage(chatId, '❌ Ошибка при анализе курса. Попробуйте позже.');
  }
});

// Команда /jpy_subscribe - подписаться на уведомления JPY
bot.onText(/\/jpy_subscribe/, (msg) => {
  const chatId = msg.chat.id;
  jpySubscribers.add(chatId);
  bot.sendMessage(
    chatId,
    '✅ Вы подписались на уведомления JPY!\n\nТеперь я буду сообщать вам, когда курс йены выгодно упадёт.'
  );
});

// Команда /jpy_unsubscribe - отписаться от JPY
bot.onText(/\/jpy_unsubscribe/, (msg) => {
  const chatId = msg.chat.id;
  jpySubscribers.delete(chatId);
  bot.sendMessage(chatId, '❌ Вы отписались от уведомлений JPY.');
});

// Команда /jpy_settings - настройки JPY
bot.onText(/\/jpy_settings(?:\s+(\d+)\s+(\d+))?/, (msg, match) => {
  const chatId = msg.chat.id;

  if (match[1] && match[2]) {
    const dropThreshold = parseInt(match[1]);
    const comparisonPeriod = parseInt(match[2]);

    jpyAnalyzer.updateSettings({
      dropThreshold,
      comparisonPeriod
    });

    bot.sendMessage(
      chatId,
      `✅ Настройки JPY обновлены!\n\n` +
      `📉 Порог снижения: ${dropThreshold}%\n` +
      `⏱ Период сравнения: ${comparisonPeriod} часов`
    );
  } else {
    const settings = jpyAnalyzer.getSettings();
    bot.sendMessage(
      chatId,
      `⚙️ ТЕКУЩИЕ НАСТРОЙКИ JPY:\n\n` +
      `📉 Порог снижения: ${settings.dropThreshold}%\n` +
      `⏱ Период сравнения: ${settings.comparisonPeriod} часов\n\n` +
      `Для изменения используйте:\n` +
      `/jpy_settings <порог> <период>\n\n` +
      `Пример: /jpy_settings 5 48`
    );
  }
});

// Команда /jpy_history - история курса JPY
bot.onText(/\/jpy_history/, (msg) => {
  const chatId = msg.chat.id;
  const history = jpyService.getHistory();

  if (history.length === 0) {
    bot.sendMessage(
      chatId,
      '📊 История курса пока пуста. Данные начнут накапливаться после запуска мониторинга.'
    );
    return;
  }

  const avg24h = jpyService.getAverageRate(24);
  const avg7d = jpyService.getAverageRate(168);
  const max7d = jpyService.getMaxRate(168);
  const min7d = jpyService.getMinRate(168);

  // Группируем по дням для удобного отображения
  const dailyRates = {};
  history.forEach(entry => {
    const dateKey = entry.timestamp.toLocaleDateString('ru-RU');
    if (!dailyRates[dateKey]) {
      dailyRates[dateKey] = entry.rate;
    }
  });

  // Формируем список последних дней
  const recentDays = Object.entries(dailyRates)
    .slice(-7)
    .map(([date, rate]) => `${date}: ${rate.toFixed(4)} ₽`)
    .join('\n');

  let message = `
📊 СТАТИСТИКА ЗА НЕДЕЛЮ

📈 Средний курс (24ч): ${avg24h.toFixed(4)} ₽
📈 Средний курс (7д): ${avg7d.toFixed(4)} ₽
📊 Максимум: ${max7d.toFixed(4)} ₽
📉 Минимум: ${min7d.toFixed(4)} ₽

📅 ДИНАМИКА ПО ДНЯМ:
${recentDays}

📝 Записей в истории: ${history.length}
⏰ Последнее обновление: ${history[history.length - 1].timestamp.toLocaleString('ru-RU')}
  `;

  bot.sendMessage(chatId, message);
});

// ========== КОМАНДЫ ДЛЯ ДОЛЛАРА США (USD) ==========

// Команда /usd - текущий курс доллара
bot.onText(/\/usd$/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const rateData = await usdService.getCurrentRate();
    const requestTime = new Date();
    const message = `
💵 ТЕКУЩИЙ КУРС USD

1 доллар США = ${rateData.value.toFixed(2)} ₽

📅 Обновлено ЦБ РФ: ${rateData.timestamp.toLocaleString('ru-RU')}
🕐 Запрошено: ${requestTime.toLocaleString('ru-RU')}
📊 Предыдущий курс: ${rateData.previous.toFixed(2)} ₽
    `;
    bot.sendMessage(chatId, message);
  } catch (error) {
    bot.sendMessage(chatId, '❌ Ошибка при получении курса. Попробуйте позже.');
  }
});

// Команда /usd_analyze - анализ курса USD
bot.onText(/\/usd_analyze/, async (msg) => {
  const chatId = msg.chat.id;
  try {
    const rateData = await usdService.getCurrentRate();
    const analysis = usdAnalyzer.analyzeRate(rateData.rate);
    const message = usdAnalyzer.formatAnalysis(analysis);
    bot.sendMessage(chatId, message);
  } catch (error) {
    bot.sendMessage(chatId, '❌ Ошибка при анализе курса. Попробуйте позже.');
  }
});

// Команда /usd_subscribe - подписаться на уведомления USD
bot.onText(/\/usd_subscribe/, (msg) => {
  const chatId = msg.chat.id;
  usdSubscribers.add(chatId);
  bot.sendMessage(
    chatId,
    '✅ Вы подписались на уведомления USD!\n\nТеперь я буду сообщать вам, когда курс доллара выгодно упадёт.'
  );
});

// Команда /usd_unsubscribe - отписаться от USD
bot.onText(/\/usd_unsubscribe/, (msg) => {
  const chatId = msg.chat.id;
  usdSubscribers.delete(chatId);
  bot.sendMessage(chatId, '❌ Вы отписались от уведомлений USD.');
});

// Команда /usd_settings - настройки USD
bot.onText(/\/usd_settings(?:\s+(\d+)\s+(\d+))?/, (msg, match) => {
  const chatId = msg.chat.id;

  if (match[1] && match[2]) {
    const dropThreshold = parseInt(match[1]);
    const comparisonPeriod = parseInt(match[2]);

    usdAnalyzer.updateSettings({
      dropThreshold,
      comparisonPeriod
    });

    bot.sendMessage(
      chatId,
      `✅ Настройки USD обновлены!\n\n` +
      `📉 Порог снижения: ${dropThreshold}%\n` +
      `⏱ Период сравнения: ${comparisonPeriod} часов`
    );
  } else {
    const settings = usdAnalyzer.getSettings();
    bot.sendMessage(
      chatId,
      `⚙️ ТЕКУЩИЕ НАСТРОЙКИ USD:\n\n` +
      `📉 Порог снижения: ${settings.dropThreshold}%\n` +
      `⏱ Период сравнения: ${settings.comparisonPeriod} часов\n\n` +
      `Для изменения используйте:\n` +
      `/usd_settings <порог> <период>\n\n` +
      `Пример: /usd_settings 5 48`
    );
  }
});

// Команда /usd_history - история курса USD
bot.onText(/\/usd_history/, (msg) => {
  const chatId = msg.chat.id;
  const history = usdService.getHistory();

  if (history.length === 0) {
    bot.sendMessage(
      chatId,
      '📊 История курса пока пуста. Данные начнут накапливаться после запуска мониторинга.'
    );
    return;
  }

  const avg24h = usdService.getAverageRate(24);
  const avg7d = usdService.getAverageRate(168);
  const max7d = usdService.getMaxRate(168);
  const min7d = usdService.getMinRate(168);

  // Группируем по дням для удобного отображения
  const dailyRates = {};
  history.forEach(entry => {
    const dateKey = entry.timestamp.toLocaleDateString('ru-RU');
    if (!dailyRates[dateKey]) {
      dailyRates[dateKey] = entry.rate;
    }
  });

  // Формируем список последних дней
  const recentDays = Object.entries(dailyRates)
    .slice(-7)
    .map(([date, rate]) => `${date}: ${rate.toFixed(4)} ₽`)
    .join('\n');

  let message = `
📊 СТАТИСТИКА USD ЗА НЕДЕЛЮ

📈 Средний курс (24ч): ${avg24h.toFixed(4)} ₽
📈 Средний курс (7д): ${avg7d.toFixed(4)} ₽
📊 Максимум: ${max7d.toFixed(4)} ₽
📉 Минимум: ${min7d.toFixed(4)} ₽

📅 ДИНАМИКА ПО ДНЯМ:
${recentDays}

📝 Записей в истории: ${history.length}
⏰ Последнее обновление: ${history[history.length - 1].timestamp.toLocaleString('ru-RU')}
  `;

  bot.sendMessage(chatId, message);
});

// Функция мониторинга курса для одной валюты
async function monitorCurrencyPair(service, analyzer, subscribers, currencyName, emoji) {
  try {
    const rateData = await service.getCurrentRate();
    service.addToHistory(rateData.rate);

    const analysis = analyzer.analyzeRate(rateData.rate);

    console.log(`${currencyName}: ${analysis.currentRate} ₽, изменение: ${analysis.percentageChange}%`);

    // Отправляем уведомления подписчикам, если есть сигнал к покупке
    if (analyzer.shouldNotify(analysis)) {
      const notification = `
${emoji} ВЫГОДНЫЙ МОМЕНТ ДЛЯ ПОКУПКИ ${currencyName}!

${analyzer.formatAnalysis(analysis)}

💡 Курс упал на ${Math.abs(analysis.percentageChange)}% от среднего!
      `;

      for (const chatId of subscribers) {
        try {
          await bot.sendMessage(chatId, notification);
        } catch (error) {
          console.error(`Ошибка отправки уведомления пользователю ${chatId}:`, error.message);
        }
      }
    }
  } catch (error) {
    console.error(`Ошибка при мониторинге курса ${currencyName}:`, error.message);
  }
}

// Функция мониторинга всех валют (вызывается каждый час)
async function monitorAllCurrencies() {
  console.log(`[${new Date().toLocaleString('ru-RU')}] Проверка курсов...`);

  // Мониторим JPY
  await monitorCurrencyPair(jpyService, jpyAnalyzer, jpySubscribers, 'JPY', '🔔💴');

  // Мониторим USD
  await monitorCurrencyPair(usdService, usdAnalyzer, usdSubscribers, 'USD', '🔔💵');
}

// Инициализация: загружаем историю курсов за последние 7 дней
async function initializeBot() {
  console.log('🤖 Бот запущен!');
  console.log('📊 Порог уведомления JPY:', jpyAnalyzer.getSettings().dropThreshold + '%');
  console.log('📊 Порог уведомления USD:', usdAnalyzer.getSettings().dropThreshold + '%');

  // Загружаем исторические данные для обеих валют
  console.log('\n💴 Загрузка данных JPY...');
  await jpyService.loadHistoricalData(7);

  console.log('\n💵 Загрузка данных USD...');
  await usdService.loadHistoricalData(7);

  // Запускаем периодический мониторинг каждый час
  // Формат cron: минута час день месяц день_недели
  cron.schedule('0 * * * *', monitorAllCurrencies);

  // Первая проверка курса
  setTimeout(monitorAllCurrencies, 5000);

  console.log('\n✅ Мониторинг курсов JPY и USD каждый час активен.');
}

// Запуск бота
initializeBot().catch(error => {
  console.error('Ошибка при инициализации бота:', error);
});

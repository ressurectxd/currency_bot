import axios from 'axios';

class CurrencyService {
  constructor(currencyCode = 'JPY') {
    // API ЦБ РФ для получения курса валют
    this.cbrApiUrl = 'https://www.cbr-xml-daily.ru/daily_json.js';
    this.cbrArchiveUrl = 'https://www.cbr-xml-daily.ru/archive'; // Архив ЦБ РФ
    this.currencyCode = currencyCode; // Код валюты (JPY, USD, EUR и т.д.)
    this.rateHistory = []; // История курсов для анализа
    this.maxHistoryLength = 168; // Храним данные за неделю (24 * 7)
  }

  /**
   * Загружает историю курсов за последние N дней
   * @param {number} days - количество дней истории
   */
  async loadHistoricalData(days = 7) {
    try {
      console.log(`Загрузка истории курса ${this.currencyCode} за последние ${days} дней...`);
      const historicalRates = [];

      for (let i = days - 1; i >= 0; i--) {
        const date = new Date();
        date.setDate(date.getDate() - i);

        // Пропускаем выходные - ЦБ не публикует курсы
        const dayOfWeek = date.getDay();
        if (dayOfWeek === 0 || dayOfWeek === 6) continue;

        const dateStr = this.formatDate(date);

        try {
          const response = await axios.get(`${this.cbrArchiveUrl}/${dateStr}/daily_json.js`);
          const currencyData = response.data.Valute[this.currencyCode];

          if (!currencyData) {
            console.log(`✗ ${dateStr}: валюта ${this.currencyCode} не найдена`);
            continue;
          }

          const rate = parseFloat((currencyData.Value / currencyData.Nominal).toFixed(4));

          historicalRates.push({
            rate,
            timestamp: new Date(response.data.Timestamp)
          });

          console.log(`✓ ${dateStr}: ${rate} ₽`);
        } catch (error) {
          console.log(`✗ ${dateStr}: данные недоступны`);
        }
      }

      this.rateHistory = historicalRates;
      console.log(`История ${this.currencyCode} загружена: ${this.rateHistory.length} записей`);
    } catch (error) {
      console.error('Ошибка при загрузке исторических данных:', error.message);
    }
  }

  /**
   * Форматирует дату в формат YYYY/MM/DD для API ЦБ РФ
   * @param {Date} date
   * @returns {string}
   */
  formatDate(date) {
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    return `${year}/${month}/${day}`;
  }

  /**
   * Получает текущий курс валюты к RUB
   * @returns {Promise<{rate: number, timestamp: Date, nominal: number, value: number, previous: number}>}
   */
  async getCurrentRate() {
    try {
      const response = await axios.get(this.cbrApiUrl);
      const currencyData = response.data.Valute[this.currencyCode];

      if (!currencyData) {
        throw new Error(`Валюта ${this.currencyCode} не найдена`);
      }

      // ЦБ указывает курс за определенное количество единиц валюты
      const rate = currencyData.Value / currencyData.Nominal;

      return {
        rate: parseFloat(rate.toFixed(4)),
        timestamp: new Date(response.data.Timestamp),
        nominal: currencyData.Nominal,
        value: currencyData.Value,
        previous: currencyData.Previous,
        name: currencyData.Name
      };
    } catch (error) {
      console.error('Ошибка при получении курса:', error.message);
      throw new Error('Не удалось получить курс валюты');
    }
  }

  /**
   * Добавляет курс в историю
   * @param {number} rate
   */
  addToHistory(rate) {
    this.rateHistory.push({
      rate,
      timestamp: new Date()
    });

    // Ограничиваем размер истории
    if (this.rateHistory.length > this.maxHistoryLength) {
      this.rateHistory.shift();
    }
  }

  /**
   * Вычисляет среднее значение курса за указанный период
   * @param {number} hours - количество часов для анализа
   * @returns {number}
   */
  getAverageRate(hours = 24) {
    if (this.rateHistory.length === 0) return 0;

    const now = new Date();
    const cutoffTime = new Date(now - hours * 60 * 60 * 1000);

    const recentRates = this.rateHistory.filter(
      entry => entry.timestamp >= cutoffTime
    );

    if (recentRates.length === 0) return 0;

    const sum = recentRates.reduce((acc, entry) => acc + entry.rate, 0);
    return parseFloat((sum / recentRates.length).toFixed(4));
  }

  /**
   * Получает максимальный курс за указанный период
   * @param {number} hours - количество часов для анализа
   * @returns {number}
   */
  getMaxRate(hours = 24) {
    if (this.rateHistory.length === 0) return 0;

    const now = new Date();
    const cutoffTime = new Date(now - hours * 60 * 60 * 1000);

    const recentRates = this.rateHistory.filter(
      entry => entry.timestamp >= cutoffTime
    );

    if (recentRates.length === 0) return 0;

    return Math.max(...recentRates.map(entry => entry.rate));
  }

  /**
   * Получает минимальный курс за указанный период
   * @param {number} hours - количество часов для анализа
   * @returns {number}
   */
  getMinRate(hours = 24) {
    if (this.rateHistory.length === 0) return 0;

    const now = new Date();
    const cutoffTime = new Date(now - hours * 60 * 60 * 1000);

    const recentRates = this.rateHistory.filter(
      entry => entry.timestamp >= cutoffTime
    );

    if (recentRates.length === 0) return 0;

    return Math.min(...recentRates.map(entry => entry.rate));
  }

  /**
   * Получает историю курсов
   * @returns {Array}
   */
  getHistory() {
    return this.rateHistory;
  }

  /**
   * Вычисляет процентное изменение текущего курса относительно среднего
   * @param {number} currentRate
   * @param {number} averageRate
   * @returns {number}
   */
  calculatePercentageChange(currentRate, averageRate) {
    if (averageRate === 0) return 0;
    return parseFloat((((currentRate - averageRate) / averageRate) * 100).toFixed(2));
  }
}

export default CurrencyService;

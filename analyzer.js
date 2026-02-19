class CurrencyAnalyzer {
  constructor(currencyService) {
    this.currencyService = currencyService;
    this.currencyCode = currencyService.currencyCode; // Код валюты (JPY, USD и т.д.)
    // Настройки по умолчанию
    this.settings = {
      dropThreshold: 3, // Процент снижения для уведомления (по умолчанию 3%)
      comparisonPeriod: 24, // Период для сравнения в часах (по умолчанию 24 часа)
      enableNotifications: true
    };
  }

  /**
   * Обновляет настройки анализатора
   * @param {Object} newSettings
   */
  updateSettings(newSettings) {
    this.settings = { ...this.settings, ...newSettings };
  }

  /**
   * Получает текущие настройки
   * @returns {Object}
   */
  getSettings() {
    return this.settings;
  }

  /**
   * Анализирует текущий курс и определяет, стоит ли покупать
   * @param {number} currentRate
   * @returns {Object} - результат анализа
   */
  analyzeRate(currentRate) {
    const averageRate = this.currencyService.getAverageRate(this.settings.comparisonPeriod);
    const maxRate = this.currencyService.getMaxRate(this.settings.comparisonPeriod);
    const minRate = this.currencyService.getMinRate(this.settings.comparisonPeriod);

    const percentageChange = this.currencyService.calculatePercentageChange(
      currentRate,
      averageRate
    );

    // Процент снижения от максимума
    const dropFromMax = maxRate > 0
      ? parseFloat((((maxRate - currentRate) / maxRate) * 100).toFixed(2))
      : 0;

    // Определяем, стоит ли покупать
    const shouldBuy = percentageChange < 0 &&
                      Math.abs(percentageChange) >= this.settings.dropThreshold;

    return {
      currentRate,
      averageRate,
      maxRate,
      minRate,
      percentageChange,
      dropFromMax,
      shouldBuy,
      recommendation: this.getRecommendation(percentageChange, dropFromMax)
    };
  }

  /**
   * Формирует рекомендацию на основе анализа
   * @param {number} percentageChange
   * @param {number} dropFromMax
   * @returns {string}
   */
  getRecommendation(percentageChange, dropFromMax) {
    if (percentageChange < -5) {
      return '🔥 ОТЛИЧНЫЙ момент для покупки! Курс значительно упал!';
    } else if (percentageChange < -3) {
      return '✅ Хороший момент для покупки. Курс ниже среднего.';
    } else if (percentageChange < -1) {
      return '📊 Курс немного ниже среднего. Можно рассмотреть покупку.';
    } else if (percentageChange > 3) {
      return '⏳ Курс выше среднего. Лучше подождать.';
    } else {
      return '😐 Курс в пределах нормы. Рекомендуется следить за динамикой.';
    }
  }

  /**
   * Форматирует результат анализа для отображения пользователю
   * @param {Object} analysis
   * @returns {string}
   */
  formatAnalysis(analysis) {
    // Определяем emoji и формат отображения в зависимости от валюты
    const currencyEmoji = this.currencyCode === 'JPY' ? '💴' : '💵';

    // Для JPY показываем за 100 единиц, для остальных - за 1
    let rateDisplay;
    if (this.currencyCode === 'JPY') {
      rateDisplay = `100 ${this.currencyCode} = ${(analysis.currentRate * 100).toFixed(2)} ₽`;
    } else {
      rateDisplay = `1 ${this.currencyCode} = ${analysis.currentRate.toFixed(2)} ₽`;
    }

    let message = `📊 АНАЛИЗ КУРСА ${this.currencyCode}\n\n`;
    message += `${currencyEmoji} Текущий курс: ${rateDisplay}\n`;
    message += `📈 Средний курс (${this.settings.comparisonPeriod}ч): ${analysis.averageRate.toFixed(4)} ₽ за 1 ${this.currencyCode}\n`;
    message += `📉 Минимум: ${analysis.minRate.toFixed(4)} ₽\n`;
    message += `📊 Максимум: ${analysis.maxRate.toFixed(4)} ₽\n\n`;

    message += `📐 Изменение от среднего: ${analysis.percentageChange}%\n`;
    message += `📉 Снижение от максимума: ${analysis.dropFromMax}%\n\n`;

    message += `${analysis.recommendation}\n`;

    return message;
  }

  /**
   * Проверяет, нужно ли отправлять уведомление
   * @param {Object} analysis
   * @returns {boolean}
   */
  shouldNotify(analysis) {
    return this.settings.enableNotifications && analysis.shouldBuy;
  }
}

export default CurrencyAnalyzer;

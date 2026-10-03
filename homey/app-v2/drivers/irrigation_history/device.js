'use strict';

const Homey = require('homey');

module.exports = class IrrigationHistoryDevice extends Homey.Device {
  async onInit() {
    this.log('Irrigation History device initialized');
    if (this.hasCapability('irrigation_history_watering_count')) {
      await this.removeCapability('irrigation_history_watering_count');
    }
    await this.setAvailable();
    await this.homey.app.registerHistoryDevice?.(this);
  }

  async onDeleted() {
    this.homey.app.unregisterHistoryDevice?.(this);
  }
};

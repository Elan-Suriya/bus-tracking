/**
 * Hardware-Ready Passenger Counting Abstraction
 * ---------------------------------------------
 * Prototype uses ManualConductorCounter (+1 / -1 button events).
 * Future IR door-beam sensors, IoT MQTT counters, or Edge Camera vision
 * modules can implement `subscribeToHardwareEvents(busId, onDelta)` and
 * feed directly into `transitService.updatePassengerCount(...)`.
 */

export const COUNTER_SOURCES = {
  MANUAL_CONDUCTOR: 'manual_conductor',
  IR_SENSOR: 'ir_door_sensor',
  IOT_GATEWAY: 'iot_telemetry',
  CAMERA_AI: 'camera_vision_ai',
};

/**
 * Validates that applying `delta` stays within [0, capacity].
 */
export function validatePassengerDelta(currentCount, capacity, delta) {
  const safeCapacity = Math.max(1, Number(capacity) || 50);
  const safeCurrent = Math.max(0, Number(currentCount) || 0);
  const nextCount = safeCurrent + delta;

  if (nextCount < 0) {
    return {
      allowed: false,
      nextCount: 0,
      reason: 'Passenger count cannot go below 0.',
    };
  }

  if (nextCount > safeCapacity) {
    return {
      allowed: false,
      nextCount: safeCapacity,
      reason: `Bus is at maximum capacity (${safeCapacity} passengers).`,
    };
  }

  return {
    allowed: true,
    nextCount,
    reason: null,
  };
}

/**
 * Adapter factory for future IoT / IR / Camera integration.
 * Currently returns a clean manual-mode descriptor while exposing standard hooks.
 */
export function createPassengerCounterAdapter(mode = COUNTER_SOURCES.MANUAL_CONDUCTOR) {
  return {
    mode,
    isAutomated: mode !== COUNTER_SOURCES.MANUAL_CONDUCTOR,
    description:
      mode === COUNTER_SOURCES.MANUAL_CONDUCTOR
        ? 'Manual Conductor Input (+1 / -1) — Hardware-ready for IR/IoT/Camera integration'
        : `Automated telemetry stream (${mode})`,
    connect(busId, onReading) {
      // Placeholder hook for WebSocket / MQTT / Edge Camera streams in production
      return () => {
        void busId;
        void onReading;
      };
    },
  };
}

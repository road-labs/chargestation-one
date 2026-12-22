import { beforeEach, describe, expect, it, jest } from '@jest/globals';
import clock from 'lib/ChargeStation/clock';

// Jest 28 cannot fake performance on Node 22, where it is read-only
jest.useFakeTimers({ doNotFake: ['performance'] });

const START = new Date('2026-12-15T10:00:00.000Z');

// Moves real time on without firing any timer, as when the computer sleeps or the browser pauses the tab
function passTimeWithoutTimers(ms: number) {
  jest.setSystemTime(Date.now() + ms);
}

describe('clock', () => {
  beforeEach(() => {
    jest.clearAllTimers();
    jest.setSystemTime(START);
    clock.setSpeed(1);
    clock.reset();
  });

  it('is still on time after the browser paused its timers', () => {
    passTimeWithoutTimers(7 * 24 * 3600 * 1000);

    expect(clock.now().toISOString()).toBe('2026-12-22T10:00:00.000Z');
  });

  it('continues from a date that was set by hand', () => {
    clock.setNow(new Date('2025-03-01T08:00:00.000Z'));
    passTimeWithoutTimers(90_000);

    expect(clock.now().toISOString()).toBe('2025-03-01T08:01:30.000Z');
  });

  it('applies a speed only to the time after it was set', () => {
    passTimeWithoutTimers(10_000);
    clock.setSpeed(60);
    passTimeWithoutTimers(10_000);
    clock.setSpeed(1);
    passTimeWithoutTimers(10_000);

    // 10 seconds, 10 minutes and 10 seconds
    expect(clock.now().toISOString()).toBe('2026-12-15T10:10:20.000Z');
  });

  it('gives sessions all of the time that passes, at any speed', () => {
    for (const speed of [1, 10, 100]) {
      clock.setSpeed(speed);
      const start = clock.now();
      let since = start;
      let secondsGiven = 0;
      const interval = clock.setInterval(() => {
        secondsGiven += clock.secondsSince(since);
        since = clock.now();
        passTimeWithoutTimers(3); // timers never fire exactly on time
      }, 1000);

      jest.advanceTimersByTime(20_000);
      interval.stop();

      const secondsPassed = (since.getTime() - start.getTime()) / 1000;
      expect(secondsPassed).toBeGreaterThan(15 * speed);
      expect(secondsGiven).toBeCloseTo(secondsPassed, 3);
    }
  });

  it('calls sessions at most 10 times per second when the clock is sped up', () => {
    clock.setSpeed(100);
    const callback = jest.fn();
    const interval = clock.setInterval(callback, 1000);

    jest.advanceTimersByTime(1000);
    interval.stop();

    expect(callback).toHaveBeenCalledTimes(10);
  });
});

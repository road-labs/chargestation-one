// At a high speed, sessions would otherwise tick hundreds of times per second
const MIN_INTERVAL_MS = 100;

// Class representing clock, used to enable 'time travel' in the simulation.
// The time follows from how much real time has passed. Counting timer ticks falls behind, because browsers pause the
// timers of inactive tabs and of a computer that sleeps.
class Clock {
  protected setTo: number = Date.now(); // the simulated time at the moment of `setAt`
  protected setAt: number = Date.now(); // real time
  protected speed: number = 1;

  public setSpeed(speed: number) {
    this.setNow(this.now());
    this.speed = speed;
  }

  public getSpeed() {
    return this.speed;
  }

  public secondsSince(since: Date) {
    return (this.now().getTime() - since.getTime()) / 1000;
  }

  public reset() {
    this.setNow(new Date());
  }

  public setNow(date: Date) {
    this.setTo = date.getTime();
    this.setAt = Date.now();
  }

  public now() {
    return new Date(this.setTo + (Date.now() - this.setAt) * this.speed);
  }

  public setInterval(
    callback: Function,
    interval: number,
    name: string = ''
  ): Interval {
    return new Interval(this, callback, interval, name);
  }

  public adjustBySpeed(input: number): number {
    return Math.floor(input / this.speed);
  }
}

class Interval {
  protected timeoutHandle: NodeJS.Timeout | undefined;
  protected continue: boolean = false;

  constructor(
    protected readonly clock: Clock,
    protected readonly callback: Function,
    protected readonly interval: number,
    protected readonly name: string
  ) {
    this.start();
  }

  public start() {
    this.continue = true;
    this.tick();
  }

  public stop() {
    this.continue = false;
    clearTimeout(this.timeoutHandle);
  }

  protected tick() {
    if (this.continue) {
      this.timeoutHandle = setTimeout(
        () => {
          if (!this.continue) {
            return;
          }
          this.callback();
          this.tick();
        },
        Math.max(MIN_INTERVAL_MS, this.interval / this.clock.getSpeed())
      );
    }
  }
}

const clock = new Clock();

export default clock;
export { Interval };

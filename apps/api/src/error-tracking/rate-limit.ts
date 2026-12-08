// Counts accepted requests per calendar minute. Rejected requests are not counted.
export class MinuteRateLimiter {
  private windowStart = -1;
  private taken = 0;

  constructor(
    private readonly limit: number,
    private readonly now: () => number,
  ) {}

  tryTake(): boolean {
    const currentWindow = Math.floor(this.now() / 60_000);
    if (currentWindow !== this.windowStart) {
      this.windowStart = currentWindow;
      this.taken = 0;
    }
    if (this.taken >= this.limit) {
      return false;
    }
    this.taken += 1;
    return true;
  }
}

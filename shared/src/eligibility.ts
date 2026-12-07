export interface PeriodLike {
  memberId: string;
  activeFrom: string;
  activeUntil: string | null;
}

type Interval = [number, number];

export class ActivityIndex {
  private readonly intervals = new Map<string, Interval[]>();

  constructor(periods: PeriodLike[]) {
    for (const period of periods) {
      const from = Date.parse(period.activeFrom);
      const until = period.activeUntil ? Date.parse(period.activeUntil) : Number.POSITIVE_INFINITY;
      const list = this.intervals.get(period.memberId) ?? [];
      list.push([from, until]);
      this.intervals.set(period.memberId, list);
    }
    for (const list of this.intervals.values()) list.sort((a, b) => a[0] - b[0]);
  }

  isActive(memberId: string, instant: number): boolean {
    const list = this.intervals.get(memberId);
    if (!list || list.length === 0) return false;
    let lo = 0;
    let hi = list.length - 1;
    let found = -1;
    while (lo <= hi) {
      const mid = (lo + hi) >> 1;
      if (list[mid][0] <= instant) {
        found = mid;
        lo = mid + 1;
      } else {
        hi = mid - 1;
      }
    }
    return found >= 0 && instant < list[found][1];
  }

  activeAt(memberIds: string[], instant: number): string[] {
    return memberIds.filter((id) => this.isActive(id, instant));
  }

  firstActiveFrom(memberId: string): number | null {
    const list = this.intervals.get(memberId);
    return list && list.length > 0 ? list[0][0] : null;
  }
}

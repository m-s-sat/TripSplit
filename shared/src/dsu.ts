export class DisjointSet {
  private readonly parent: number[] = [];
  private readonly rank: number[] = [];
  private readonly index = new Map<string, number>();
  private readonly keys: string[] = [];

  add(key: string): number {
    const existing = this.index.get(key);
    if (existing !== undefined) return existing;
    const id = this.parent.length;
    this.parent.push(id);
    this.rank.push(0);
    this.index.set(key, id);
    this.keys.push(key);
    return id;
  }

  private root(id: number): number {
    let node = id;
    while (this.parent[node] !== node) node = this.parent[node];
    let cursor = id;
    while (this.parent[cursor] !== node) {
      const next = this.parent[cursor];
      this.parent[cursor] = node;
      cursor = next;
    }
    return node;
  }

  find(key: string): string {
    return this.keys[this.root(this.add(key))];
  }

  union(a: string, b: string): void {
    const ra = this.root(this.add(a));
    const rb = this.root(this.add(b));
    if (ra === rb) return;
    if (this.rank[ra] < this.rank[rb]) {
      this.parent[ra] = rb;
    } else if (this.rank[ra] > this.rank[rb]) {
      this.parent[rb] = ra;
    } else {
      this.parent[rb] = ra;
      this.rank[ra] += 1;
    }
  }

  connected(a: string, b: string): boolean {
    return this.find(a) === this.find(b);
  }

  groups(): string[][] {
    const byRoot = new Map<number, string[]>();
    this.keys.forEach((key, id) => {
      const r = this.root(id);
      const list = byRoot.get(r) ?? [];
      list.push(key);
      byRoot.set(r, list);
    });
    return [...byRoot.values()];
  }
}

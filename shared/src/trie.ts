interface TrieNode {
  children: Map<string, TrieNode>;
  terminal: boolean;
  size: number;
}

function createNode(): TrieNode {
  return { children: new Map(), terminal: false, size: 0 };
}

export class PrefixTrie {
  private readonly root: TrieNode = createNode();

  constructor(words: Iterable<string> = []) {
    for (const word of words) this.add(word);
  }

  get size(): number {
    return this.root.size;
  }

  add(word: string): boolean {
    if (word.length === 0 || this.has(word)) return false;
    let node = this.root;
    node.size += 1;
    for (const char of word) {
      let next = node.children.get(char);
      if (!next) {
        next = createNode();
        node.children.set(char, next);
      }
      next.size += 1;
      node = next;
    }
    node.terminal = true;
    return true;
  }

  has(word: string): boolean {
    const node = this.find(word);
    return node !== null && node.terminal;
  }

  remove(word: string): boolean {
    if (!this.has(word)) return false;
    let node = this.root;
    node.size -= 1;
    for (const char of word) {
      const next = node.children.get(char);
      if (!next) return false;
      next.size -= 1;
      if (next.size === 0) {
        node.children.delete(char);
        return true;
      }
      node = next;
    }
    node.terminal = false;
    return true;
  }

  countWithPrefix(prefix: string): number {
    return this.find(prefix)?.size ?? 0;
  }

  withPrefix(prefix: string, limit: number): string[] {
    const start = this.find(prefix);
    const found: string[] = [];
    if (!start || limit <= 0) return found;
    const stack: Array<{ node: TrieNode; word: string }> = [{ node: start, word: prefix }];
    while (stack.length > 0 && found.length < limit) {
      const current = stack.pop();
      if (!current) break;
      if (current.node.terminal) found.push(current.word);
      const keys = [...current.node.children.keys()].sort().reverse();
      for (const key of keys) {
        const child = current.node.children.get(key);
        if (child) stack.push({ node: child, word: current.word + key });
      }
    }
    return found;
  }

  firstMissing(candidates: Iterable<string>, limit: number): string[] {
    const picked: string[] = [];
    for (const candidate of candidates) {
      if (picked.length >= limit) break;
      if (!this.has(candidate) && !picked.includes(candidate)) picked.push(candidate);
    }
    return picked;
  }

  private find(prefix: string): TrieNode | null {
    let node = this.root;
    for (const char of prefix) {
      const next = node.children.get(char);
      if (!next) return null;
      node = next;
    }
    return node;
  }
}

declare module 'cubejs' {
  export default class Cube {
    static fromString(s: string): Cube;
    static random(): Cube;
    static initSolver(): void;
    asString(): string;
    solve(maxDepth?: number): string;
  }
}

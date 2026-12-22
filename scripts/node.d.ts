/**
 * The few bits of Node.js that the scripts use, described for TypeScript. (The full description is the
 * @types/node package; this saves installing it for a few lines.)
 */
declare const process: {
  readonly argv: string[];
  readonly stdout: { write(text: string): boolean };
  exitCode: number | undefined;
};

declare module "node:fs" {
  export function readFileSync(path: URL | string, encoding: "utf8"): string;
  export function writeFileSync(path: URL | string, text: string): void;
}

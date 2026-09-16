/**
 * Let a plain `node` process import this project's TypeScript sources.
 *
 * Node 24 strips types natively, but it is still an ESM resolver: it will not
 * add a `.ts` extension for you, and it knows nothing about the `@/*` alias in
 * tsconfig. Both appear throughout `src/`, so without this a recovery script
 * could only run inside Next — and recovery tooling that needs the framework
 * to be healthy is not recovery tooling.
 *
 * Used by `pnpm run replay` and by the four worker processes in
 * `concurrency.test.ts`, which load the real `lock.ts` rather than a copy.
 *
 *   node --import ./scripts/ts-resolve.mjs scripts/replay.ts
 */
import { registerHooks } from "node:module";
import { existsSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";

const SRC = join(dirname(dirname(fileURLToPath(import.meta.url))), "src");

/** `./foo` -> `./foo.ts` when that file exists. Leaves `./foo.js` alone. */
function addTsExtension(specifier, parentURL) {
  if (!specifier.startsWith(".") || /\.[a-z]+$/i.test(specifier)) return null;
  try {
    const url = new URL(`${specifier}.ts`, parentURL);
    return existsSync(fileURLToPath(url)) ? `${specifier}.ts` : null;
  } catch {
    return null;
  }
}

/** `@/lib/db/state` -> an absolute file URL under `src/`. */
function resolveAlias(specifier) {
  if (!specifier.startsWith("@/")) return null;
  const base = join(SRC, specifier.slice(2));
  for (const candidate of [base, `${base}.ts`, `${base}.tsx`, join(base, "index.ts")]) {
    if (existsSync(candidate)) return pathToFileURL(candidate).href;
  }
  return null;
}

registerHooks({
  resolve(specifier, context, nextResolve) {
    const aliased = resolveAlias(specifier);
    if (aliased) return nextResolve(aliased, context);

    const extended = addTsExtension(specifier, context.parentURL);
    if (extended) return nextResolve(extended, context);

    return nextResolve(specifier, context);
  },
});

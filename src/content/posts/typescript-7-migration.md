TypeScript 7 is the compiler rewritten in Go, and it has been [generally available since 8 July](https://devblogs.microsoft.com/typescript/announcing-typescript-7-0/). The announcement reports full builds 8 to 12 times faster. I ran it against this site to see what that looks like on something small: a type check that took about two seconds on 5.9 took 0.3 seconds on 7.0.2, on the same laptop, with no configuration changes and no new errors.

That is the easy case. The compiler is not the hard part of this migration. The hard part is everything that imports `typescript` as a library, because 7.0 shipped without a programmatic API. Upgrade the package on its own and the type check gets faster while the linter stops working.

## What you get

Microsoft’s own figures, comparing 6.0 with 7.0 at the default settings:

- VS Code: 125.7 seconds down to 10.6.
- Sentry: 139.8 down to 15.7.
- Playwright: 12.8 down to 1.47.
- Memory over a build fell too, by between 6% and 26%.

The bigger change is in the editor. The same post says opening a file with an error in the VS Code codebase went from about 17.5 seconds to under 1.3. People stop trusting an editor that is always behind, and they stop running a check that takes two minutes. A check that takes ten seconds can run before every commit, and a [coding agent](/blog/harness-engineering-for-coding-agents) can run it after every edit.

Measure your own case before promising a number. My run was about seven times faster on roughly two seconds of work, which saves nobody any time. On a monorepo where type checking dominates CI, it changes how people work.

## Go through 6.0 first

[TypeScript 6.0](https://devblogs.microsoft.com/typescript/announcing-typescript-6-0/) is the last release on the JavaScript codebase, and it exists to make this step safe. It has the new defaults and it warns about everything 7.0 removes. The 7.0 announcement says code that compiles cleanly on 6.0, with stable type ordering on and no ignored deprecations, should compile identically on 7.0.

{% diagram name="tsMigration" caption="Two upgrades, not one. 6.0 turns every removal into a warning you can fix in small pull requests; 7.0 turns the same list into errors." alt="Three stages from left to right. TypeScript 5.9, with the old defaults. TypeScript 6.0, highlighted, where deprecations are warnings and the new defaults apply. TypeScript 7.0, the native compiler, where the deprecated options are errors. Under the first arrow a note says fix the defaults. Under the second arrow a note says clear every warning. A dashed red line from 5.9 straight to 7.0 is labelled everything breaks at once." /%}

The defaults that produce the most noise:

- **`types` is now an empty list.** Packages under `@types` are no longer picked up automatically, so `process` and `describe` become unknown names. List what you use, such as `["node"]`. Microsoft says many projects saw builds 20–50% faster from this setting alone.
- **`rootDir` is the config’s own directory.** Output can move from `dist/index.js` to `dist/src/index.js`, which breaks the `main` field of a published package without a single type error.
- **`strict` is on.** If you never set it, you are about to meet every `null` in the codebase. Set it to `false` explicitly and make it a separate project.
- **`noUncheckedSideEffectImports` is on.** An import such as `import "./styles.css"` now needs to resolve or be declared.

## What is gone

In 6.0 these warn, and `"ignoreDeprecations": "6.0"` silences them. In 7.0 they are errors and nothing silences them.

- `baseUrl`. Write the prefix into each `paths` entry instead.
- `moduleResolution` set to `node`, `node10` or `classic`. Use `bundler` for apps and `nodenext` for libraries.
- `target: es5` and `downlevelIteration`. If you still ship ES5, a bundler has to do it.
- `module` set to `amd`, `umd`, `systemjs` or `none`.
- `esModuleInterop: false` and `alwaysStrict: false`.
- Import assertions with `asserts`. The keyword is now `with`.

Plain JavaScript projects that rely on JSDoc types have more to do. Closure-style function types, `@enum`, `@class` on functions and a few other patterns are no longer recognised. If you have a large `checkJs` codebase, budget for that on its own.

## The missing API

`typescript-eslint` loads the compiler as a library to answer questions about types. So do the Vue, Svelte, Astro and MDX language tools, and Angular’s template checker. None of that can run on 7.0. As I write, the current `typescript-eslint` release still declares a peer range that stops below 6.1.

The supported answer is to install both. Microsoft publishes 6.0 as `@typescript/typescript6` for exactly this, and npm aliases put each one where its users expect it.

```json
{
  "devDependencies": {
    "@typescript/native": "npm:typescript@^7.0.2",
    "typescript": "npm:@typescript/typescript6@^6.0.2"
  }
}
```

I tried this in an empty project. `npx tsc` runs 7.0.2, `npx tsc6` runs 6.0.3, and `require("typescript")` returns 6.0.3, so typed lint rules such as `no-floating-promises` keep working.

{% diagram name="tsSideBySide" caption="One install, two compilers. The command line gets the native one; anything that imports the package gets 6.0 until the new API is stable." alt="A package.json on the left points to two packages. The alias at typescript native resolves to TypeScript 7 and serves the tsc command used by CI, pre-commit hooks and the editor. The package named typescript resolves to the TypeScript 6 compatibility package and serves typescript-eslint and the framework language tools. A note says the two can disagree, so CI treats tsc 7 as the authority." /%}

Frameworks are ahead of the linters. Next.js 16.4, which this site runs on, [type-checks builds through the `tsc` command](https://nextjs.org/docs/app/api-reference/config/next-config-js/useTypeScriptCli) by default instead of loading the library, so `next build` works with 7.

The cost is two versions of the truth. They are meant to agree, and when they do not, someone will spend an afternoon on an error that appears only in the editor. Decide up front that `tsc` 7 in CI is the authority.

## Waiting for 7.1

The [7.1 release candidate](https://devblogs.microsoft.com/typescript/announcing-typescript-7-1-rc/) came out on 4 December and stable is expected this month. It brings the API back in a different form: new entry points such as `typescript/sync`, `typescript/async` and `typescript/ast`, with programs and snapshots you dispose of, in place of the old `ts` object.

So 7.1 does not make your tools work. It makes it possible for their authors to port them. If you maintain a codemod, a custom transformer or a lint rule that touches `ts.createProgram`, that port is yours. Find those scripts now, because they tend to live in a `tools` folder nobody has opened for two years.

## Parallelism has settings

The speed comes from native code and from shared-memory parallelism, and the second part can be tuned.

- `--checkers` sets the number of type-checking workers, four by default. More can be faster and uses more memory. The announcement warns that in rare cases changing it can surface order-dependent results, so use the same value in CI and locally.
- `--builders` sets how many project references build at once. It multiplies: four builders with four checkers can mean sixteen type checkers on a two-core CI runner.
- `--singleThreaded` turns all of it off. Use it when another tool already runs packages in parallel.

If CI gets slower or runs out of memory after the upgrade, look here first.

## A rollout that works

- Upgrade to 6.0 and set `types`, `rootDir` and `strict` explicitly, so no default can move under you.
- Remove deprecated options one pull request at a time, then delete `ignoreDeprecations`.
- Turn on `stableTypeOrdering` in 6.0 for one CI run and fix what it reports. It can slow checking by up to 25%, so do not leave it on.
- Add 7.0 through the aliases as a second, non-blocking CI job. Compare its errors with 6.0’s for a week.
- Make it the blocking check. Keep 6.0 for linting and framework tools.
- If you publish types, diff the emitted `.d.ts` files. Your users’ compilers read those, and they may be on 5.x.

> The compiler got ten times faster. The migration is exactly as fast as the slowest tool that imports it.

## When to stay on 6.0

- Vue, Svelte, Astro and Angular templates are checked by tools that still need 6.0. Plain `.ts` files can move; the components cannot yet.
- A small project gains almost nothing, and two compilers is a real cost for a team of one.
- A build that depends on custom transformers should wait for 7.1 and a port.

## Lessons

- Upgrade to 6.0, reach zero warnings, then switch. Skipping the middle step saves no work.
- Set `types` and `rootDir` by hand, and check the shape of your output.
- Install both compilers while your linter needs the old API, and write down which one decides.
- Fix `--checkers` across environments and size it for your CI runner.
- Inventory everything that imports `typescript`. That list is the real migration plan.

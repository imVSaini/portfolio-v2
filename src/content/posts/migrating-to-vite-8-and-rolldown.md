For five years, Vite ran two bundlers. esbuild pre-bundled dependencies and transformed TypeScript in development; Rollup produced the production build. It was a pragmatic split, and it had a cost every team eventually paid: code that worked in development and failed in production, or the other way round, because two tools disagreed about CommonJS, chunking or a plugin hook.

[Vite 8](https://vite.dev/blog/announcing-vite8), stable since 12 March 2026, ends the split. Rolldown, a bundler written in Rust with a Rollup-compatible plugin API, now does both jobs, with Oxc for transforms and minification and Lightning CSS for CSS minification. The Vite team calls it the most significant architectural change since Vite 2 and claims builds 10 to 30 times faster; Linear reported its production build dropping from 46 seconds to 6. The speed is real. It is also the least interesting part of the upgrade, because a faster build of subtly different output is not a win.

## One toolchain instead of two

{% diagram name="viteToolchain" caption="Vite 7 used one tool in development and another for production, so the two could disagree. Vite 8 runs the same bundler in both, with Oxc and Lightning CSS beside it." alt="Two rows. The first, Vite 7, shows development served by esbuild for dependency pre-bundling and transforms, while the production build runs through Rollup with esbuild as minifier; a red marker between them reads dev and build can disagree. The second row, Vite 8, shows development and build both running through Rolldown, with Oxc handling transforms and minification and Lightning CSS minifying CSS." /%}

The consistency is the point. The [migration guide](https://vite.dev/guide/migration) lists the behaviour that changed, and almost every item is a place where development and production used to differ or where Rolldown makes a different choice than Rollup did. Read it as a list of things your test suite must cover, not as a list of renames.

## Migrate in two steps

The Vite team published `rolldown-vite`, a drop-in package that runs Vite 7 on Rolldown and changes nothing else. It separates the two kinds of breakage: bundler differences first, Vite 8’s own changes second.

{% diagram name="viteMigration" caption="Swap the bundler first, while everything else stays on Vite 7. Only when output and plugins are proven, move to Vite 8 and take its config changes." alt="Four steps in two releases. Release one, bundler only: alias vite to rolldown-vite on the Vite 7 config, then fix plugins and CommonJS imports and compare the output. Release two: upgrade to Vite 8 and apply config renames and the new browser targets, then ship behind production-build end-to-end tests, bundle budgets and error rates. A dashed arrow from step two back to step one notes that failures there are bundler differences." /%}

- Step one changes one line, the `vite` entry in `package.json`, aliased to `rolldown-vite`. If the app builds and the tests pass, the bundler is not your problem.
- Step two is where most of the work is: plugins that use removed hooks, CommonJS packages whose default export changed shape, chunking rules that no longer apply.
- Step three is a normal major upgrade, with deprecation warnings pointing at each renamed option.
- Keep each step as its own release. When something regresses in production, you want to know which step to roll back.

## The config that changes

Most renames are automatic, with a deprecation warning, so the old config keeps working while you migrate. Fix them anyway, because the shims will not last forever.

```ts
import react from "@vitejs/plugin-react";
import { defineConfig } from "vite";

export default defineConfig({
  plugins: [react()],
  // was `esbuild`: transforms are Oxc now
  oxc: {
    jsx: { runtime: "automatic" },
  },
  build: {
    target: "baseline-widely-available",
    // was `rollupOptions`
    rolldownOptions: {
      external: ["fsevents"],
    },
  },
});
```

- `build.rollupOptions` becomes `build.rolldownOptions`, and `worker.rollupOptions` becomes `worker.rolldownOptions`.
- The `esbuild` option converts to `oxc`. `esbuild.banner` and `esbuild.footer` have no equivalent and need a small plugin with a transform hook.
- `optimizeDeps.esbuildOptions` converts to `optimizeDeps.rolldownOptions`, with most keys mapped for you.
- `build.commonjsOptions` is now a no-op. If you tuned it, the new interop rule below is what replaces it.
- If you still want esbuild for minification, `build.minify: "esbuild"` works but is deprecated, and esbuild becomes a dependency you install yourself.

## CommonJS interop has one rule now

In Vite 7, a default import from a CommonJS package could resolve differently in development, depending on whether the package had been pre-bundled, and in the build, depending on whether `module.exports` had a `default` key. Vite 8 uses one rule everywhere: the default import is `module.exports` itself if the importer is an `.mjs` or `.mts` file, if the nearest `package.json` declares `"type": "module"`, or if `module.exports.__esModule` is not set. Otherwise it is `module.exports.default`.

That is more correct and it will still break something, usually an old package imported as `import lib from "lib"` that now hands you an object with a `default` property. `legacy.inconsistentCjsInterop: true` restores the old behaviour while you fix the imports. Treat it as a temporary flag with an owner and a removal date, not as configuration.

## Plugins and chunking

Rolldown supports the Rollup plugin API, and most plugins work unchanged. The exceptions are specific, which makes them easy to audit.

- Unsupported hooks: `shouldTransformCachedModule`, `resolveImportMeta`, `renderDynamicImport` and `resolveFileUrl`. Search your plugins and their dependencies for them before you start.
- Hooks that Rollup ran in parallel now run one after another. A plugin that relied on parallelism for speed will be slower, not broken.
- Plugins that turn non-JavaScript files into modules in `load` or `transform` must now return `moduleType: "js"`, because Rolldown infers the type from the extension.
- Oxc does not lower native decorators. Codebases using them need `@rolldown/plugin-babel` with the decorators proposal plugin, or the SWC plugin.
- The `system` and `amd` output formats are gone, and `@vitejs/plugin-legacy` no longer produces ES5 output.
- The object form of `manualChunks` is removed and the function form is deprecated in favour of Rolldown’s `codeSplitting` option. Hand-tuned chunking was usually a workaround for Rollup’s defaults; measure the new defaults before porting old rules.

## Browser targets moved

The default `build.target`, `baseline-widely-available`, now means Chrome and Edge 111, Firefox 114 and Safari 16.4, up from 107, 107, 104 and 16.0. The guide aligns these with Baseline Widely Available as of 1 January 2026. For most products this costs nothing and removes a little transpilation. For products with users on old embedded browsers or managed devices, it is a breaking change hidden in a default; check your analytics before upgrading, and pin the target if you need the old one.

## Verify the output, not the build

A green build proves the bundler finished. It says nothing about whether the output behaves like the old one.

- Run the end-to-end suite against the production build, not the dev server. This site’s tests run against `next start` for the same reason.
- Compare per-route JavaScript before and after. A script budget enforced in CI catches a chunking change that pulls a large dependency into the entry bundle.
- Expect different chunk names and hashes. Anything that keys on file names, from size dashboards to cache rules, needs a fresh baseline.
- Check that source maps still resolve in your error tracker, by throwing a test error from a staging build.
- Ship to a slice of traffic first and compare error rates, as with any other risky deploy.

> The build getting faster is the benefit you can measure on day one. Development and production finally agreeing is the one you notice in month three, when a class of bugs stops arriving.

## The trade-offs

- Rolldown is younger than Rollup. Edge cases that the Rollup ecosystem solved years ago may still be open issues.
- The install is larger, by about 15 MB according to the announcement, mostly Lightning CSS and the Rolldown binary.
- Plugins that depend on removed hooks may need forks or replacements, and their maintainers may move slower than you do.
- Faster builds tempt teams to skip the comparison work. The speed is not worth a regression that reaches users.

## Lessons

- Migrate in two releases: the bundler through `rolldown-vite`, then Vite 8 itself.
- Audit plugins for the four removed hooks before changing anything.
- Fix CommonJS default imports properly; use the legacy interop flag only as a dated escape hatch.
- Check the new default browser targets against real user data.
- Prove the output with production-build tests, script budgets and a staged rollout.

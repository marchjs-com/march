# March agent eval

A benchmark and an eval suite for code written by AI coding agents: the same 31 everyday UI tasks (a counter, a todo
list, a sign-in form, a debounced search, an accessible menu, a modal dialog, a paged list…) answered in March, React,
Vue and Svelte, and graded the same way. It answers two questions:

- **Do agents write working March the first time?** First-try success, success within a few repair attempts, the error
  count, the tokens spent and the shipped size, per agent, framework and context.
- **Did a change to March, its guide or its API make agents fail more often?** A recorded run is re-scored with
  today's March in CI; `--compare` against an earlier run fails when March's first-try rate drops.

Everything runs offline unless you name a model provider. CI never calls a model.

## How an answer is graded

March's own tools come first; there is no second checker for March code.

| Stage | What runs | Fails when |
|---|---|---|
| `extract` | the fenced code block of the answer | there is no code |
| `march-check` | `march check` (build, types, lint, a11y, CSP) on the answer as `src/App.tsx` of the project `march create` makes (its strict tsconfig.json and march.config.js) | any error; the failure is `march check`'s own diagnostic lines (`App.tsx:12:5 M4301 … Fix: …`), and the stable codes are recorded |
| `build` | esbuild, production, minified, the framework's runtime included | the build fails |
| `mount` | a fresh headless Chrome / Edge page with the task's setup (network mocks, storage) | the app throws or draws nothing |
| `test` | the task's behaviour test (`tasks.mjs` › `check`), driven like a user: buttons by their text, fields by their label, `data-testid` where the task names one | an expectation fails |

`march-check` applies to March answers only (other frameworks have no `march check`); warnings (such as M4101 "March
has `<Button>`") are recorded but do not fail an answer. After a failed attempt the agent gets the failure back
(`march check`'s lines for March, with a pointer to `march why <code>`) and may try again (`--attempts`, default 3).

Without a browser (`--browser off`, or `auto` when no Chrome / Edge is found) scoring is **static**: it ends after
the build, and the report says the behaviour tests did not run.

## Offline commands (free; what CI runs)

```sh
node eval/run.mjs                                       # reference answers, every framework and task (calibration)
node eval/run.mjs --frameworks march --browser off      # static: march check + build only
node eval/run.mjs --replay eval/fixtures/recorded       # re-score recorded answers with today's March
node eval/run.mjs --replay eval/runs/<label> --compare eval/runs/<label>/run.json   # did anything regress?
```

`test/eval.test.js` (part of `npm test`) runs without a model, a network or a browser: the tasks are well formed, every
reference answer (31 per framework, `reference/<framework>/`) passes `march check` and builds, the recorded run in
`fixtures/recorded/` re-scores to the same stages and error codes, the repair loop, the paid-run guard, the prompts and
`--compare`. `MARCH_EVAL_BROWSER=1` adds the behaviour tests of every reference answer in a headless browser.

`fixtures/recorded/samples.jsonl` has the format a real run writes (`eval/runs/<label>/samples.jsonl`); its answers are
written by hand to cover the stages (a pass, repairs after M4002 and M4301, failures with M1020 and M4201, a React
build error). To keep a real run as a regression fixture, copy its folder under `fixtures/` and pin its expected stages
in the test.

## Calling real models (opt-in, local only)

A model is called only when `--agents` names a provider. Keys are read from the environment, never from the command
line, and never written to a run file.

| Agent | Needs | Cost |
|---|---|---|
| `reference` | nothing (the hand-written answers) | free |
| `mock` | nothing (fixed answers, for tests) | free |
| `ollama:<model>` | a local Ollama (`OLLAMA_HOST`, default `http://127.0.0.1:11434`) | free |
| `anthropic:<model>` | `ANTHROPIC_API_KEY` | paid |
| `openai:<model>` | `OPENAI_API_KEY` (`OPENAI_BASE_URL` for any compatible service) | paid |
| `gemini:<model>` | `GEMINI_API_KEY` | paid |

```sh
node eval/run.mjs --agents ollama:<model> --frameworks march,react --context none,guide
node eval/run.mjs --agents openai:<model> --price 2,8 --dry-run          # the prompts and the cost estimate only
node eval/run.mjs --agents openai:<model> --price 2,8 --max-usd 20 --yes --label my-run
```

A paid provider runs only with `--yes` and a `--max-usd` budget; the run stops before a call that could pass it. Prices
come from `prices.json` (`{ "<provider>:<model>": { input, output, cacheRead } }`, USD per million tokens; copy today's
prices from the provider) or `--price <in>,<out>`. A run is saved to `eval/runs/<label>/` (ignored by git): `run.json`
(settings, versions, the commit, hashes of the tasks and the system prompt, the result rows) and `samples.jsonl` (every
answer, its token counts and its score), so it can be re-scored later with `--replay` at no cost.

### Context

`--context none,guide,full` (one row each):

- `none`: the model's own knowledge (cold).
- `guide`: what an agent finds in a fresh project: for March the AGENTS.md block `march create` writes for this
  version; for another framework `eval/context/<framework>.md` if you add one, else it runs cold.
- `full`: for March the whole AI_INSTRUCTIONS.md.

## The report

One row per agent × context × framework: first try, within attempts, mean errors of first answers, tokens in / out,
median shipped size (gzip, runtime included) of passing first answers, cost; in `--json` also where first answers
stopped (`stages`), which March error codes stopped them (`codes`: what to teach better) and which tasks passed.

## Adding a task

Add it to `tasks.mjs` (a prompt that names no framework and states every text, label and `data-testid` the test uses;
an optional `setup(t)`; a `check(t)` using the helpers in `lib/page-helpers.js`), then a reference answer in each
`reference/<framework>/`, and run `node eval/run.mjs --tasks <id>` (with a browser) until every framework passes.

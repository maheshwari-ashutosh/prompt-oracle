# prompt-oracle

`po` is a Node.js CLI that turns an initial request into a higher-quality prompt tailored for a target model. It does this by calling an external “AI CLI” via a configurable command template (currently, the only built-in adapter is named `copilot`).

## How it works

1. Reads the initial prompt from `--prompt`, `--prompt-file`, the positional argument, stdin, or an interactive editor prompt.
2. Runs two “analysis” calls using the fixed model name `gpt-5-mini`:
   - `templates/meta-prompts/clarify-only.md` → returns JSON clarification questions (or `[]`)
   - `templates/meta-prompts/classify-only.md` → returns JSON classification (`category`, `prompt_strategy`, `persona`)
3. If clarification questions are returned:
   - With `--non-interactive`, prints the questions JSON and exits with code `2`.
   - Otherwise, asks you to answer them interactively.
4. Renders `templates/meta-prompts/final-prompt.md` and calls the enhancer again using `--enhancer-model` (or config defaults).
5. Prints the final prompt to stdout and copies it to the clipboard by default (disable with `--no-copy` or config).

## Requirements

- Node.js `>= 20`
- An enhancer CLI available on your `PATH`
  - By default, config uses `copilot -p {{prompt}} --model {{model}} --silent`
  - You can change the underlying command via `adapters.copilot.commandTemplate`

## Install / run (local)

```bash
npm install
npm run build

# Run without installing globally
node dist/cli/index.js --help
```

Optional: use `npm link` from this repo to make `po` available on your shell `PATH`.

## CLI usage

```bash
# Basic
po enhance "Build a REST API for a todo app"

# List the built-in model name suggestions
po models

# Provide prompt via stdin
cat prompt.txt | po enhance

# Provide prompt via a file
po enhance --prompt-file prompt.txt

# Target model (what the final prompt is written for) vs enhancer model (what generates it)
po enhance "Design a system" --target-model gpt-4.1 --enhancer-model gpt-5.1

# Non-interactive mode (prints clarification questions JSON and exits 2 if questions are needed)
po enhance "Ambiguous request" --non-interactive

# Disable clipboard copy
po enhance "Explain this architecture" --no-copy

# Trace execution to a log file
po enhance "Explain this architecture" --trace detailed

# Launch the local dashboard
po dashboard
```

Notes:

- `--enhancer` currently only supports `copilot` (any other value errors).
- `--strict`, `--interactive`, and `--max-rounds` are accepted CLI flags but are not currently used by the implementation.
- `po models` prints a static list from `src/shared/constants.ts`; availability depends on your underlying enhancer CLI.
- `--trace` writes to a log file (defaults under the app config directory in `logs/`); use `--trace-file` to choose an explicit path.

## Configuration

Initialize and manage config:

```bash
po config --init
po config --set enhancerModel=gpt-5.1
po config --set targetModel=gpt-5.1
po config --get defaults.enhancerModel
po config --list
```

The config file is written to the OS-specific config directory resolved by `env-paths` for the app name `po`, as `config.json` (with a read fallback to the legacy app name `prompt-oracle`).

Example `config.json`:

```json
{
  "defaults": {
    "enhancer": "copilot",
    "enhancerModel": "gpt-4.1",
    "targetModel": "gpt-4.1"
  },
  "adapters": {
    "copilot": {
      "commandTemplate": "copilot -p {{prompt}} --model {{model}} --silent",
      "supportsConversation": false
    }
  },
  "output": {
    "autoCopyToClipboard": true
  }
}
```

### `commandTemplate` placeholders

`adapters.copilot.commandTemplate` supports these placeholders: `{{prompt}}`, `{{model}}`, `{{systemPrompt}}`, `{{conversationId}}`.

- Values are shell-escaped before substitution.
- If `{{prompt}}` is not present in the template, the prompt is sent via stdin instead.

## Templates

The CLI currently reads these templates:

- `templates/meta-prompts/clarify-only.md`
- `templates/meta-prompts/classify-only.md`
- `templates/meta-prompts/metadata-only.md`
- `templates/meta-prompts/final-prompt.md`

If you edit templates, keep the output contracts consistent with what the parser expects:

- Clarification must be a JSON array of `{ q, options: [{ name, description }] }` (or `[]`), preferably in a fenced ```json block.
- Classification must be a JSON object with `category`, `prompt_strategy`, and `persona`, preferably in a fenced ```json block.
- Final output is best returned in a fenced ```prompt block, but plain text is also accepted.

Additional templates exist in `templates/meta-prompts/` (`fast-mode.md`, `strict-mode-call1.md`, `strict-mode-call2.md`) but are not referenced by the current implementation.

## Prompt records

Each successful run appends a JSON line to `~/.po/db/prompts.jsonl`. Each record contains:

```json
{
  "title": "title for the prompt",
  "tags": ["tag1", "tag2"],
  "category": "category string",
  "initialPrompt": "user's provided initial prompt",
  "finalPrompt": "final prompt that is returned to user"
}
```

## Dashboard (local)

The dashboard is a React + TypeScript app built with shadcn UI. It reads prompt records from `~/.po/db/prompts.jsonl` via a local API endpoint exposed by the Vite dev server.

![Dashboard screenshot](dashboard/public/image.png)

```bash
# Start the dashboard (opens browser by default)
po dashboard

# Change port or skip auto-open
po dashboard --port 5180 --no-open
```

## Exit codes

- `0`: success
- `1`: error
- `2`: clarification required in `--non-interactive` mode (questions printed to stdout)

## Development

```bash
# Compile TypeScript to dist/
npm run build

# Type-check only
npm run type-check

# Run the compiled CLI (expects dist/ to exist)
npm run dev
```

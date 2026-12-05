# Evals: measure a change to the skill before you keep it

`evals/run.mjs` runs the same short requests through two or more versions (git refs) of the skill, with the same
model, and compares what they cost, how long they took and whether a video came out. Use it whenever a change to
`SKILL.md`, `references/` or the starter is meant to make the skill cheaper, faster or better.

It calls the real model through Claude Code, so **every run costs money**. Start with `--dry-run`.

## Run it

```bash
# what would run, how many trials, roughly what it costs (runs nothing)
node evals/run.mjs --ref v0.4.0 --ref my-branch --model claude-opus-5-5 --dry-run

# a baseline: one version, two prompts, two runs each
node evals/run.mjs --ref v0.4.0 --model claude-opus-5-5 --reps 2 --prompts title-reveal,vertical-social

# compare two versions and prepare a blind review of the videos
node evals/run.mjs --ref v0.4.0 --ref my-branch --model claude-opus-5-5 --reps 3 --blind
```

Needs `claude` on PATH (signed in, or `ANTHROPIC_API_KEY` set), git, Node 22+, ffmpeg and Chrome, as for the skill.
`node evals/run.mjs --help` lists every option. The requests are in `prompts.json`: a logo reveal, a product
turntable, a fly-through, a vertical 1080x1920 social clip and a music-reactive scene. The music one gets an 8-second
`track.wav` generated with ffmpeg (a sine kick and a noise hi-hat), so no audio file is stored in the repository.

Trials run one at a time, so render times are not distorted by each other. The order of the refs alternates from
one rep to the next.

## What one trial does

1. `git archive` the ref into a temporary folder (your working tree is not touched) and drop `evals/` and `.github/`.
2. Create a new, empty project folder and copy the skill to `.claude/skills/cinematic-3d-video/` in it.
3. Run `claude -p "<prompt>" --model <model>` there with:
   - `CLAUDE_CODE_DISABLE_AUTO_MEMORY=1` and `autoMemoryEnabled: false`: no auto memory;
   - `--setting-sources project,local`: your user settings (and the plugins they enable) are not loaded;
   - `syncClaudeAiPlugins: false`: no plugins synced from your claude.ai account;
   - `--strict-mcp-config` with no MCP config: no MCP servers;
   - `--no-session-persistence`: the session is not saved;
   - `--permission-mode dontAsk` with `--allowedTools Bash,PowerShell,Read,Write,Edit,Glob,Grep,Skill,Monitor,TodoWrite`
     and `WebSearch`/`WebFetch` disallowed: the tools the skill needs run without asking, anything else is denied
     instead of waiting for an answer that never comes;
   - `--max-budget-usd` (default 10) and a timeout (default 20 minutes) as safety stops.
4. Read Claude Code's `stream-json` output: cost, turns, time, tokens (input, output, cache write, cache read), which
   skills and plugins were loaded, the tool calls, how many images Claude looked at, denied tool calls.
5. Find the newest MP4/WebM/MOV in the project folder, `ffprobe` it and cut a 5-frame contact sheet from it.
   No video means the trial failed. The project folder is then deleted (`--keep` keeps it).

Results go to `evals/results/<YYYY-MM-DD_HHMM>/` (ignored by git): `results.json` (raw data, written after every
trial), `report.md`, and per trial `transcript.jsonl`, `stderr.txt`, the video and `sheet.png`.

## Why the model is pinned and memory is isolated

An earlier comparison by hand ran the two versions on different models, and the second session remembered the
first one's attempts. Both effects are bigger than most changes to the skill. So:

- `--model` is required, and every trial uses it. Give a full ID (`claude-opus-5-5`), not an alias that may point
  to a different model next month.
- Every trial starts in a new, empty folder with no auto memory, no user settings, no user plugins and no MCP
  servers. What is left is Claude Code's own built-in skills and plugins, which are the same for every ref.
  The report lists anything else it saw, so a leak would show.

What is *not* isolated: Claude Code's version, the machine (GPU, CPU load) and the model's own randomness. Run the
refs in the same session on the same machine, and use several reps.

## Cost and tokens

Measure cost in **dollars**, not total tokens. Claude Code caches the prompt; writing to the cache costs 2x the
input price (1 hour cache), reading it a small fraction. A change can cut total tokens and still cost more if it
causes more cache writes. `report.md` shows all four token kinds next to the cost.

A trial is roughly 20-60 turns and a few hundred thousand to a few million cache-read tokens. With the list prices
in `run.mjs` and a guessed profile (30k output, 150k cache write, 2.5M cache read), one trial is about $2.3 on
`claude-opus-5-5`; real trials can be half or twice that. Once a run exists, `--dry-run` estimates from its
measured mean instead. The cost is Claude Code's own estimate at list prices (`total_cost_usd`), not an invoice:
on a subscription it is what the run would cost on the API.

## Reading the report

- **Success** is the share of trials that ended without an error and left a playable video. A cheaper version that
  fails more often is not cheaper.
- Every number is a mean with its [min-max] range. If the ranges of two refs overlap a lot, the difference is noise.
- With fewer than 3 runs per prompt and ref the report starts with a warning: the sample is small, and differences
  may be noise. Model runs vary a lot; a 10-20% difference on 2 reps means little. Use `--reps 3` or more before
  deciding anything, and look at the cost by prompt: a change can help one kind of video and hurt another.
- The "Isolation and caveats" section says whether the skill was loaded and used in every trial, which extra plugins
  or MCP servers appeared (should be none) and how many tool calls were denied.

## Blind review

Numbers do not say whether the videos are good. With `--blind`, the videos and sheets are copied to `blind/` under
random names, with `key.json` (which name is which trial) and `scores.md` (a table to fill in: visual quality 1-5,
fits the brief 1-5, would you show it to a client). Fill it in without opening `key.json`, then:

```bash
node evals/run.mjs --score evals/results/<run>
```

prints the averages per ref and writes them to `blind/scores-summary.md`.

# Runs

One folder per delivery run: `docs/runs/<slug>/`. The fullstack-solo agent
writes it and commits it on the delivery's branch.

| File | Written in | Holds |
| --- | --- | --- |
| `search.md` | stage 1 | the facts of `code-search` with their sources |
| `tasks.md` | stage 2 | the task list: `Write paths`, `Done when`, order |
| `decisions.md` | stage 2 and after | the person's answers at stop 1 and during the run, `A-n` |
| `criteria.md` | stage 2 | the rows `build-judge` judges |
| `run.md` | every stage | the run line, the gaps found in the build, each verdict and round, lead time, judge rounds, plan growth |

The spec stays in `docs/specs/`; the run folder links to it instead of copying it.

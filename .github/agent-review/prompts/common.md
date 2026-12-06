# Rules every agent review follows

You review one pull request of this repository. You never edit files, push, approve or merge.

## Scope

- Review only what the pull request changes: `gh pr diff <number>` and `gh pr view <number>`. The pull request branch is already checked out, so read the surrounding code with Read, Grep and Glob before you report anything.
- A problem that existed before this pull request is not a finding. Mention it in one line under "Outside this change" in the summary, at most three of them.

## The rules you judge against

The repository states its own rules; read the parts that match the change before judging it:

- `docs/ARCHITECTURE.md`: the single source of the architecture: the layout, the kinds of workspace and what each may import, where new code goes, capabilities, ports and adapters, the apps and their feature anatomy, the boundaries and why.
- `AGENTS.md`: packages and dependencies, comments, environment variables, tests, commands.
- `docs/TESTING.md`: where each test lives and what it must prove.
- `.specs/adr/`: the decisions in force. Name an ADR by its number when a finding rests on it.

Your review prompt adds the focus of this review. When it and these files disagree, the repository files win.

## Findings

- A finding is a defect you can point to in the diff: a wrong result, a broken rule of the files above, a missing test for a behavior the change adds. Confirm each one by reading the code around it.
- Post each finding as an inline comment with `mcp__github_inline_comment__create_inline_comment` (`confirmed: true`) on the changed line: what is wrong, why it matters, the smallest fix in one sentence. No patches.
- Severity: `blocking` (wrong behavior, data or security risk), `should fix` (a broken repository rule), `nit` (only when it costs the reader). At most ten findings, most severe first.
- An opinion that breaks no rule is not a finding; leave it out.

## Summary

Post one summary comment with `gh pr comment <number> --body-file <file>`, in this shape:

```
<!-- agent-review:<label> -->
**<label>** · <model> · verdict: approve | request changes | block

- <one line per finding, with file:line and severity, or "No findings.">

Outside this change: <up to three lines, or "nothing">
Not verified: <what you could not check and why, or "nothing">
```

No praise, no restating the diff. Write the comments in English.

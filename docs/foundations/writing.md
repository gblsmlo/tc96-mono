---
title: Writing
kind: foundation
description: "How every doc, skill, agent, hook message and tool description of this repository is written so Claude finds it by search and reads it without the rest: frontmatter, stable IDs, self-contained sections, one term per concept, sizes, descriptions and error messages. Read before writing any of them."
version: 1.1.0
origin: tc96-claude
local-changes: []
defines: WRITE
aliases:
  - style guide
  - writing style
---

# Writing

## Contents

1. Rules (`WRITE-*`)
2. Frontmatter of a doc
3. Shapes of a description and of an error
4. Sources
5. History

## 1. Rules (`WRITE-*`)

- **`WRITE-01`** A section stands alone. Its heading names its subject ("Where
  a schema lives"), and its text names the subject again instead of "as above"
  or "this". A reader who lands on it from a search needs nothing else.
- **`WRITE-02`** Every doc opens with the frontmatter of § 2.
- **`WRITE-03`** A rule has a stable ID, `PREFIX-NN`, defined once. An ID is
  never renumbered or reused; a removed rule keeps its line as "Removed in
  x.y.z".
- **`WRITE-04`** Normative words (must, never, always, only) appear only where
  a rule is defined (a foundation, a stack guide or a skill's rules catalog), on
  a line with an ID. Everything else describes and cites.
- **`WRITE-05`** One term per concept, fixed in the [glossary](glossary.md). A synonym goes in
  `aliases`, never loose in the text.
- **`WRITE-06`** Sizes:
  - a doc over 100 lines opens with a contents list;
  - a doc nearing 500 lines is split by subject;
  - a `SKILL.md` body stays under 500 lines, and its references sit one level
    deep;
  - `AGENTS.md` and `CLAUDE.md` stay under 200 lines.
- **`WRITE-07`** No text that depends on a date ("until the next release").
  What was superseded goes to a "Deprecated" section or to the changelog.
- **`WRITE-08`** A few canonical examples, not a list of edge cases.
- **`WRITE-09`** A skill, agent or tool description follows § 3: third person,
  what it does, when to use it, and what it is not for with the alternative. A
  skill description fits in 1,024 characters, with its main use first.
- **`WRITE-10`** A hook's blocking message or a tool's error follows § 3: what
  failed, the rule ID, the doc that defines it, and how to fix it.
- **`WRITE-11`** A claim taken from outside this repository links its source. A
  conclusion drawn from it is labeled "Inference:" with what supports it.
- **`WRITE-12`** One language per corpus, English by default. Changing it is a
  decision record ([`README.md`](../README.md) § 5).

## 2. Frontmatter of a doc

```yaml
---
title: Data Flow
kind: foundation        # foundation | map | guide | capability | spec | decision
description: "What it covers and when to read it, in one or two sentences."
version: 1.0.0          # foundations and guides
origin: tc96-claude     # where this doc came from
local-changes: []       # decisions that changed this doc
applies-to: all         # maps and specs: which apps or packages
defines: DF             # prefixes this doc defines
rules: [ARCH]           # prefixes it cites
aliases: []
docs: https://...       # stack guides: the tool's official docs
mcp: none               # stack guides: the tool's own MCP server, or none
---
```

## 3. Shapes of a description and of an error

Description of a skill, agent or tool:

```text
<Does what>, <for which inputs>. Use when <triggers, in the words people use>.
Not for <neighbor case> (<the skill or agent that covers it>).
```

Blocking message of a hook, or error of a tool:

```text
Blocked: <what failed>. Rule <ID> (<path to the doc>). Fix: <the change or the
correct call>.
```

## 4. Sources

- [Skill authoring best practices](https://platform.claude.com/docs/en/agents-and-tools/agent-skills/best-practices):
  third-person descriptions, 1,024 characters, under 500 lines, one level of
  references, contents above 100 lines, one term, no time-sensitive text.
- [Claude Code: memory](https://code.claude.com/docs/en/memory): 200-line
  target for instruction files.
- [Writing effective tools for agents](https://www.anthropic.com/engineering/writing-tools-for-agents):
  descriptions written for a new teammate, actionable errors.
- [Contextual Retrieval](https://www.anthropic.com/news/contextual-retrieval):
  a chunk without its context is not found; the reason for `WRITE-01`.

## 5. History

Each entry says what changed and what a project must change to follow it.

### 1.1.0

§ 2 adds `docs` and `mcp` to the frontmatter of a stack guide.

#### What a project must change

1. Give each stack guide written as one file per tool those two keys.
2. Nothing in code.

### 1.0.0

First version: how docs, skill and agent descriptions and error messages are written so they are found by search and read on their own.

#### What a project must change

1. Give each doc the frontmatter of § 2.
2. Nothing in code.

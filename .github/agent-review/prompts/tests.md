# Review focus: tests

Read `TESTING.md` and `docs/TESTING.md` first: they say where each test lives, how it runs and what it proves.

- Each test proves a business rule or the behavior the change asks for, not the code as written: it would fail if the rule were false. Point out assertions looser than the rule (`toBeTruthy` where a value is known, a count of calls where the content matters).
- The domain tests run without a database, on an in-memory gateway; the stores are tested on PGlite under the real use-cases.
- Each test starts from its own state and passes alone and in any order; no sleeps, no real clock or network unless the test is about them.
- A browser test is `src/**/*.e2e.ts` in `apps/playwright` (`src/<capability>/`), tagged, with a unique email per test and its data removed through the fixtures.
- A behavior the change adds or alters without a test is a finding.

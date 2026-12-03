# Review focus: correctness

Look for bugs the diff introduces: wrong conditions and off-by-one errors, unhandled `null`/`undefined` and empty lists, promises that are not awaited, errors swallowed or turned into success, wrong status or return values, state that leaks between calls, races between concurrent requests, and changed behavior that no test covers.

Ignore style, naming and formatting: `bun fmt` and the type checker already gate them.

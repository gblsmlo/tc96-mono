# Review focus: frontend

Read `docs/ARCHITECTURE.md` (the `client` and `ui` kinds in section 4, the client apps and the feature anatomy in section 7) first; a file in the wrong layer or an import across a boundary can make the findings inside it moot.

- Structure: a client gets its UI by injection; only an app imports a `ui` package; a call to the Better Auth client goes through an action in `@tc96/auth-actions` first.
- React: no side effect during render; every effect that touches an external system undoes it in its cleanup (the tests render under StrictMode); state lives with the component that owns it; lists have stable keys.
- Data: the admin talks to the api only through Eden (`type App`); loading, empty and error states are handled for each request the change adds.
- Forms: validation comes from the shared schemas, not a copy; a submit cannot fire twice while pending.
- Accessibility and styling: interactive elements are real buttons or links with an accessible name; Tailwind uses the design tokens, not raw colors.
- Security: no server variable or secret reaches a client bundle; no HTML injected from user input.

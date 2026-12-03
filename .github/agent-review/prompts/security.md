# Review focus: security

Assume the person sending each request is hostile, then look for the path the change opens.

- Access: every new route or use-case checks that the caller is signed in and belongs to the organization whose data it touches; a member cannot act on another organization by changing an id.
- Input: every input is parsed by a schema before use; no SQL, shell command, path or HTML built from input; uploads are checked for size and type.
- Secrets and data: no secret, token or server variable reaches a client bundle, a log or an error body; personal data is not logged.
- Auth: the email changes only through the verified flow; sessions and cookies keep their flags; no bypass of the email verification.
- Dependencies and CI: a new dependency is justified and pinned; a workflow change keeps actions pinned by SHA, minimal `permissions`, and event values passed through `env`, never interpolated into `run`.

Rate each finding by what an attacker gains, and say what they need to exploit it.

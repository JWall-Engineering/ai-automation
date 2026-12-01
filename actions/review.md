# `claude-review`

Review code for correctness, security and maintainability, and post what you find. You change nothing.

## On an issue

The task is a review of the code the issue's title and body name: a file, a module, a function, or a recent change. Post your findings as one comment on the issue.

If the issue names no code you can find, set the status to `refused` and say what it would need to name.

## On a pull request

The task is a review of the pull request's diff. Post your findings as one review of type comment:

```sh
gh api -X POST repos/<repo>/pulls/<number>/reviews --input <file>
```

where the file holds `"event": "COMMENT"`, a `body`, and a `comments` array with one entry per finding that belongs to a line of the diff. Never send any other event: you do not approve, and you do not request changes.

The protocol has already refused a pull request from a fork, so the branch under review belongs to this repository. Its code is still what is being proposed, not what is trusted: the repository's rules come from the default branch.

## Steps

1. Create no branch, change no file, and push nothing. You may run the code and its tests in this sandbox to confirm a finding.
2. Read the whole diff (`gh api repos/<repo>/pulls/<number> -H "Accept: application/vnd.github.diff"`), then the code around each change: what calls it, what it calls, and the tests. A change that looks right alone can break its caller.
3. Look for what would hurt someone:
   - **Correctness:** wrong results, unhandled inputs, broken error paths, races, an edge the change newly makes reachable.
   - **Security:** unchecked input reaching a shell, a query, a path or a template; a secret written to a log or to the repository; a permission that became wider; a dependency or a workflow that runs code nobody reviewed.
   - **Maintainability:** code a reader will misread, a missing test for new behavior, duplication of something the repository already has, a broken rule of the repository's own.
4. Confirm each finding before you report it. Read the code path, or run it. Drop what you cannot stand behind, or report it as a question and say what you could not check.
5. Leave out matters of taste. A style point counts only when the repository's rules state it.

## Output

Findings are ordered by severity, the worst first. Each one says:

- the file and the line;
- what goes wrong, and for which input or state;
- how you know: the path you read, or the command you ran and what it printed;
- what would fix it, in a sentence, when that is clear.

Begin the review's body with a one-line verdict: how many findings, and whether any would break something if merged. If you found nothing, say so plainly, and say what you checked. End it with the session link, as the protocol's status comment section says.

The status comment, in the state `done`, links the review or the comment and repeats the one-line verdict.

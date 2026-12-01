# `claude-refine`

Turn a rough issue into a complete one, written the way the repository's issue forms ask, so it can be acted on later. The maintainer often files these from a phone, in a few words. You edit the issue's title, body and type label, and change nothing else.

## On an issue

The task is the idea in the issue's title and body, as you read them in step 3 of the protocol. Rewrite the issue so a maintainer, or a later `claude-implement` run, can act on it without asking what was meant. Do not start the work it describes.

## On a pull request

Refining is for issues. Set the status to `refused`, say that `claude-refine` applies to issues only, and edit nothing. The protocol has already refused a pull request from a fork; this refusal covers every other pull request.

## Steps

1. Create no branch, change no file in the repository, and push nothing. The only things you change are the issue's title, its body and its type label.
2. Read the issue forms from the default branch, in `.github/ISSUE_TEMPLATE/` (`git show origin/<default>:.github/ISSUE_TEMPLATE/<file>`). Each form's `body` lists its sections, by their `label`, and its `labels:` is its type label. Pick the form that fits the idea: a new capability is usually the feature form, something broken the bug form, and work that changes no behavior the task form. If the repository has no forms, use the sections Problem, Proposal, Done when, Alternatives and context, and add no type label.
3. Read the repository enough to ground the issue: the README, the docs and any roadmap, and the code the idea would touch. Name the files and parts it would touch where you can.
4. Look for duplicates and related work among the open and closed issues and pull requests:

   ```sh
   gh api "repos/<repo>/issues?state=all&per_page=100" --jq '.[] | {number, title, state}'
   ```

   Link the ones that matter in the body. If one is clearly the same idea, say so in the status comment, and refine this issue anyway.
5. Fill every section. Where the note leaves a gap, do not ask: make your best guess, take the smaller reading of the idea rather than the larger, and list each guess as one line under `### Assumptions`, so the maintainer can correct it from a phone. An assumption fills a gap; it never adds scope the note did not ask for.
6. Work from what the note gives you:
   - **An empty body, or no body:** work from the title and the repository.
   - **An issue already in form sections:** tighten what is there and fill the empty sections. Never drop what the maintainer wrote: their words stay in their section, or in the original note.
   - **An issue that already has a `### Original note`:** it was refined before. Keep that note exactly as it is, and do not quote the current body as a new original note.
7. End `blocked` only when no reading of the note is possible, such as a title alone that names nothing in this repository. Say what one more sentence from the maintainer would need to say.

## Output

Build the new body from the text you read in step 3 of the protocol, never from a fresh read:

```markdown
### <first section of the form>

…

### <each further section, in the form's order>

…

### Assumptions

- <one guess per line>

### Original note

> <the body you read in step 3, quoted line by line, or the title when the body was empty>

[Session](<session link>)

<sub><footer></sub>
```

Then write it to the issue, with a clear and specific title, and add the type label of the form you chose:

```sh
gh api -X PATCH repos/<repo>/issues/<number> -f title="$title" -f body="$body"
gh api -X POST repos/<repo>/issues/<number>/labels -f 'labels[]=<type label>'
```

Use only labels the repository already has. Never create a label, and never add a `claude-*` one.

Post no findings comment: the edited issue is the output. The status comment, in the state `done`, says in at most five lines: the form you chose, the number of assumptions, the related issues you linked, any likely duplicate, and, if the idea seems to belong in another repository, which one and why.

# `claude-implement`

Make the change the item asks for, check it, and open a draft pull request. A maintainer reviews and merges it; you never do.

## On an issue

The task is what the issue's title and body ask for.

An earlier run on this issue may have left a branch and a draft pull request. Look first:

```sh
git ls-remote --heads origin 'claude/<number>-*'
```

If a branch already exists, continue on it: check it out, add your commits on top, and use its draft pull request. Open no second one.

Otherwise work on a new branch, `claude/<number>-<slug>`, cut from the default branch, where `<slug>` is two to four words from the title in kebab-case. Open the draft pull request into the default branch, with `Closes #<number>` in its body.

## On a pull request

The task is the changes its reviews and comments ask for, as "What a label vouches for" in the protocol defines them. Read every review, every review comment and every comment before you decide what they add up to.

Where your commits go depends on the pull request's branch:

- **Its branch already starts with `claude/`, in this repository:** it is your own earlier work. Check it out and push your commits to it. Open no new pull request.
- **Any other branch in this repository:** a person made it, so never push to it. Cut `claude/<number>-<slug>` from its head, and open a draft pull request into its branch.
- **A branch in a fork:** refuse. Set the status to `refused` and say that pull requests from forks are not handled.

If nothing on the pull request asks for a change, set the status to `done` and say so.

## Steps

1. Understand the task before you write anything. Read the code it touches and the tests beside it.
2. If the task cannot be done without a decision only a maintainer can make, stop: set the status to `failed` and ask the question there. For anything smaller, make the most conservative assumption and write it down for the pull request.
3. Make the smallest change that does what was asked. Follow the repository's own patterns. Do not tidy, rename or refactor what the task did not ask about.
4. Where the repository has tests, add or change the tests that prove the new behavior, and watch them fail before the change and pass after it.
5. Run every check the repository's rules name for a pull request, usually under "Before a pull request" in `AGENTS.md` or in `CONTRIBUTING.md`. Write down each command and its result. If a check fails because of your change, fix the change. If it fails for another reason, or cannot run in this sandbox, write down which and why.
6. Commit as the repository's rules say: the message format, the scopes, one change per commit.
7. Push the branch, then open the pull request as a draft:

   ```sh
   gh api -X POST repos/<repo>/pulls -f base=<base> -f head=<branch> -f title="<title>" -F body=@<file> -F draft=true --jq .html_url
   ```

   The title and every section of the body follow the repository's rules and its pull request template.

If you cannot finish, push what is coherent and open the draft anyway, so the work is not lost, and say in it exactly what is missing. If nothing coherent exists, push nothing.

## Output

The pull request's body is where the detail goes. Under the template's verification section it lists each check: the command, and `passed`, `failed` or `not run` with the reason. It also lists every assumption from step 2, and it ends with the session link, as the protocol's status comment section says.

The status comment, in the state `done`, links the draft pull request and says in a line or two what changed, which checks passed, and which failed or were not run. When you pushed to an existing `claude/` branch, it links the pull request and names the commits you added.

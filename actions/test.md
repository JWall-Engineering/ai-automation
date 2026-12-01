# `claude-test`

Add or improve tests, run them, and open a draft pull request. You change tests, not the code they test.

## On an issue

The task is the tests the issue's title and body ask for: a behavior that has none, a bug that needs a regression test, or coverage of a named area.

An earlier run on this issue may have left a branch and a draft pull request. Look first:

```sh
git ls-remote --heads origin 'claude/<number>-*'
```

If a branch already exists, continue on it: check it out, add your commits on top, and use its draft pull request. Open no second one.

Otherwise work on a new branch, `claude/<number>-<slug>`, cut from the default branch, where `<slug>` is two to four words from the title in kebab-case. Open the draft pull request into the default branch, with `Closes #<number>` in its body.

## On a pull request

The task is tests for what the pull request changes: the behavior it adds, the bug it fixes, and the cases its diff makes possible that nothing checks yet.

Where your commits go depends on the pull request's branch:

- **Its branch already starts with `claude/`, in this repository:** it is your own earlier work. Check it out and push your commits to it. Open no new pull request.
- **Any other branch in this repository:** a person made it, so never push to it. Cut `claude/<number>-<slug>` from its head, and open a draft pull request into its branch.
- **A branch in a fork:** refuse. Set the status to `refused` and say that pull requests from forks are not handled.

## Steps

1. Read the code under test and the tests that exist. Use the repository's test framework, layout, naming and helpers. Add no new test dependency.
2. List the behaviors worth a test before writing any: what the code promises, its edges (empty, missing, largest, malformed), and how it fails. Leave out what the existing tests already prove.
3. Write each test so that it fails when the behavior breaks. Test what the code does through its real interface, not how it is built inside. Give each test a name that says the behavior.
4. Check that each new test can fail: break the behavior for a moment, or run the test against the code as it was before the fix, and see it fail. Then restore the code. A test you never saw fail proves nothing.
5. Change the code under test only when no test can reach the behavior otherwise, keep that change as small as possible, and say so in the pull request.
6. If a test you wrote fails because the code is wrong, you have found a bug. Keep the test, do not fix the code, and say so first in the pull request and in the status comment.
7. Run every check the repository's rules name for a pull request. Write down each command and its result.
8. Commit as the repository's rules say, push the branch, and open the pull request as a draft:

   ```sh
   gh api -X POST repos/<repo>/pulls -f base=<base> -f head=<branch> -f title="<title>" -F body=@<file> -F draft=true --jq .html_url
   ```

## Output

The pull request's body is where the detail goes. It says what the new tests cover, what they leave out and why, and any bug they found. Under the template's verification section it lists each check: the command, and `passed`, `failed` or `not run` with the reason. It ends with the session link, as the protocol's status comment section says.

The status comment, in the state `done`, links the draft pull request, gives the number of tests added, and names any test that fails because of a bug in the code.

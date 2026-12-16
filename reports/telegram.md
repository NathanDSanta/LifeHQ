LifeHQ round report: GitHub (Claude)

Done (1 pull request, all checks green):

- #43 GitHub: LifeHQ signs in as your own GitHub App, with no token or secret, and can only read the repositories you choose.
  - Each repository gets a note with its details, pull requests and latest commits.
  - A project can follow a repository, and its tasks get ids (LIF-3). They move by themselves: a commit puts a task in progress, an open pull request puts it in verification, a merge marks it done.
  - One pull request can close several tasks.
  - Each state's triggers can be changed in Settings, GitHub.
  - New project board with a column for each state.
  - Pull request screenshots, private ones too, are saved to the repository's gallery.

Waiting for you:
- Merge #41, then #42, then #43 (each builds on the one before).
- Make the GitHub App (wiki page GitHub, about 5 minutes) and sign in. I could only test against a stand-in GitHub, not your real account.

PRs: https://github.com/NathanDSanta/LifeHQ/pulls
Website: https://nathandsanta.github.io/LifeHQ/
Releases: https://github.com/NathanDSanta/LifeHQ/releases
Guides: https://github.com/NathanDSanta/LifeHQ/wiki

Screenshots are above. The 4-page PDF is below.

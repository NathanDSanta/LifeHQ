LifeHQ round report: docs for 0.3.0, without the 3D hub (Claude)

Done (2 pull requests, all checks green):

- #46 Removes the 3D hub and the desktop companion from the app: the top bar button, :Hub, the tray's companion and hub graphics, the Desktop settings category, the 3D models (about 26 MB) and their tools, and Three.js. Old settings still load and your notes aren't touched. The code stays in git history for the new project.
- #47 Updates every doc:
  - website: new sections for writing, the planner and map, GitHub and sync, with new screenshots
  - the 4-page PDF guide, rewritten
  - the wiki: the hub and companion pages are gone, and the others are updated
  - README and CONTRIBUTING
  - release announcements now send the new screenshots
  - also a small fix: place links in previews show their words, not the geo: address

Waiting for you: merge #46, then #47 (built on it). The website and wiki publish when #47 lands on develop. Removing the hub is a breaking change, so the next release would be 0.4.0. Tell me if you want me to merge and release.

PRs: https://github.com/NathanDSanta/LifeHQ/pulls
Website: https://nathandsanta.github.io/LifeHQ/
Releases: https://github.com/NathanDSanta/LifeHQ/releases
Guides: https://github.com/NathanDSanta/LifeHQ/wiki

Screenshots are above. The new PDF guide is below.

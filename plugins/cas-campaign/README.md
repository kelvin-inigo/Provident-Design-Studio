# cas-campaign (Cowork plugin)

Paste the team's ad-copy brief (one block per AD CREATIVE, `Header:` … `CTA:`, `DELIVERABLES = N`)
and attach the developer's brochure PDF. Claude builds one CAS project per creative, with the copy
word for word and a photo picked and cropped from the brochure. It checks the real renders and
hands over session files the designer opens in CAS with **Open Session**.

## Needs

- **The provident-studio connector on your Mac.** In the Provident Design Studio repo, run
  `sh tools/studio-mcp/install.sh`, then quit and reopen Claude. Google Chrome must be installed.
- **Cowork working in your `~/Claude` folder.** Projects and photos go to
  `~/Claude/Provident Studio/<Project>/`, which both Cowork and the connector can reach.

## What stays in CAS

Setting up the campaign ticket, the Arabic, audience projects, Animated, the MVP video, and Send to
copy check.

The same skill for Claude Code lives in the repo at `.claude/skills/cas-campaign/`, and drives the
studio without the connector. Keep the two in step.

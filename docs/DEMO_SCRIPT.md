# Demo script (3 to 4 minutes, screen recording with your own voice)

Record on the **live** Vercel link. Have `samples/bad_UNKNOWN_CREATOR.xlsx` and `samples/good_14_creators.xlsx` ready.

1. **The 3 P's (20 s).** Open *How it works*. "The person is the Glowleaf brand manager. Her problem is nine days to lock a campaign and one deal in four closing above the approved rate. The promise: upload one Excel file, hear back once, nothing above a creator's maximum ever closes."
2. **Bad file (30 s).** On the Deal Desk drop `bad_UNKNOWN_CREATOR.xlsx`. Read the plain error with its row number. Open *Outbox*: nothing went to creators.
3. **Good file (30 s).** Drop `good_14_creators.xlsx`, pick *Save money*, set "creators needed" to 12, press *Start outreach*. Open *Outbox*: one invite per creator, every subject starts with `[INV-xxx]`, delivery "simulated".
4. **Simulator (80 s).** Open *Simulator* and use presets on different creators: Accept (confirmed at the standard fee), Ask ₹12,000 (counter for a quick replier in Save money mode), Ask above max (we offer the approved fee once, then a polite no on a second ask), Exclusivity (escalated, not agreed, not refused), Unclear (asks once), Opt out (nothing sent again), plus Hinglish and the injection attempt (never confirmed).
5. **Decision log (20 s).** Back on the Deal Desk click a row: the thread and the rules in plain words, e.g. "Rule R10: the ask is above the approved limit, so we offered the approved fee once."
6. **Time travel (30 s).** In the Simulator press +50 min (one reminder each), then +100 min (no response), then +125 min. Open *Outbox*: exactly one `Creator outreach summary`; show the exact lines.
7. **ROI (15 s).** Deal Desk: deals above approved fee 0, manager touches, hours saved (editable assumptions), fee drift.
8. **Repo, Actions, Vercel (20 s).** Show the public GitHub repo, a green CI run, an Engine workflow run, and the Vercel deployment on the same commit.

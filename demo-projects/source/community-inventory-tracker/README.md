# Community inventory tracker — intentional failure

A fictional inventory update reducer used to demonstrate ProofTrail’s real failure path. Four tests pass. The newest-update regression test intentionally fails because the reducer contains a reversed timestamp comparison.

Suggested ProofTrail description: “A community inventory reducer with validation and immutable updates. The included conflict-ordering regression deliberately exposes a stale-record bug for a genuine failed-test walkthrough.”

Run: `python3 -m pip install -r requirements.txt && python3 -m pytest -q`

Expected: **4 passed, 1 failed**.

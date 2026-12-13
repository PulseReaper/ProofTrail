# Upload-ready demo projects

Each ZIP has its project files at the archive root, ready for ProofTrail’s CodeBuild source override. Do not create another ZIP around the extracted parent folder. Editable copies are included under `source/`.

| ZIP | Test command | Expected result |
|---|---|---|
| `wildfire-early-warning.zip` | `python3 -m pip install -r requirements.txt && python3 -m pytest -q` | 5 passed |
| `accessible-transit-planner.zip` | `npm test` | 4 passed |
| `community-inventory-tracker.zip` | `python3 -m pip install -r requirements.txt && python3 -m pytest -q` | 4 passed, 1 failed intentionally |

The inventory project deliberately mishandles an update conflict so its newest-update regression test fails. This demonstrates a real failed-test path; it is not a fabricated dashboard status.

## Suggested recording sequence

1. Submit the wildfire ZIP as the student, wait for passing evidence, approve it as the mentor, and open the signed public proof without logging in.
2. Submit the transit ZIP to show a dependency-free Node test run.
3. Submit the inventory ZIP and inspect its failing test log. It moves to **Tests failed** and cannot be approved.
4. Optionally use the seeded `sample-aisha-transit` record to demonstrate **Request changes**.

Suggested project descriptions are in each archive’s README. Keep the archives small and upload only the supplied fictional source.

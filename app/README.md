# Challenge UI · React 17

The task page and the leaderboard share one router. The [scoreboard](src/components/ScoreComponent.jsx) distinguishes loading, service failures, an empty competition and a valid ranking. Retrying leaves the user on the same page.

## Checks

From this folder, run `node check-scores.cjs` and `node --test outcomes.test.cjs` on Node 20+ for the offline contract and outcome checks. Neither script needs installed packages.

For the React tests use the original compatible Create React App toolchain with `npm ci` and `npm test -- --watchAll=false`. The tests mock the score service. For interactive local development `npm start` serves the UI on port 3000. The score service expects a local API on port 8080.

The UI preserves server order and duplicate task names. It flags ties only among displayed rows. The historical API supplies titles only, so distinct task counts remain unknown. For a richer export the optional `taskIds` field must contain one nonempty, trimmed string ID per successful submission, aligned with `tasks`. Partial lists trigger the normal error state. Titles and IDs are compared exactly, including case. The optional field is exercised with fixtures and leaves the service contract unchanged.

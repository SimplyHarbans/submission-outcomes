# Challenge UI · React 17

The task page and the leaderboard share one router. The [scoreboard](src/components/ScoreComponent.jsx) distinguishes loading, service failures, an empty competition and a valid ranking. Retrying leaves the user on the same page.

## Checks

From this folder, run `node check-scores.cjs` for the offline API contract checks. The script needs no installed packages.

For the React tests use the original compatible Create React App toolchain with `npm ci` and `npm test -- --watchAll=false`. The tests mock the score service. For interactive local development `npm start` serves the UI on port 3000. The score service expects a local API on port 8080.

The UI preserves the ranking and duplicate task names supplied by the API. Task names are separated for readability. The service defines how submissions are counted.

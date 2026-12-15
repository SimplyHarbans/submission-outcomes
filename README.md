# Submission outcomes · Kotlin and Java

[Portfolio in one minute](https://simplyharbans.github.io/#overview) · [Two events can describe the same item](https://simplyharbans.github.io/blog/missing-wheel/)

<a id="count-reservations-instead-of-successful-retries"></a>

## How many bookings did a successful retry create?

I follow the command, approval and receipt through a retried operation. A second successful response can refer to the original reservation. Counting responses would overstate the business result.

[Read the Kotlin reviewer](kotlin-review/src/main/kotlin/timbre/ShiftReview.kt) · [Inspect the retried shift](kotlin-review/examples/retried-shift.json) · [Explore idempotency](https://simplyharbans.github.io/field-guide/#BE12)

The Kotlin reviewer reads a complete `timbre.pilot.v1` shift from the [Python pilot](https://github.com/SimplyHarbans/timbre-studio). The guided Studio demo exports one workspace case. Use the [Python case verifier](https://github.com/SimplyHarbans/timbre-acceptance/tree/master/workspace-review) for that file. The Node comparison below applies the same counting question to task submissions.

[Recover a lost reply](https://simplyharbans.github.io/workspace/#/demo) · [Run the Kotlin example](#review-a-timbre-retry-in-kotlin)

## Original submission analysis

Bo has four successful submissions. Ari has three. Who completed more tasks? A team lead can answer that question only if retries and repeated titles are distinguishable.

Run this read-only comparison on Node.js 20 or later. No server, package installation or submitted code is needed.

```sh
node app/review.cjs
node app/check-scores.cjs
node --test app/outcomes.test.cjs app/review.test.cjs
```

| Player | Successes | Distinct tasks | What the evidence supports |
| --- | ---: | ---: | --- |
| Bo | 4 | 2 | Two successes repeated earlier task IDs. |
| Ari | 3 | 3 | All three IDs differ. Ari leads or ties. |
| Kai | 3 | 1–3 | IDs are missing. Kai could tie Ari. |

Try changing the [sample data](app/examples.json) and running `node app/review.cjs app/examples.json`. The [comparison](app/src/components/outcomeReview.js) uses the React scoreboard’s validation and preserves its server ordering. With no identifiers, even different titles could reflect one renamed task. Ranking bounds apply to the displayed rows only. They assume stable IDs where supplied.

## Review a Timbre retry in Kotlin

The [standalone Kotlin reviewer](kotlin-review/README.md) compares the activity trail with the original reservation and flags mismatched approvals, commands, receipts and totals. Use JDK 17+ and Maven 3.9+ from this repository root. The included synthetic shift should report three activity events and one distinct Cedar booking.

```sh
cd kotlin-review
mvn verify
java -jar target/shift-review-1.0.0.jar examples/retried-shift.json
```

## Does a recovered booking count twice?

The [Timbre](https://github.com/SimplyHarbans/timbre-studio) pilot records a recovered receipt, a replayed retry and a booked event. They all refer to the same reservation. Run this from the parent directory of both repositories with Python 3.11+ and Node.js 20+.

```sh
python3 -B timbre-studio/pilot.py | node submission-outcomes/app/review.cjs -
```

The default synthetic report shows `activity: 3` and `distinctBookings: 1`. To try an existing export, run `node app/review.cjs report.json` from this repository. Only the three named activity types count. Each must match a booking ID and request ID in the export. Each booking needs exactly one booked event. A lost reply needs a later receipt for the same request. An unmatched event, duplicate booking, repeated request or outstanding reply leaves the total unknown. Empty evidence also returns no total.

Exit 0 means a nonempty score comparison completed or the reported booking identities agreed. Exit 1 flags missing results or a booking review. Exit 2 flags an invalid file or response format. Use trusted local JSON exports with unique field names. This check cannot establish approval, verify a command ID, or detect a booking missing from both sources. See the [acceptance checks](https://github.com/SimplyHarbans/timbre-acceptance) and [invoice review](https://github.com/SimplyHarbans/timbre-invoice-review) for independent checks.

## Original Spring Boot and React scoreboard

A full-stack exercise in linking programming tasks, submissions and a leaderboard. The original project combines a Java 11 / Spring Boot 2.4 API, H2 and a React 17 client. The scoreboard is the simplest feature to explore independently.

## Inspect a complete feature

1. The [score repository](src/main/java/com/cognizant/code/competition/repository/ScoreRepository.java) selects the leading users by successful submissions.
2. The [service](src/main/java/com/cognizant/code/competition/service/impl/ScoreServiceImpl.java) associates each player with their task names.
3. The [React client](app/src/components/ScoreComponent.jsx) requests `GET /score/topScoreDetails` and presents a ranked table. It distinguishes empty results from a failed request and offers a retry.

```json
[{"userName":"Ari","successCount":2,"tasks":["Pairs","Paths"]}]
```

## Would two successes count as two completed tasks?

The leaderboard still ranks by successful submissions. Its [read-only comparison](app/src/components/readScores.js) also counts exact title repeats and shows which displayed players share a score. If the service returns `["Paths","Paths"]`, one title appears twice. A retry and two different tasks with the same title look identical.

The original endpoint supplies no stable task IDs, so the UI shows **IDs unavailable** for distinct completions. Try the optional export format in the offline checks to see how the result changes.

| Optional task IDs in submission order | Distinct completed tasks | Repeat successes |
| --- | ---: | ---: |
| `["p1","p1"]` | 1 | 1 |
| `["p1","p2"]` | 2 | 0 |

Each displayed player is evaluated independently. The top-three response cannot establish the number of ties outside its window, the total number of attempts or the rate of success.

## Verify the scoreboard

```sh
node app/check-scores.cjs
node --test app/outcomes.test.cjs
```

Use Node 20+ for these dependency-free checks. They cover the response shape, inconsistent values, missing IDs, ties and distinct outcomes. See the [client instructions](app/README.md) for the mocked component tests. The Maven project uses `mvn test` for its backend tests.

## Scope

The service counts successful submissions. Repeated solutions can count more than once, and tied rankings have no explicit tie-break. A competition owner would need to choose the scoring policy before changing the query. This is a historical local exercise. Keep the submission service offline and use only trusted examples. The scoreboard checks require no submission execution.

---

[Harbans Singh Grewal](https://github.com/SimplyHarbans) · [Software Delivery Intelligence](https://simplyharbans.github.io/ai-engineering/#walkthrough) · [Studio architecture](https://simplyharbans.github.io/timbre/) · [All components](https://simplyharbans.github.io/#projects) · [Engineering blog](https://simplyharbans.github.io/blog/) · [CV](https://simplyharbans.github.io/cv/)

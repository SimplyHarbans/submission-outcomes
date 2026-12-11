# Coding challenge · Spring Boot and React

A full-stack exercise in linking programming tasks, submissions and a leaderboard. The original project combines a Java 11 / Spring Boot 2.4 API, H2 and a React 17 client. The scoreboard is the simplest feature to explore independently.

## Inspect a complete feature

1. The [score repository](src/main/java/com/cognizant/code/competition/repository/ScoreRepository.java) selects the leading users by successful submissions.
2. The [service](src/main/java/com/cognizant/code/competition/service/impl/ScoreServiceImpl.java) associates each player with their task names.
3. The [React client](app/src/components/ScoreComponent.jsx) requests `GET /score/topScoreDetails` and presents a ranked table. It distinguishes empty results from a failed request and offers a retry.

```json
[{"userName":"Ari","successCount":2,"tasks":["Pairs","Paths"]}]
```

## Verify the scoreboard

```sh
node app/check-scores.cjs
```

This dependency-free check covers the response shape and inconsistent values. See the [client instructions](app/README.md) for the mocked component tests. The Maven project uses `mvn test` for its backend tests.

## Scope

The service counts successful submissions. Repeated solutions can count more than once, and tied rankings have no explicit tie-break. A competition owner would need to choose the scoring policy before changing the query. This is a historical local exercise. Keep the submission service offline and use only trusted examples. The scoreboard checks require no submission execution.

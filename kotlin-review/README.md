# Timbre shift review · Kotlin

A coordinator sees a recovered receipt, a replayed retry and a booked event. Did the desk reserve three rooms? This independent command reads a complete synthetic Timbre export and explains which activity belongs to the same outcome.

## Try it

Use JDK 17 or later and Maven 3.9 or later. From this directory:

```sh
mvn verify
java -jar target/shift-review-1.0.0.jar examples/retried-shift.json
```

The sample is an unmodified synthetic export from [Timbre's pilot](https://github.com/SimplyHarbans/timbre-studio/blob/9cc794310463659ff36706b9cccfb8e71d88444a/pilot.py). It reports three activity events and one distinct Cedar reservation for R-101. Maven can fetch dependencies on the first build. The resulting JAR needs only Java and reads input locally.

To review a fresh synthetic export, run the following from the parent of both repositories. Timbre's pilot requires Python 3.11 or later.

```sh
python3 -B timbre-studio/pilot.py | java -jar submission-outcomes/kotlin-review/target/shift-review-1.0.0.jar -
```

For a negative example, change the sample's `retry_replayed.command_id` in a copy and check it again. The activity remains visible, but the reservation count becomes **unknown** and the diagnostic names the disagreement.

| Exit | Meaning |
| --- | --- |
| 0 | The relevant evidence agrees. A completed decline can support zero reservations. |
| 1 | Trace, booking or checked metrics disagree, or a request has no terminal evidence. The overall outcome count is withheld. |
| 2 | The file is unreadable, malformed or outside the complete-shift format. |

## What the check establishes

Activity counts include only receipt recovery, retry replay and booking events. The separate outcome count comes from unique booking rows with matching booked events, approval terms and, when interrupted, the ordered lost reply, restart, recovered receipt and replay. The receipt and replay must carry the approved command and quote IDs and the same booking ID. The report also checks selected shift totals against the trace.

This is evidence consistency inside one export. It cannot authenticate the export, establish who really consented, prove a write to a live calendar, or find a reservation absent from every source. It does not check invoice registration, policy answers or routing decisions. The narrow recovered handoff is outside this contract. Use [Timbre's acceptance checks](https://github.com/SimplyHarbans/timbre-acceptance) and [invoice checker](https://github.com/SimplyHarbans/timbre-invoice-review) for those separate handoffs. The Kotlin command does not contact the submission service or run submitted code.

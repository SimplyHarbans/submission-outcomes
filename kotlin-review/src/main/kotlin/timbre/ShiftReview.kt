package timbre

import com.fasterxml.jackson.core.StreamReadFeature
import com.fasterxml.jackson.databind.DeserializationFeature
import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.json.JsonMapper
import java.io.InputStream
import java.nio.file.Files
import java.nio.file.Path
import kotlin.system.exitProcess

private val parser = JsonMapper.builder()
    .enable(StreamReadFeature.STRICT_DUPLICATE_DETECTION)
    .enable(DeserializationFeature.FAIL_ON_TRAILING_TOKENS)
    .build()

private val sequence = listOf("response_lost", "service_restarted", "receipt_recovered", "retry_replayed")
private val bookingTerms = listOf("customer_id", "room", "slot", "amount_minor", "currency")
private val offerTerms = bookingTerms + listOf("attempt", "guests", "step_free")
private val completedWithoutBooking = setOf("declined", "handoff", "clarify", "rejected", "policy_cited", "policy_withheld")
private val eventKinds = completedWithoutBooking + sequence +
    setOf("quoted", "approved", "competing_booking", "conflict", "booked", "invoice_exported", "duplicate_skipped")

internal data class Outcome(val requestId: String, val bookingId: String, val room: String,
                            val slot: String, val replayed: Boolean)

internal data class Review(val activity: Map<String, Int>, val bookings: List<Outcome>,
                           val issues: List<String>) {
    val outcomeCount: Int? get() = if (issues.isEmpty()) bookings.size else null

    fun display(): String = buildString {
        appendLine("Confirmation activity: ${activity.values.sum()} events")
        activity.forEach { (kind, count) -> appendLine("  $kind: $count") }
        appendLine("Distinct reservations supported by the export: ${outcomeCount ?: "unknown"}")
        if (issues.isEmpty()) {
            bookings.forEach { outcome ->
                appendLine("  ${outcome.requestId} → ${outcome.bookingId} · ${outcome.room} at ${outcome.slot}")
                if (outcome.replayed) appendLine("    The recovered receipt and replay identify this same reservation.")
            }
        } else {
            issues.forEach { appendLine("  Review: $it") }
        }
    }
}

private fun JsonNode.text(key: String): String {
    val value = path(key)
    require(value.isTextual && value.asText().isNotBlank() && value.asText().none { it.isISOControl() }) {
        "Missing or invalid $key."
    }
    return value.asText()
}

private fun JsonNode.rows(key: String): List<JsonNode> {
    val value = path(key)
    require(value.isArray && value.all { it.isObject }) { "Expected an array of $key objects." }
    return value.toList()
}

private fun agrees(left: JsonNode, right: JsonNode, keys: List<String>): Boolean =
    keys.all { left.hasNonNull(it) && left[it] == right[it] }

private fun validateTrace(id: String, trace: List<JsonNode>, booking: JsonNode?, issues: MutableList<String>) {
    fun flag(message: String) { issues += "$id: $message" }
    val kinds = trace.map { it.text("type") }
    val recovery = kinds.filter { it in sequence }
    val booked = trace.filter { it.text("type") == "booked" }
    if (booking == null && (booked.isNotEmpty() || recovery.isNotEmpty())) {
        flag("Confirmation activity has no reservation row.")
    }
    if (booking != null && (booked.size != 1 || !agrees(booked.single(), booking, bookingTerms + "booking_id"))) {
        flag("The reservation needs exactly one matching booked event.")
    }
    if (recovery.isNotEmpty() && (recovery != sequence ||
                (booking != null && kinds.indexOf("booked") <= kinds.indexOf("retry_replayed")))) {
        flag("Lost reply, restart, receipt and replay must occur once in order before booking.")
    }

    var quote: JsonNode? = null
    var approved: JsonNode? = null
    val quoted = mutableSetOf<String>()
    var finished = false
    trace.forEachIndexed { index, event ->
        val kind = kinds[index]
        if (finished && (kind in sequence || kind in setOf("quoted", "approved", "conflict", "booked") ||
                    kind in completedWithoutBooking)) {
            flag("Unexpected $kind after a terminal outcome.")
        }
        when (kind) {
            "quoted" -> {
                if (!quoted.add(event.text("quote_id")) || quote != null) flag("Repeated or overlapping quote.")
                quote = event
                approved = null
            }
            "approved" -> {
                if (approved != null || quote?.let { agrees(event, it, offerTerms + "quote_id") } != true) {
                    flag("Approval does not match the open quote and terms.")
                }
                approved = event
            }
            "conflict" -> {
                if (approved?.let { agrees(event, it, listOf("quote_id")) } != true) {
                    flag("Conflict does not match an active approval.")
                }
                quote = null
                approved = null
            }
            "response_lost", "receipt_recovered", "retry_replayed" -> {
                if (approved?.let { agrees(event, it, listOf("quote_id", "command_id")) } != true) {
                    flag("$kind does not match the approved command and quote.")
                }
                if (kind != "response_lost" &&
                    booking?.let { agrees(event, it, listOf("booking_id")) } != true) {
                    flag("$kind does not identify the exported reservation.")
                }
            }
            "booked" -> {
                if (approved?.let { agrees(event, it, bookingTerms) } != true) {
                    flag("The booking terms do not match an active approval.")
                }
                finished = true
            }
            in completedWithoutBooking -> finished = true
        }
    }
    if (!finished) flag("No terminal outcome is evidenced.")
}

internal fun review(input: InputStream): Review {
    val report = parser.readTree(input)
    require(report?.isObject == true && report.path("schema").asText() == "timbre.pilot.v1" &&
        !report.has("scope")) { "Expected a complete Timbre shift export." }
    val bookings = report.rows("bookings")
    val events = report.rows("events")
    val metrics = report.path("metrics")
    require(metrics.isObject) { "Expected complete shift metrics." }
    val issues = mutableListOf<String>()
    val eventsByRequest = events.groupBy { it.text("request_id") }
    val bookingsByRequest = bookings.groupBy { it.text("request_id") }
    val identities = bookings.map { it.text("request_id") to it.text("booking_id") }
    if (identities.map { it.second }.distinct().size != identities.size) issues += "Repeated booking ID."
    if (events.isEmpty()) issues += "No shift events were supplied."
    val commands = mutableSetOf<String>()
    val quoteIds = mutableSetOf<String>()
    events.forEach {
        when (val kind = it.text("type")) {
            "approved" -> if (!commands.add(it.text("command_id"))) issues += "Repeated approval command ID."
            "quoted" -> if (!quoteIds.add(it.text("quote_id"))) issues += "Repeated quote ID."
            !in eventKinds -> issues += "Unrecognized shift event: $kind."
        }
    }
    for (id in eventsByRequest.keys + bookingsByRequest.keys) {
        val matching = bookingsByRequest[id].orEmpty()
        if (matching.size > 1) issues += "$id: multiple reservation rows for one request."
        validateTrace(id, eventsByRequest[id].orEmpty(), matching.singleOrNull(), issues)
    }
    val counts = events.groupingBy { it.text("type") }.eachCount()
    val activity = listOf("receipt_recovered", "retry_replayed", "booked").associateWith { counts[it] ?: 0 }
    val expectedMetrics = mapOf(
        "unique_requests" to eventsByRequest.size,
        "approvals" to (counts["approved"] ?: 0),
        "conflicts" to (counts["conflict"] ?: 0),
        "database_bookings" to bookings.size,
        "unresolved_before_recovery" to (counts["response_lost"] ?: 0),
        "unresolved_after_recovery" to 0,
    )
    for ((key, expected) in expectedMetrics) {
        val actual = metrics.path(key)
        if (!actual.isIntegralNumber || actual.bigIntegerValue() != expected.toBigInteger()) {
            issues += "Metric $key disagrees with the expected complete-shift value $expected."
        }
    }
    val outcomes = bookings.map { booking ->
        val id = booking.text("request_id")
        Outcome(id, booking.text("booking_id"), booking.text("room"), booking.text("slot"),
                eventsByRequest[id].orEmpty().any { it.text("type") == "retry_replayed" })
    }
    return Review(activity, outcomes, issues.distinct())
}

fun main(args: Array<String>) {
    if (args.size != 1) {
        System.err.println("Usage: java -jar shift-review-1.0.0.jar <shift.json|->")
        exitProcess(2)
    }
    try {
        val review = if (args[0] == "-") review(System.`in`)
            else Files.newInputStream(Path.of(args[0])).use(::review)
        print(review.display())
        exitProcess(if (review.outcomeCount == null) 1 else 0)
    } catch (error: IllegalArgumentException) {
        System.err.println("Invalid shift export. ${error.message}")
        exitProcess(2)
    } catch (_: java.io.IOException) {
        System.err.println("Could not read a valid JSON shift export.")
        exitProcess(2)
    }
}

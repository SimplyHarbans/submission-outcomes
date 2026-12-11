package timbre

import com.fasterxml.jackson.databind.JsonNode
import com.fasterxml.jackson.databind.ObjectMapper
import com.fasterxml.jackson.databind.node.ArrayNode
import com.fasterxml.jackson.databind.node.ObjectNode
import org.junit.jupiter.api.Assertions.*
import org.junit.jupiter.api.Test
import java.nio.file.Files
import java.nio.file.Path

class ShiftReviewTest {
    private val json = ObjectMapper()

    private fun sample() = json.readTree(Files.readString(Path.of("examples/retried-shift.json"))) as ObjectNode
    private fun result(report: JsonNode) = review(json.writeValueAsBytes(report).inputStream())
    private fun events(report: ObjectNode) = report["events"] as ArrayNode
    private fun event(report: ObjectNode, kind: String) =
        events(report).first { it["type"].asText() == kind } as ObjectNode

    @Test
    fun `three activity events support one reservation`() {
        val reviewed = result(sample())
        assertEquals(mapOf("receipt_recovered" to 1, "retry_replayed" to 1, "booked" to 1), reviewed.activity)
        assertEquals(1, reviewed.outcomeCount)
        assertTrue(reviewed.display().contains("R-101"))
    }

    @Test
    fun `a direct booking does not need retry evidence`() {
        val report = sample()
        val omitted = setOf("response_lost", "service_restarted", "receipt_recovered", "retry_replayed")
        val retained = events(report).filter { it["type"].asText() !in omitted }
        events(report).removeAll().addAll(retained)
        (report["metrics"] as ObjectNode).put("unresolved_before_recovery", 0)
        val reviewed = result(report)
        assertEquals(1, reviewed.activity.values.sum())
        assertEquals(1, reviewed.outcomeCount)
    }

    @Test
    fun `an explicit refusal can support zero reservations`() {
        val report = sample()
        val first = event(report, "quoted").deepCopy()
        events(report).removeAll().add(first).add(
            json.createObjectNode().put("type", "declined").put("request_id", "R-101")
        )
        (report["bookings"] as ArrayNode).removeAll()
        (report["metrics"] as ObjectNode).apply {
            put("unique_requests", 1)
            listOf("approvals", "conflicts", "database_bookings", "unresolved_before_recovery").forEach { put(it, 0) }
        }
        val reviewed = result(report)
        assertEquals(0, reviewed.outcomeCount)
    }

    @Test
    fun `reused or changed IDs cannot create a second outcome`() {
        val report = sample()
        event(report, "retry_replayed").put("command_id", "different")
        event(report, "receipt_recovered").put("booking_id", "different")
        val reviewed = result(report)
        assertNull(reviewed.outcomeCount)
        assertTrue(reviewed.issues.any { "approved command" in it })
        assertTrue(reviewed.issues.any { "exported reservation" in it })
    }

    @Test
    fun `missing receipt and incorrect ordering remain unknown`() {
        val report = sample()
        val events = events(report)
        val receipt = events.indexOfFirst { it["type"].asText() == "receipt_recovered" }
        val replay = events.indexOfFirst { it["type"].asText() == "retry_replayed" }
        val row = events.remove(receipt)
        assertNull(result(report).outcomeCount)
        events.insert(replay, row)
        assertTrue(result(report).issues.any { "in order" in it })
    }

    @Test
    fun `duplicate and unbacked booking rows need review`() {
        val report = sample()
        val bookings = report["bookings"] as ArrayNode
        bookings.add(bookings[0])
        assertNull(result(report).outcomeCount)
        bookings.removeAll()
        assertTrue(result(report).issues.any { "no reservation row" in it })
    }

    @Test
    fun `approval terms and metrics must agree independently`() {
        val report = sample()
        event(report, "booked").put("amount_minor", 54100)
        (report["metrics"] as ObjectNode).put("database_bookings", 3)
        val reviewed = result(report)
        assertNull(reviewed.outcomeCount)
        assertTrue(reviewed.issues.any { "booking terms" in it })
        assertTrue(reviewed.issues.any { "Metric database_bookings" in it })
    }

    @Test
    fun `scope and malformed JSON fail before claiming an outcome`() {
        val report = sample().put("scope", "recovered_confirmation")
        assertThrows(IllegalArgumentException::class.java) { result(report) }
        assertThrows(java.io.IOException::class.java) {
            review("""{"schema":"a","schema":"b"}""".byteInputStream())
        }
        assertThrows(java.io.IOException::class.java) { review("[] {}".byteInputStream()) }
    }
}

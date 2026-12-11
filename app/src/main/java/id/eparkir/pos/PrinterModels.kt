package id.eparkir.pos

enum class PrintChannel(val label: String) {
    AUTO("AUTO"),
    USB("USB"),
    BT("BT"),
    RAWBT("RAWBT");

    companion object {
        fun fromRaw(raw: String?): PrintChannel {
            return when (raw?.trim()?.uppercase()) {
                "USB" -> USB
                "BT", "BLUETOOTH" -> BT
                "RAWBT" -> RAWBT
                else -> AUTO
            }
        }
    }
}

sealed class PrintOutcome {
    data class Success(val channel: PrintChannel, val message: String) : PrintOutcome()
    data class Pending(val channel: PrintChannel, val message: String) : PrintOutcome()
    data class Failure(val channel: PrintChannel, val message: String, val error: Throwable? = null) : PrintOutcome()
}

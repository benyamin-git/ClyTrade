package com.clytrade.app

import android.content.Context
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException

data class BackgroundRunStatus(
    val lastRunAt: Long? = null,
    val lastRunOk: Boolean? = null,
    val lastError: String? = null,
)

object MarketRunStatus {
    const val STATUS_FILE = "background-status.json"
    private const val VERSION = 1

    fun path(context: Context): File = File(context.filesDir, STATUS_FILE)

    fun read(file: File): BackgroundRunStatus? {
        if (!file.exists()) return null
        val root =
            try {
                JSONObject(file.readText())
            } catch (_: IOException) {
                return null
            } catch (_: JSONException) {
                return null
            }
        val lastRunAt =
            try {
                root.longField("lastRunAt")?.takeIf { it > 0L }
            } catch (_: JSONException) {
                null
            }
        val lastRunOk =
            try {
                if (!root.has("lastRunOk") || root.isNull("lastRunOk")) null
                else root.booleanField("lastRunOk")
            } catch (_: JSONException) {
                null
            }
        val lastError =
            try {
                root.nullableString("lastError")?.trim()?.takeIf { it.isNotEmpty() }?.take(500)
            } catch (_: JSONException) {
                null
            }
        return BackgroundRunStatus(lastRunAt, lastRunOk, lastError)
    }

    fun write(file: File, status: BackgroundRunStatus): Boolean {
        val root =
            JSONObject().apply {
                put("version", VERSION)
                put("lastRunAt", status.lastRunAt ?: JSONObject.NULL)
                put("lastRunOk", status.lastRunOk ?: JSONObject.NULL)
                put("lastError", status.lastError ?: JSONObject.NULL)
            }
        return writeAtomicFile(file, root.toString())
    }

    fun record(
        context: Context,
        ok: Boolean,
        error: String? = null,
        now: Long = System.currentTimeMillis(),
    ) {
        val status =
            BackgroundRunStatus(
                lastRunAt = now,
                lastRunOk = ok,
                lastError = error?.trim()?.takeIf { it.isNotEmpty() }?.take(500),
            )
        write(path(context), status)
    }

    fun reset(context: Context) {
        path(context).delete()
    }

    fun reset(file: File) {
        if (file.exists()) file.delete()
    }

    fun mergeStatus(
        quotaJson: String,
        run: BackgroundRunStatus?,
    ): String {
        val root =
            try {
                JSONObject(quotaJson)
            } catch (_: JSONException) {
                JSONObject()
            }
        root.put("lastRunAt", run?.lastRunAt ?: JSONObject.NULL)
        root.put("lastRunOk", run?.lastRunOk ?: JSONObject.NULL)
        root.put("lastError", run?.lastError ?: JSONObject.NULL)
        return root.toString()
    }

    fun statusJson(
        context: Context,
        now: Long = System.currentTimeMillis(),
    ): String =
        mergeStatus(
            MarketQuota.statusJson(MarketQuota.path(context), now),
            read(path(context)),
        )
}

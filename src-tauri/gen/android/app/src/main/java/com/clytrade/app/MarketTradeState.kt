package com.clytrade.app

import android.content.Context
import org.json.JSONArray
import org.json.JSONException
import org.json.JSONObject
import java.io.File
import java.io.IOException

object MarketTradeStateStore {
    const val STATE_FILE = "background-trade-state.json"
    private const val VERSION = 1

    fun path(context: Context): File = File(context.filesDir, STATE_FILE)

    fun reset(context: Context) {
        path(context).delete()
    }

    fun reset(file: File) {
        if (file.exists()) file.delete()
    }

    fun resetIfStale(file: File, snapshot: Snapshot) {
        if (!file.exists()) return
        val generation =
            try {
                JSONObject(file.readText()).longValue("generation", 1L)
            } catch (_: Exception) {
                1L
            }
        if (generation != snapshot.generation) file.delete()
    }

    fun read(context: Context, snapshot: Snapshot): MutableSet<String> =
        read(path(context), snapshot)

    fun read(file: File, snapshot: Snapshot): MutableSet<String> {
        val keys = mutableSetOf<String>()
        if (!file.exists()) return keys
        val root =
            try {
                JSONObject(file.readText())
            } catch (_: IOException) {
                return keys
            } catch (_: JSONException) {
                return keys
            }
        val generation =
            try {
                root.longValue("generation", 1L)
            } catch (_: JSONException) {
                return keys
            }
        if (generation != snapshot.generation) return keys
        val array = root.optJSONArray("keys") ?: JSONArray()
        for (index in 0 until array.length()) {
            val key = array.optString(index).takeIf { it.isNotEmpty() } ?: continue
            keys.add(key)
        }
        return keys
    }

    fun write(
        context: Context,
        snapshot: Snapshot,
        keys: Set<String>,
        savedAt: Long,
    ): Boolean = write(path(context), snapshot, keys, savedAt)

    fun write(
        file: File,
        snapshot: Snapshot,
        keys: Set<String>,
        savedAt: Long,
    ): Boolean {
        val array = JSONArray()
        keys.sorted().forEach { array.put(it) }
        val root =
            JSONObject().apply {
                put("version", VERSION)
                put("generation", snapshot.generation)
                put("savedAt", savedAt)
                put("keys", array)
            }
        return writeAtomicFile(file, root.toString())
    }
}

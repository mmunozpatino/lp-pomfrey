package ar.lp.pomfrey

import android.content.Context
import android.content.Intent
import android.content.pm.ApplicationInfo
import android.net.Uri
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.security.KeyStore
import java.util.concurrent.Executors
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

/**
 * Los datos de Garmin Connect con la API Personal: cada persona usa su propia clave. La clave queda cifrada en el celular
 * (con una llave del Keystore de Android), aparte por cuenta, y nunca vuelve a la pantalla. Solo se manda a Garmin, y solo
 * se puede consultar lo que está en `path`. Pasar las respuestas a días lo hace ui/garmin.js, que tiene tests.
 */
@CapacitorPlugin(name = "LpGarmin")
class LpGarminPlugin : Plugin() {

    /** Un problema que la pantalla distingue: `key` (la clave no sirve), `limit` (Garmin pidió una pausa), `error`. */
    private class Problem(val code: String, message: String) : IOException(message)
    private class Answer(val status: Int, val body: String)

    // De a un pedido por vez: así no se piden dos tokens juntos ni se le insiste a Garmin.
    private val line = Executors.newSingleThreadExecutor()

    override fun handleOnDestroy() {
        line.shutdown()
    }

    private fun answer(call: PluginCall, work: () -> JSObject) = line.execute {
        try {
            call.resolve(work())
        } catch (e: Problem) {
            call.reject(e.message, e.code)
        } catch (e: IOException) {
            call.reject("No se pudo hablar con Garmin. Revisá la conexión a internet.", "offline")
        } catch (e: Exception) {
            call.reject("No se pudo leer Garmin.", "error")
        }
    }

    // ---------- La clave ----------

    private fun prefs() = context.getSharedPreferences("garmin", Context.MODE_PRIVATE)

    private fun secret(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(ALIAS, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(ALIAS, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }

    /** { key, token, until } */
    private fun save(uid: String, value: JSONObject) {
        val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, secret()) }
        val text = cipher.iv + cipher.doFinal(value.toString().toByteArray())
        prefs().edit().putString(uid, Base64.encodeToString(text, Base64.NO_WRAP)).commit()
    }

    private fun load(uid: String): JSONObject? = try {
        prefs().getString(uid, null)?.let {
            val bytes = Base64.decode(it, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, bytes, 0, 12)) }
            JSONObject(String(cipher.doFinal(bytes, 12, bytes.size - 12)))
        }
    } catch (e: Exception) {
        null // Si Android perdió la llave, hay que volver a pegar la clave.
    }

    private fun uid(call: PluginCall) = call.getString("uid")?.takeIf { it.isNotBlank() } ?: throw Problem("error", "Falta la cuenta.")

    // ---------- Garmin ----------

    /** En la versión de depuración se puede apuntar a un servidor de prueba (scripts/garmin-falso.mjs). */
    private fun host(): String {
        if (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            val other = File(context.filesDir, "garmin-host")
            if (other.exists()) return other.readText().trim()
        }
        return HOST
    }

    private fun request(method: String, path: String, authorization: String): Answer {
        val connection = URL(host() + path).openConnection() as HttpURLConnection
        try {
            connection.requestMethod = method
            connection.instanceFollowRedirects = false // La clave no viaja a otra dirección.
            connection.connectTimeout = 15000
            connection.readTimeout = 30000
            connection.setRequestProperty("Authorization", authorization)
            connection.setRequestProperty("Accept", "application/json, text/plain;q=0.9, */*;q=0.8")
            connection.setRequestProperty("User-Agent", "LP-Pomfrey")
            if (method == "POST") {
                connection.doOutput = true
                connection.setFixedLengthStreamingMode(0)
                connection.outputStream.close()
            }
            val status = connection.responseCode
            val stream = if (status < 400) connection.inputStream else connection.errorStream
            return Answer(status, stream?.use { it.readBytes().toString(Charsets.UTF_8) } ?: "")
        } finally {
            connection.disconnect()
        }
    }

    private fun check(status: Int) {
        if (status == 429 || status == 503) throw Problem("limit", "Garmin pidió una pausa.")
        if (status !in 200..299) throw Problem("error", "Garmin respondió con un error ($status).")
    }

    /** Un token nuevo, que dura un día. La respuesta es el token solo, o adentro de un JSON. */
    private fun newToken(key: String): String {
        val answer = request("POST", TOKEN, "ApiKey $key")
        if (answer.status in listOf(400, 401, 403)) throw Problem("key", "Garmin no aceptó la clave.")
        check(answer.status)
        val text = answer.body.trim()
        val token = if (text.startsWith("{")) JSONObject(text).run { listOf("access_token", "accessToken", "token").map { optString(it) }.firstOrNull { it.isNotEmpty() } ?: "" } else text.trim('"')
        if (token.isEmpty() || token.any { it.isWhitespace() }) throw Problem("error", "Garmin respondió algo que no se entiende.")
        return token
    }

    private fun renew(uid: String, key: String): String {
        val token = newToken(key)
        save(uid, JSONObject().put("key", key).put("token", token).put("until", System.currentTimeMillis() + 23 * 3600_000L))
        return token
    }

    private fun path(call: PluginCall): String {
        fun day(name: String) = call.getString(name)?.takeIf { DAY.matches(it) } ?: throw Problem("error", "Falta el día.")
        val from = day("from")
        val to = day("to")
        return when (call.getString("kind")) {
            "days" -> "/usersummary-service/v2/dailysummaries?startDate=$from&endDate=$to"
            "sleep" -> "/sleep-service/sleep/dailySleepSummariesByDate?startDate=$from&endDate=$to"
            "hrv" -> "/hrv-service/hrv/daily/$from/$to"
            "weights" -> "/weight-service/weight/all/$from/$to"
            "workouts" -> "/activitylist-service/activities/search/activities?startDate=$from&endDate=$to&limit=99&start=${maxOf(0, call.getInt("start") ?: 0)}"
            else -> throw Problem("error", "Eso no se consulta.")
        }
    }

    // ---------- Lo que usa la pantalla ----------

    /** { ready }: si hay una clave guardada para esa cuenta. */
    @PluginMethod
    fun status(call: PluginCall) = answer(call) { JSObject().put("ready", load(uid(call)) != null) }

    /** Prueba la clave con Garmin y, si sirve, la guarda: { uid, key }. */
    @PluginMethod
    fun connect(call: PluginCall) = answer(call) {
        val key = call.getString("key")?.trim().orEmpty()
        if (key.isEmpty() || key.any { it.code !in 33..126 }) throw Problem("key", "Eso no parece una clave de Garmin.")
        renew(uid(call), key)
        JSObject().put("ready", true)
    }

    /** { uid, kind, from, to, start } -> { body }: la respuesta de Garmin, o null si no tiene nada de eso. */
    @PluginMethod
    fun read(call: PluginCall) = answer(call) {
        val uid = uid(call)
        val path = path(call)
        val saved = load(uid) ?: throw Problem("key", "Falta la clave de Garmin.")
        val key = saved.getString("key")
        val valid = saved.optLong("until") > System.currentTimeMillis()
        var found = request("GET", path, "Bearer ${if (valid) saved.getString("token") else renew(uid, key)}")
        if (found.status == 401) {
            found = request("GET", path, "Bearer ${renew(uid, key)}")
            if (found.status == 401) throw Problem("key", "Garmin no aceptó la clave.")
        }
        // Sin datos, o algo que esa cuenta no tiene: no es un error.
        val nothing = found.status in listOf(204, 403, 404) || (found.status == 200 && found.body.isBlank())
        if (!nothing) check(found.status)
        JSObject().put("body", if (nothing) JSONObject.NULL else found.body)
    }

    @PluginMethod
    fun disconnect(call: PluginCall) = answer(call) {
        prefs().edit().remove(uid(call)).commit()
        JSObject()
    }

    /** La página de Garmin donde se crea la clave, en el navegador (y no en la app de Garmin Connect, que no la tiene). */
    @PluginMethod
    fun openKeyPage(call: PluginCall) {
        val page = Uri.parse(KEY_PAGE)
        val browser = Intent.makeMainSelectorActivity(Intent.ACTION_MAIN, Intent.CATEGORY_APP_BROWSER).setData(page)
        for (intent in listOf(browser, Intent(Intent.ACTION_VIEW, page))) {
            try {
                activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
                call.resolve()
                return
            } catch (e: Exception) {
                // Se prueba con el siguiente.
            }
        }
        call.reject("No se pudo abrir el navegador.")
    }

    private companion object {
        const val HOST = "https://personal.connectapi.garmin.com"
        const val TOKEN = "/personalapitoken-service/personal-api/personal-api-key/token"
        const val KEY_PAGE = "https://connect.garmin.com/app/settings/personalApiToken"
        const val ALIAS = "lp-garmin"
        const val CIPHER = "AES/GCM/NoPadding"
        val DAY = Regex("\\d{4}-\\d{2}-\\d{2}")
    }
}

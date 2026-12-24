package ar.lp.pomfrey

import android.content.Intent
import android.content.pm.ApplicationInfo
import android.graphics.BitmapFactory
import android.net.Uri
import android.util.Base64
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import com.google.mlkit.vision.barcode.BarcodeScannerOptions
import com.google.mlkit.vision.barcode.BarcodeScanning
import com.google.mlkit.vision.barcode.common.Barcode
import com.google.mlkit.vision.common.InputImage
import java.io.File
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.util.concurrent.Executors
import org.json.JSONObject

/**
 * Lo que la pantalla de comidas no puede hacer sola: leer un código de barras en una imagen (en el celular), buscar ese
 * código en Open Food Facts y mandarle una foto a Gemini con la clave de cada persona. La clave queda cifrada, no vuelve a
 * la pantalla y solo viaja a Google. El pedido y la respuesta los arman y los entienden ui/food-ai.js y ui/products.js.
 */
@CapacitorPlugin(name = "LpFood")
class LpFoodPlugin : Plugin() {

    /** `key` (la clave no sirve), `limit` (se acabó lo gratis por ahora), `busy` (Google está saturado), `error`. */
    private class Problem(val code: String, message: String) : IOException(message)
    private class Answer(val status: Int, val body: String)

    private val line = Executors.newSingleThreadExecutor()
    private val vault by lazy { KeyVault(context, "gemini", "lp-gemini") }
    private val reader = lazy {
        BarcodeScanning.getClient(BarcodeScannerOptions.Builder().setBarcodeFormats(Barcode.FORMAT_EAN_13, Barcode.FORMAT_EAN_8, Barcode.FORMAT_UPC_A).build())
    }

    override fun handleOnDestroy() {
        line.shutdown()
        if (reader.isInitialized()) reader.value.close()
    }

    private fun answer(call: PluginCall, work: () -> JSObject) = line.execute {
        try {
            call.resolve(work())
        } catch (e: Problem) {
            call.reject(e.message, e.code)
        } catch (e: IOException) {
            call.reject("No hay conexión a internet.", "offline")
        } catch (e: Exception) {
            call.reject("Algo salió mal.", "error")
        }
    }

    private fun request(address: String, key: String? = null, body: String? = null): Answer {
        val connection = URL(address).openConnection() as HttpURLConnection
        try {
            connection.instanceFollowRedirects = key == null // La clave no viaja a otra dirección.
            connection.connectTimeout = 15000
            connection.readTimeout = if (body == null) 15000 else 60000
            connection.setRequestProperty("Accept", "application/json")
            connection.setRequestProperty("User-Agent", "LP-Pomfrey")
            if (key != null) connection.setRequestProperty("x-goog-api-key", key)
            if (body != null) {
                val bytes = body.toByteArray()
                connection.requestMethod = "POST"
                connection.setRequestProperty("Content-Type", "application/json")
                connection.setRequestProperty("Api-Revision", "2026-05-20")
                connection.doOutput = true
                connection.setFixedLengthStreamingMode(bytes.size)
                connection.outputStream.use { it.write(bytes) }
            }
            val status = connection.responseCode
            val stream = if (status < 400) connection.inputStream else connection.errorStream
            return Answer(status, stream?.use { it.readBytes().toString(Charsets.UTF_8) } ?: "")
        } finally {
            connection.disconnect()
        }
    }

    // ---------- Códigos de barras ----------

    /** { image }: un JPEG en base64 -> { code }: el código que se ve, o null. */
    @PluginMethod
    fun scan(call: PluginCall) {
        val bitmap = try {
            Base64.decode(call.getString("image").orEmpty(), Base64.DEFAULT).let { BitmapFactory.decodeByteArray(it, 0, it.size) }
        } catch (e: IllegalArgumentException) {
            null
        } ?: return call.reject("Esa imagen no se puede leer.", "error")
        reader.value.process(InputImage.fromBitmap(bitmap, 0))
            .addOnSuccessListener { found -> call.resolve(JSObject().put("code", found.firstNotNullOfOrNull { it.rawValue } ?: JSONObject.NULL)) }
            .addOnFailureListener { call.reject("No se pudo leer el código.", "error") }
    }

    /** { code } -> { body }: la ficha de Open Food Facts, o null si no lo tiene. */
    @PluginMethod
    fun product(call: PluginCall) = answer(call) {
        val code = call.getString("code")?.takeIf { CODE.matches(it) } ?: throw Problem("error", "Ese código no es válido.")
        val found = request("$FOOD_FACTS/$code.json?fields=$FIELDS")
        if (found.status != 404 && found.status !in 200..299) throw Problem("busy", "Open Food Facts no responde. Probá en un rato.")
        JSObject().put("body", if (found.status == 404) JSONObject.NULL else found.body)
    }

    // ---------- Gemini ----------

    private fun uid(call: PluginCall) = call.getString("uid")?.takeIf { it.isNotBlank() } ?: throw Problem("error", "Falta la cuenta.")

    /** En la versión de depuración se puede apuntar a un servidor de prueba (scripts/gemini-falso.mjs). */
    private fun host(): String {
        if (context.applicationInfo.flags and ApplicationInfo.FLAG_DEBUGGABLE != 0) {
            val other = File(context.filesDir, "gemini-host")
            if (other.exists()) return other.readText().trim()
        }
        return GEMINI
    }

    private fun check(answer: Answer): String {
        val rejected = answer.status == 401 || answer.status == 403 || (answer.status == 400 && "API_KEY_INVALID" in answer.body)
        when {
            rejected -> throw Problem("key", "Gemini no aceptó la clave.")
            answer.status == 429 -> throw Problem("limit", "Se terminaron las fotos gratis de Gemini por ahora.")
            answer.status == 404 || answer.status >= 500 -> throw Problem("busy", "Gemini no responde.")
            answer.status !in 200..299 -> throw Problem("error", "Gemini respondió con un error (${answer.status}).")
        }
        return answer.body
    }

    /** { ready }: si hay una clave guardada para esa cuenta. */
    @PluginMethod
    fun status(call: PluginCall) = answer(call) { JSObject().put("ready", vault.load(uid(call)) != null) }

    /** Prueba la clave (preguntar por un modelo no gasta nada) y, si sirve, la guarda: { uid, key, model }. */
    @PluginMethod
    fun connect(call: PluginCall) = answer(call) {
        val key = call.getString("key")?.trim().orEmpty()
        val model = call.getString("model")?.takeIf { MODEL.matches(it) } ?: throw Problem("error", "Falta el modelo.")
        if (key.isEmpty() || key.any { it.code !in 33..126 }) throw Problem("key", "Eso no parece una clave de Gemini.")
        check(request("${host()}/v1beta/models/$model", key))
        vault.save(uid(call), JSONObject().put("key", key))
        JSObject().put("ready", true)
    }

    /** { uid, request }: el pedido, en JSON -> { body }: la respuesta de Gemini. */
    @PluginMethod
    fun ask(call: PluginCall) = answer(call) {
        val key = vault.load(uid(call))?.getString("key") ?: throw Problem("key", "Falta la clave de Gemini.")
        val body = call.getString("request") ?: throw Problem("error", "Falta el pedido.")
        JSObject().put("body", check(request("${host()}/v1beta/interactions", key, body)))
    }

    @PluginMethod
    fun disconnect(call: PluginCall) = answer(call) {
        vault.remove(uid(call))
        JSObject()
    }

    /** La página de Google donde se crea la clave. */
    @PluginMethod
    fun openKeyPage(call: PluginCall) {
        try {
            activity.startActivity(Intent(Intent.ACTION_VIEW, Uri.parse(KEY_PAGE)).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            call.resolve()
        } catch (e: Exception) {
            call.reject("No se pudo abrir el navegador.")
        }
    }

    private companion object {
        const val FOOD_FACTS = "https://world.openfoodfacts.org/api/v2/product"
        const val FIELDS = "code,product_name,product_name_es,generic_name,generic_name_es,brands,serving_quantity,nutriments"
        const val GEMINI = "https://generativelanguage.googleapis.com"
        const val KEY_PAGE = "https://aistudio.google.com/apikey"
        val CODE = Regex("\\d{8,14}")
        val MODEL = Regex("[a-z0-9.-]+")
    }
}

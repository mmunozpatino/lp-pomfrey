package ar.lp.pomfrey

import android.content.Context
import android.security.keystore.KeyGenParameterSpec
import android.security.keystore.KeyProperties
import android.util.Base64
import java.security.KeyStore
import javax.crypto.Cipher
import javax.crypto.KeyGenerator
import javax.crypto.SecretKey
import javax.crypto.spec.GCMParameterSpec
import org.json.JSONObject

/**
 * Las claves que pega cada persona (Garmin, Gemini), cifradas en el celular con una llave del Keystore de Android y aparte
 * por cuenta. `file` y `alias` no se cambian: con otros, lo guardado no se puede volver a leer.
 */
internal class KeyVault(private val context: Context, private val file: String, private val alias: String) {
    private fun prefs() = context.getSharedPreferences(file, Context.MODE_PRIVATE)

    private fun secret(): SecretKey {
        val store = KeyStore.getInstance("AndroidKeyStore").apply { load(null) }
        (store.getKey(alias, null) as? SecretKey)?.let { return it }
        return KeyGenerator.getInstance(KeyProperties.KEY_ALGORITHM_AES, "AndroidKeyStore").apply {
            init(KeyGenParameterSpec.Builder(alias, KeyProperties.PURPOSE_ENCRYPT or KeyProperties.PURPOSE_DECRYPT)
                .setBlockModes(KeyProperties.BLOCK_MODE_GCM).setEncryptionPaddings(KeyProperties.ENCRYPTION_PADDING_NONE).build())
        }.generateKey()
    }

    fun save(uid: String, value: JSONObject) {
        val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.ENCRYPT_MODE, secret()) }
        val text = cipher.iv + cipher.doFinal(value.toString().toByteArray())
        prefs().edit().putString(uid, Base64.encodeToString(text, Base64.NO_WRAP)).commit()
    }

    fun load(uid: String): JSONObject? = try {
        prefs().getString(uid, null)?.let {
            val bytes = Base64.decode(it, Base64.NO_WRAP)
            val cipher = Cipher.getInstance(CIPHER).apply { init(Cipher.DECRYPT_MODE, secret(), GCMParameterSpec(128, bytes, 0, 12)) }
            JSONObject(String(cipher.doFinal(bytes, 12, bytes.size - 12)))
        }
    } catch (e: Exception) {
        null // Si Android perdió la llave, hay que volver a pegar la clave.
    }

    fun remove(uid: String) {
        prefs().edit().remove(uid).commit()
    }

    private companion object {
        const val CIPHER = "AES/GCM/NoPadding"
    }
}

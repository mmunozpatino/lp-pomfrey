package ar.lp.pomfrey

import android.content.Intent
import androidx.activity.result.ActivityResultLauncher
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.HealthConnectFeatures
import androidx.health.connect.client.PermissionController
import androidx.health.connect.client.aggregate.AggregateMetric
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.BoneMassRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ElevationGainedRecord
import androidx.health.connect.client.records.ExerciseRouteResult
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.LeanBodyMassRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.DataOrigin
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.request.AggregateGroupByPeriodRequest
import androidx.health.connect.client.request.AggregateRequest
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import com.getcapacitor.JSArray
import com.getcapacitor.JSObject
import com.getcapacitor.Plugin
import com.getcapacitor.PluginCall
import com.getcapacitor.PluginMethod
import com.getcapacitor.annotation.CapacitorPlugin
import java.time.Instant
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.Period
import java.time.ZoneId
import java.time.ZoneOffset
import java.time.format.DateTimeFormatter
import kotlin.reflect.KClass
import kotlinx.coroutines.CancellationException
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.launch

/**
 * Lee Health Connect (nunca escribe). Devuelve los registros casi como vienen, con la app que los escribió: juntarlos,
 * sacar repetidos y pasarlos a días lo hace ui/health-connect.js, que tiene tests.
 */
@CapacitorPlugin(name = "LpHealth")
class LpHealthPlugin : Plugin() {

    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.IO)
    private lateinit var launcher: ActivityResultLauncher<Set<String>>
    private var asking: PluginCall? = null
    private val minute = DateTimeFormatter.ofPattern("yyyy-MM-dd'T'HH:mm")

    private val kinds: Map<String, KClass<out Record>> = linkedMapOf(
        "steps" to StepsRecord::class,
        "sleep" to SleepSessionRecord::class,
        "exercise" to ExerciseSessionRecord::class,
        "weight" to WeightRecord::class,
        "fat" to BodyFatRecord::class,
        "lean" to LeanBodyMassRecord::class,
        "bone" to BoneMassRecord::class,
        "heart" to HeartRateRecord::class,
        "distance" to DistanceRecord::class,
        "activeKcal" to ActiveCaloriesBurnedRecord::class,
        "totalKcal" to TotalCaloriesBurnedRecord::class,
        "climb" to ElevationGainedRecord::class,
    )

    override fun load() {
        launcher = bridge.registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
            asking?.let { call -> answer(call) { status() } }
            asking = null
        }
    }

    override fun handleOnDestroy() = scope.cancel()

    private fun available() = HealthConnectClient.getSdkStatus(context)
    private fun client() = HealthConnectClient.getOrCreate(context)

    private fun permissions(): Set<String> {
        val all = kinds.values.map { HealthPermission.getReadPermission(it) }.toMutableSet()
        all += ROUTES
        val history = client().features.getFeatureStatus(HealthConnectFeatures.FEATURE_READ_HEALTH_DATA_HISTORY)
        if (history == HealthConnectFeatures.FEATURE_STATUS_AVAILABLE) all += HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY
        return all
    }

    private suspend fun allowed(): Set<String> = client().permissionController.getGrantedPermissions()

    private fun answer(call: PluginCall, work: suspend () -> JSObject) {
        scope.launch {
            try {
                call.resolve(work())
            } catch (e: CancellationException) {
                throw e
            } catch (e: Exception) {
                val text = "${e.message}"
                when {
                    e is SecurityException -> call.reject("Falta un permiso de Health Connect.", "permission", e)
                    text.contains("rate limit", true) || text.contains("quota", true) -> call.reject("Health Connect pidió una pausa.", "limit", e)
                    else -> call.reject("No se pudo leer Health Connect: $text", "error", e)
                }
            }
        }
    }

    /** { state: 'available' | 'update' | 'unavailable', granted: ['steps', …], history, routes } */
    private suspend fun status(): JSObject {
        val state = available()
        val result = JSObject()
        result.put("state", when (state) {
            HealthConnectClient.SDK_AVAILABLE -> "available"
            HealthConnectClient.SDK_UNAVAILABLE_PROVIDER_UPDATE_REQUIRED -> "update"
            else -> "unavailable"
        })
        val granted = if (state == HealthConnectClient.SDK_AVAILABLE) allowed() else emptySet()
        result.put("granted", JSArray(kinds.filter { HealthPermission.getReadPermission(it.value) in granted }.keys))
        result.put("history", HealthPermission.PERMISSION_READ_HEALTH_DATA_HISTORY in granted)
        result.put("routes", ROUTES in granted)
        return result
    }

    @PluginMethod
    fun status(call: PluginCall) = answer(call) { status() }

    /** Abre la pantalla de permisos de Health Connect y devuelve cómo quedaron. */
    @PluginMethod
    fun connect(call: PluginCall) {
        if (available() != HealthConnectClient.SDK_AVAILABLE) {
            answer(call) { status() }
            return
        }
        asking?.reject("Se pidió de nuevo.", "again")
        asking = call
        activity.runOnUiThread {
            try {
                launcher.launch(permissions())
            } catch (e: Exception) {
                asking = null
                call.reject("No se pudo abrir Health Connect.", "error", e)
            }
        }
    }

    /** Los permisos y los datos, en la pantalla de Health Connect. */
    @PluginMethod
    fun openSettings(call: PluginCall) {
        try {
            val intent = HealthConnectClient.getHealthConnectManageDataIntent(context)
            activity.startActivity(intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
            call.resolve()
        } catch (e: Exception) {
            call.reject("No se pudo abrir Health Connect.", "error", e)
        }
    }

    /** Lo que hay entre dos días, incluidos: { from: '2026-12-01', to: '2026-12-23' }. */
    @PluginMethod
    fun read(call: PluginCall) = answer(call) {
        val from = LocalDate.parse(call.getString("from")!!)
        val to = LocalDate.parse(call.getString("to")!!)
        read(from, to)
    }

    private fun local(at: Instant, offset: ZoneOffset?): String =
        LocalDateTime.ofInstant(at, offset ?: ZoneId.systemDefault()).format(minute)

    private suspend fun <T : Record> all(type: KClass<T>, range: TimeRangeFilter, origins: Set<DataOrigin> = emptySet()): List<T> {
        val found = mutableListOf<T>()
        var token: String? = null
        do {
            val page = client().readRecords(ReadRecordsRequest(type, range, origins, pageToken = token))
            found += page.records
            token = page.pageToken
        } while (token != null)
        return found
    }

    private suspend fun read(from: LocalDate, to: LocalDate): JSObject {
        val granted = allowed()
        fun can(kind: String) = HealthPermission.getReadPermission(kinds.getValue(kind)) in granted
        val start = from.atStartOfDay()
        val end = to.plusDays(1).atStartOfDay()
        val range = TimeRangeFilter.between(start, end)
        val apps = sortedSetOf<String>()
        val result = JSObject()

        // Los pasos se piden ya sumados: Health Connect no cuenta dos veces los del reloj y los del celular.
        val steps = JSArray()
        if (can("steps")) {
            val days = client().aggregateGroupByPeriod(AggregateGroupByPeriodRequest(setOf(StepsRecord.COUNT_TOTAL), range, Period.ofDays(1)))
            for (day in days) {
                val count = day.result[StepsRecord.COUNT_TOTAL] ?: continue
                val origins = day.result.dataOrigins.map { it.packageName }
                apps += origins
                steps.put(JSObject().put("day", day.startTime.toLocalDate().toString()).put("count", count).put("apps", JSArray(origins)))
            }
        }
        // Esa suma solo cuenta las apps que están en el orden de prioridad de Health Connect. Si no dio nada, los registros
        // sueltos: por día, los de la app que anotó más (sumar varias contaría dos veces los mismos pasos).
        if (can("steps") && steps.length() == 0) {
            val byDay = sortedMapOf<String, MutableMap<String, Long>>()
            for (record in all(StepsRecord::class, range)) {
                val day = byDay.getOrPut(local(record.startTime, record.startZoneOffset).take(10)) { mutableMapOf() }
                day.merge(record.metadata.dataOrigin.packageName, record.count, Long::plus)
            }
            for ((day, counts) in byDay) {
                val (app, count) = counts.maxByOrNull { it.value } ?: continue
                apps += app
                steps.put(JSObject().put("day", day).put("count", count).put("apps", JSArray(listOf(app))).put("loose", true))
            }
        }
        result.put("steps", steps)

        val sleep = JSArray()
        if (can("sleep")) {
            // Desde el día anterior: la primera noche empieza antes de las 0:00.
            for (night in all(SleepSessionRecord::class, TimeRangeFilter.between(start.minusDays(1), end))) {
                val stages = JSArray()
                night.stages.forEach { stages.put(JSArray(listOf(it.stage, it.startTime.toEpochMilli(), it.endTime.toEpochMilli()))) }
                sleep.put(base(night.metadata, apps)
                    .put("start", local(night.startTime, night.startZoneOffset)).put("end", local(night.endTime, night.endZoneOffset))
                    .put("startMs", night.startTime.toEpochMilli()).put("endMs", night.endTime.toEpochMilli()).put("stages", stages))
            }
        }
        result.put("sleep", sleep)

        val workouts = JSArray()
        if (can("exercise")) {
            for (session in all(ExerciseSessionRecord::class, range)) workouts.put(workout(session, ::can, apps))
        }
        result.put("workouts", workouts)

        val weights = JSArray()
        if (can("weight")) all(WeightRecord::class, range).forEach { weights.put(measure(it.metadata, it.time, it.zoneOffset, it.weight.inKilograms, apps)) }
        result.put("weights", weights)
        val fat = JSArray()
        if (can("fat")) all(BodyFatRecord::class, range).forEach { fat.put(measure(it.metadata, it.time, it.zoneOffset, it.percentage.value, apps)) }
        result.put("fat", fat)
        val lean = JSArray()
        if (can("lean")) all(LeanBodyMassRecord::class, range).forEach { lean.put(measure(it.metadata, it.time, it.zoneOffset, it.mass.inKilograms, apps)) }
        result.put("lean", lean)
        val bone = JSArray()
        if (can("bone")) all(BoneMassRecord::class, range).forEach { bone.put(measure(it.metadata, it.time, it.zoneOffset, it.mass.inKilograms, apps)) }
        result.put("bone", bone)

        val names = JSObject()
        apps.forEach { names.put(it, appName(it)) }
        result.put("apps", names)
        return result
    }

    private fun base(metadata: Metadata, apps: MutableSet<String>): JSObject {
        val app = metadata.dataOrigin.packageName
        apps += app
        return JSObject().put("id", metadata.id).put("app", app)
            .put("auto", metadata.recordingMethod == Metadata.RECORDING_METHOD_AUTOMATICALLY_RECORDED)
    }

    private fun measure(metadata: Metadata, time: Instant, offset: ZoneOffset?, value: Double, apps: MutableSet<String>) =
        base(metadata, apps).put("at", local(time, offset)).put("ms", time.toEpochMilli()).put("value", value)

    /** Un ejercicio con sus totales, solo de lo que escribió la misma app: así no se mezcla el reloj con el celular. */
    private suspend fun workout(session: ExerciseSessionRecord, can: (String) -> Boolean, apps: MutableSet<String>): JSObject {
        val range = TimeRangeFilter.between(session.startTime, session.endTime)
        val origin = setOf(session.metadata.dataOrigin)
        val json = base(session.metadata, apps)
            .put("type", session.exerciseType)
            .put("at", local(session.startTime, session.startZoneOffset))
            .put("startMs", session.startTime.toEpochMilli()).put("endMs", session.endTime.toEpochMilli())
        val metrics = mutableSetOf<AggregateMetric<*>>()
        if (can("distance")) metrics += DistanceRecord.DISTANCE_TOTAL
        if (can("activeKcal")) metrics += ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL
        if (can("totalKcal")) metrics += TotalCaloriesBurnedRecord.ENERGY_TOTAL
        if (can("climb")) metrics += ElevationGainedRecord.ELEVATION_GAINED_TOTAL
        if (can("steps")) metrics += StepsRecord.COUNT_TOTAL
        if (can("heart")) metrics += setOf(HeartRateRecord.BPM_AVG, HeartRateRecord.BPM_MAX)
        if (session.endTime <= session.startTime) return json
        if (metrics.isNotEmpty()) {
            val totals = client().aggregate(AggregateRequest(metrics, range, origin))
            totals[DistanceRecord.DISTANCE_TOTAL]?.let { json.put("meters", it.inMeters) }
            totals[ActiveCaloriesBurnedRecord.ACTIVE_CALORIES_TOTAL]?.let { json.put("activeKcal", it.inKilocalories) }
            totals[TotalCaloriesBurnedRecord.ENERGY_TOTAL]?.let { json.put("totalKcal", it.inKilocalories) }
            totals[ElevationGainedRecord.ELEVATION_GAINED_TOTAL]?.let { json.put("climb", it.inMeters) }
            totals[StepsRecord.COUNT_TOTAL]?.let { json.put("steps", it) }
            totals[HeartRateRecord.BPM_AVG]?.let { json.put("hrAvg", it) }
            totals[HeartRateRecord.BPM_MAX]?.let { json.put("hrMax", it) }
        }
        // Igual que con los pasos: sin suma, los registros sueltos (de una sola app, así que no se repiten).
        if (can("distance") && !json.has("meters")) {
            all(DistanceRecord::class, range, origin).sumOf { it.distance.inMeters }.let { if (it > 0) json.put("meters", it) }
        }
        if (can("activeKcal") && !json.has("activeKcal")) {
            all(ActiveCaloriesBurnedRecord::class, range, origin).sumOf { it.energy.inKilocalories }.let { if (it > 0) json.put("activeKcal", it) }
        }
        if (json.has("hrAvg")) json.put("hr", heart(session, origin))
        val laps = JSArray()
        session.laps.forEach { lap -> lap.length?.let { laps.put(JSArray(listOf(it.inMeters, lap.endTime.toEpochMilli() - lap.startTime.toEpochMilli()))) } }
        json.put("laps", laps)
        val route = (session.exerciseRouteResult as? ExerciseRouteResult.Data)?.exerciseRoute?.route.orEmpty()
        if (route.size > 1) {
            val points = JSArray()
            val every = maxOf(1, route.size / 120)
            route.filterIndexed { i, _ -> i % every == 0 || i == route.lastIndex }.forEach { points.put(JSArray(listOf(it.latitude, it.longitude))) }
            json.put("route", points)
        }
        return json
    }

    /** Las pulsaciones en 40 tramos iguales (el promedio de cada uno; 0 = sin datos en ese tramo). */
    private suspend fun heart(session: ExerciseSessionRecord, origin: Set<DataOrigin>): JSArray {
        val slots = 40
        val start = session.startTime.toEpochMilli()
        val length = session.endTime.toEpochMilli() - start
        val sums = LongArray(slots)
        val counts = IntArray(slots)
        for (record in all(HeartRateRecord::class, TimeRangeFilter.between(session.startTime.minusSeconds(3600), session.endTime), origin)) {
            for (sample in record.samples) {
                val offset = sample.time.toEpochMilli() - start
                if (offset < 0 || offset >= length) continue
                val slot = (offset * slots / length).toInt()
                sums[slot] += sample.beatsPerMinute
                counts[slot] += 1
            }
        }
        return JSArray(List(slots) { if (counts[it] == 0) 0 else Math.round(sums[it].toDouble() / counts[it]) })
    }

    private fun appName(packageName: String): String = try {
        val manager = context.packageManager
        manager.getApplicationLabel(manager.getApplicationInfo(packageName, 0)).toString()
    } catch (e: Exception) {
        packageName
    }

    private companion object {
        const val ROUTES = "android.permission.health.READ_EXERCISE_ROUTES"
    }
}

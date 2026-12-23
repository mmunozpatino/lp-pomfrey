package ar.lp.pomfrey

import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.util.Log
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.BodyFatRecord
import androidx.health.connect.client.records.BoneMassRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseRoute
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.records.metadata.Metadata
import androidx.health.connect.client.units.Energy
import androidx.health.connect.client.units.Length
import androidx.health.connect.client.units.Mass
import androidx.health.connect.client.units.Percentage
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.cos
import kotlin.math.sin
import kotlinx.coroutines.runBlocking

/**
 * Datos inventados para probar en el emulador (solo depuración; lo puede llamar adb, no otra app):
 * adb shell am broadcast -n ar.lp.pomfrey/.SeedReceiver
 */
class SeedReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        val pending = goAsync()
        Thread {
            try {
                val client = HealthConnectClient.getOrCreate(context)
                val zone = ZoneId.systemDefault()
                val now = Instant.now()
                val count = runBlocking {
                    (0L until 25L).sumOf { back ->
                        val records = day(LocalDate.now().minusDays(back), back.toInt(), zone, now)
                        if (records.isNotEmpty()) client.insertRecords(records)
                        records.size
                    }
                }
                Log.i("LpSeed", "Cargados $count registros")
            } catch (e: Exception) {
                Log.e("LpSeed", "No se pudo cargar", e)
            } finally {
                pending.finish()
            }
        }.start()
    }

    /** Los registros de un día que ya terminaron (Health Connect no acepta horas futuras). */
    private fun day(date: LocalDate, n: Int, zone: ZoneId, now: Instant): List<Record> {
        val list = mutableListOf<Record>()
        fun add(end: Instant, make: () -> Record) { if (end < now) list += make() }
        fun at(hour: Int, minute: Int = 0) = date.atTime(hour, minute).atZone(zone).toInstant()
        val offset = zone.rules.getOffset(at(12))
        val meta = Metadata.manualEntry()

        val bed = at(0, 10)
        val stages = mutableListOf<SleepSessionRecord.Stage>()
        var t = bed
        val pattern = listOf(4 to 40L, 5 to 50L, 4 to 45L, 6 to 25L, 1 to 5L, 4 to 60L, 5 to 30L, 6 to 45L, 4 to 70L, 6 to 40L + n % 7 * 5)
        for ((type, minutes) in pattern) {
            stages += SleepSessionRecord.Stage(t, t.plusSeconds(minutes * 60), type)
            t = t.plusSeconds(minutes * 60)
        }
        add(t) { SleepSessionRecord(bed, offset, t, offset, meta, stages = stages) }
        for (hour in 8..21) add(at(hour, 50)) { StepsRecord(at(hour), offset, at(hour, 50), offset, 450L + (n * 97 + hour * 61) % 500, meta) }
        if (n % 3 == 0) {
            val time = at(7, 20)
            add(time) { WeightRecord(time, offset, Mass.kilograms(70.0 + n * 0.05), meta) }
            add(time) { BodyFatRecord(time, offset, Percentage(25.0), meta) }
            add(time) { BoneMassRecord(time, offset, Mass.kilograms(2.5), meta) }
        }
        if (n % 2 == 0) {
            val start = at(7, 45)
            val end = at(8, 25)
            val route = (0..60).map { ExerciseRoute.Location(start.plusSeconds(it * 30L), 10.0 + sin(it / 10.0) * 0.008, 20.0 + cos(it / 14.0) * 0.012) }
            add(end) { ExerciseSessionRecord(start, offset, end, offset, meta, exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_RUNNING, exerciseRoute = ExerciseRoute(route)) }
            add(end) { DistanceRecord(start, offset, end, offset, Length.kilometers(6.1), meta) }
            add(end) { ActiveCaloriesBurnedRecord(start, offset, end, offset, Energy.kilocalories(380.0), meta) }
            val beats = (0 until 480).map { HeartRateRecord.Sample(start.plusSeconds(it * 5L), 110L + it / 12 + (it * 7) % 9) }
            add(end) { HeartRateRecord(start, offset, end, offset, beats, meta) }
        }
        if (n % 5 == 1) add(at(20)) { ExerciseSessionRecord(at(19), offset, at(20), offset, meta, exerciseType = ExerciseSessionRecord.EXERCISE_TYPE_TENNIS) }
        return list
    }
}

package ar.lp.pomfrey;

import static org.junit.Assert.assertEquals;
import static org.junit.Assert.assertFalse;
import static org.junit.Assert.assertTrue;

import java.net.UnknownHostException;
import org.junit.Test;

public class AppUpdaterTest {

    @Test
    public void losErroresDeRedNoSeMuestranEnIngles() {
        assertEquals("Revisá la conexión.", AppUpdater.messageOf(new UnknownHostException("Unable to resolve host"), "Revisá la conexión."));
        assertEquals("El APK se bajó incompleto.", AppUpdater.messageOf(new AppUpdater.UpdateException("El APK se bajó incompleto."), "Revisá la conexión."));
    }

    @Test
    public void comparaVersionesNumeroPorNumero() {
        assertTrue(AppUpdater.isNewer("0.1.10", "0.1.9"));
        assertFalse(AppUpdater.isNewer("0.1.4", "0.1.4"));
    }
}

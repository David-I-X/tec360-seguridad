# Kit de Pruebas Críticas ORVA — Google ARTEMIS + Emulador Android

Guía operativa para reproducir flujos críticos en el emulador Android y descubrir exactamente dónde se bloquean técnicos y clientes (errores UI, red, Firebase, cámara y `logcat`).

---

## 0. Preparación rápida (una sola vez)

1. Abre **tools/artemis/.env** y agrega tu clave de API (por ejemplo `GEMINI_API_KEY=...` o `OPENAI_API_KEY=...`).
2. Para **ver y tocar la pantalla del emulador en vivo** desde el IDE, abre el panel lateral **Android Device Hub** (o usa la interfaz web de ARTEMIS con `uv run artemis ui --open`).
3. Arranca el emulador e instala el APK de ORVA (`com.tec360.seguridad`):
   ```powershell
   .\mobile\qa\run-android-qa.ps1
   ```
4. Captura de logs en paralelo durante cualquier prueba:
   ```powershell
   adb logcat -c
   adb logcat *:W ReactNativeJS:V FirebaseAuth:V
   ```

---

## 1. Critical User Journeys (Prompts listos para ARTEMIS)

### Journey 1 — Login Firebase SMS y verificación (`/(auth)/login` → `/(auth)/verify`)
- **Objetivo ARTEMIS (`uv run artemis run`):**
  > Open the ORVA app (`com.tec360.seguridad`). On the login screen, enter test phone number `3000000000` (Colombia +57), tap send code, wait for the 6-digit verification screen, enter `123456`, and tap verify. Report whether you reach the role dashboard or stay blocked on an error alert, and capture any red text or error dialogs.
- **Puntos críticos a vigilar:**
  - `auth/billing-not-enabled` / `auth/operation-not-allowed` / `auth/app-not-authorized` en Firebase Phone Auth.
  - Que un error en producción muestre el mensaje real de Firebase sin golpear `/api/auth/request-otp` (`503`).

### Journey 2 — Onboarding y selección de rol (`/(auth)/onboarding`)
- **Objetivo ARTEMIS:**
  > If the user lands on onboarding, select "Soy Técnico", fill full name, email and city Medellín, submit the form, and verify transition to `/(tech)/dashboard` without infinite spinners or keyboard covering the primary button.
- **Puntos críticos a vigilar:**
  - Teclado tapando el CTA inferior o campos requeridos sin feedback de error.

### Journey 3 — Solicitud de servicio del Cliente (`/(client)/new-service`)
- **Objetivo ARTEMIS:**
  > Logged in as client, tap to request a new service, choose Mecánica Express or Instalación GPS, confirm map location, enter vehicle model and plate, attach a gallery photo, submit, and confirm transition to the waiting radar screen.
- **Puntos críticos a vigilar:**
  - Permisos de ubicación / galería y botones de al menos `44pt` accesibles en pantallas pequeñas.

### Journey 4 — Aceptación, Cotización y Billetera Bre-B (`/(tech)/jobs` → `/(tech)/wallet`)
- **Objetivo ARTEMIS:**
  > Logged in as technician, open available jobs, open a pending service, tap quote or accept, and verify whether insufficient balance prompts to open Wallet (`BreBTopUpModal`). Open Wallet, tap recargar, and verify Bre-B QR / receipt upload flow opens cleanly.
- **Puntos críticos a vigilar:**
  - Respuestas HTTP 402/403 (curso obligatorio / saldo insuficiente) sin pantallas en blanco ni bucles de navegación.

### Journey 5 — Foto de llegada / evidencia y recuperación `MainActivity` (`/(tech)/service/[id]`)
- **Objetivo ARTEMIS:**
  > Open the active service in `/(tech)/service/[id]`. Verify the next step CTA (`EN CAMINO`, `YA LLEGUÉ`, `INICIAR TRABAJO`). Tap `INICIAR TRABAJO` (or capture photo), choose gallery or camera, select an image, and verify it uploads to `/uploads/service-photo` and advances status instead of returning to dashboard/Inicio.
- **Prueba de estrés Android (`Don't keep activities`):**
  ```powershell
  adb shell settings put global always_finish_activities 1
  # Repetir el flujo de cámara arriba y comprobar que `mobile/app/index.tsx` retoma `/(tech)/service/[id]` via `getPendingServicePhoto()` + `ImagePicker.getPendingResultAsync()`
  adb shell settings put global always_finish_activities 0
  ```

### Journey 6 — Wizard GPS Técnico y Telemetría (`/(tech)/gps`)
- **Objetivo ARTEMIS:**
  > Open the GPS tab (`/(tech)/gps`), walk through Step 1 (device/IMEI entry) and Step 2 (SIM plan & SMS commands), and confirm stepper readability and contrast without overlapping labels.
- **Puntos críticos a vigilar:**
  - Teclado sobre inputs IMEI/ICCID y errores de red o refresh `401` (`fetchWithAuth`).

---

## 2. Arranque manual de ARTEMIS UI y MCP

```powershell
# UI web interactiva con mirroring en vivo (http://localhost:8000):
cd tools/artemis
C:\Users\DAVID\.local\bin\uv.exe run artemis ui --open

# Generar configuración MCP para Antigravity (si deseas conectar ARTEMIS directo como servidor MCP):
C:\Users\DAVID\.local\bin\uv.exe run artemis mcp --generate-config antigravity
```

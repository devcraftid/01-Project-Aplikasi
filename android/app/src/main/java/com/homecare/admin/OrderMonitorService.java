package com.homecare.admin;

import android.Manifest;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.content.pm.ServiceInfo;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.Ringtone;
import android.media.RingtoneManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.IBinder;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.speech.tts.TextToSpeech;
import androidx.annotation.Nullable;
import androidx.core.app.ActivityCompat;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.io.OutputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.util.HashSet;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.Executors;
import java.util.concurrent.ScheduledExecutorService;
import java.util.concurrent.TimeUnit;
import org.json.JSONArray;
import org.json.JSONObject;

public class OrderMonitorService extends Service implements TextToSpeech.OnInitListener {

    public static final String PREFS_NAME = "homecare_order_monitor";
    public static final String KEY_URL = "supabase_url";
    public static final String KEY_ANON = "supabase_anon";
    public static final String KEY_ACCESS = "access_token";
    public static final String KEY_REFRESH = "refresh_token";
    public static final String KEY_ACTIVE = "monitor_active";
    public static final String KEY_SEEN_IDS = "seen_booking_ids";
    public static final String KEY_INITIAL_SEEDED = "initial_seeded";

    private static final String SERVICE_CHANNEL_ID = "homecare_bg_monitor_v1";
    private static final String ALERT_CHANNEL_ID = "homecare_incoming_order_v4";
    private static final int SERVICE_NOTIF_ID = 6001;

    private ScheduledExecutorService scheduler;
    private static volatile TextToSpeech sharedTts;
    private static volatile boolean sharedTtsReady = false;
    private static volatile String pendingSpokenText = null;
    private static final Handler mainHandler = new Handler(Looper.getMainLooper());

    @Override
    public void onCreate() {
        super.onCreate();
        createChannels(this);
        ensureTtsInitialized(getApplicationContext());
    }

    public static int pickLoudestAlertStream(Context ctx) {
        try {
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (am == null) return AudioManager.STREAM_ALARM;

            int notifVol = am.getStreamVolume(AudioManager.STREAM_NOTIFICATION);
            int notifMax = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_NOTIFICATION));
            float notifRatio = (float) notifVol / notifMax;

            int alarmVol = am.getStreamVolume(AudioManager.STREAM_ALARM);
            int alarmMax = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_ALARM));
            float alarmRatio = (float) alarmVol / alarmMax;

            int musicVol = am.getStreamVolume(AudioManager.STREAM_MUSIC);
            int musicMax = Math.max(1, am.getStreamMaxVolume(AudioManager.STREAM_MUSIC));
            float musicRatio = (float) musicVol / musicMax;

            // Prioritaskan stream notifikasi/alarm agar tetap kencang walau volume media = 0
            if (notifRatio >= alarmRatio && notifRatio >= musicRatio && notifVol > 0) {
                return AudioManager.STREAM_NOTIFICATION;
            }
            if (alarmRatio >= musicRatio && alarmVol > 0) {
                return AudioManager.STREAM_ALARM;
            }
            if (musicVol > 0) {
                return AudioManager.STREAM_MUSIC;
            }
            return AudioManager.STREAM_ALARM;
        } catch (Throwable ignored) {
            return AudioManager.STREAM_ALARM;
        }
    }

    public static AudioAttributes buildSpeechAttributesForStream(int stream) {
        int usage = AudioAttributes.USAGE_ALARM;
        if (stream == AudioManager.STREAM_NOTIFICATION) {
            usage = AudioAttributes.USAGE_NOTIFICATION_RINGTONE;
        } else if (stream == AudioManager.STREAM_MUSIC) {
            usage = AudioAttributes.USAGE_MEDIA;
        }
        return new AudioAttributes.Builder()
            .setUsage(usage)
            .setContentType(AudioAttributes.CONTENT_TYPE_SPEECH)
            .build();
    }

    private static synchronized void ensureTtsInitialized(Context ctx) {
        if (sharedTts == null) {
            try {
                sharedTts = new TextToSpeech(ctx.getApplicationContext(), status -> {
                    if (status == TextToSpeech.SUCCESS && sharedTts != null) {
                        Locale idLocale = new Locale("id", "ID");
                        int res = sharedTts.setLanguage(idLocale);
                        if (
                            res == TextToSpeech.LANG_MISSING_DATA ||
                            res == TextToSpeech.LANG_NOT_SUPPORTED
                        ) {
                            sharedTts.setLanguage(Locale.getDefault());
                        }
                        sharedTts.setSpeechRate(0.98f);
                        sharedTts.setPitch(1.02f);
                        sharedTtsReady = true;

                        String queued = pendingSpokenText;
                        pendingSpokenText = null;
                        if (queued != null && !queued.isEmpty()) {
                            speakWithRepeat(ctx, queued);
                        }
                    }
                });
            } catch (Throwable ignored) {}
        }
    }

    @Override
    public void onInit(int status) {
        // Ditangani oleh callback di ensureTtsInitialized
    }

    private static void speakWithRepeat(Context ctx, String spoken) {
        if (!sharedTtsReady || sharedTts == null) {
            pendingSpokenText = spoken;
            ensureTtsInitialized(ctx);
            return;
        }
        try {
            int stream = pickLoudestAlertStream(ctx);
            AudioManager am = (AudioManager) ctx.getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                am.requestAudioFocus(null, stream, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                sharedTts.setAudioAttributes(buildSpeechAttributesForStream(stream));
            }

            Bundle params = new Bundle();
            params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, stream);
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);

            int firstRes = sharedTts.speak(spoken, TextToSpeech.QUEUE_FLUSH, params, "bg_order_1");
            if (firstRes == TextToSpeech.ERROR) {
                // Jika koneksi engine TTS sempat terputus oleh sistem, inisialisasi ulang dan antrekan
                try {
                    sharedTts.shutdown();
                } catch (Throwable ignored) {}
                sharedTts = null;
                sharedTtsReady = false;
                pendingSpokenText = spoken;
                ensureTtsInitialized(ctx);
                return;
            }

            mainHandler.postDelayed(
                () -> {
                    if (sharedTtsReady && sharedTts != null) {
                        try {
                            sharedTts.speak(spoken, TextToSpeech.QUEUE_ADD, params, "bg_order_2");
                        } catch (Throwable ignored) {}
                    }
                },
                4800
            );
        } catch (Throwable ignored) {}
    }

    @Override
    public int onStartCommand(Intent intent, int flags, int startId) {
        try {
            SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            if (!prefs.getBoolean(KEY_ACTIVE, false)) {
                stopSelf();
                return START_NOT_STICKY;
            }

            Notification ongoing = buildForegroundNotification();
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.Q) {
                startForeground(
                    SERVICE_NOTIF_ID,
                    ongoing,
                    ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC
                );
            } else {
                startForeground(SERVICE_NOTIF_ID, ongoing);
            }

            OrderCheckJobService.scheduleNext(getApplicationContext(), 15_000, 60_000);
            OrderCheckReceiver.scheduleAlarmCheck(getApplicationContext(), 15_000);
            startPolling();
        } catch (Throwable ignored) {
            stopSelf();
            return START_NOT_STICKY;
        }
        return START_STICKY;
    }

    @Override
    public void onTimeout(int startId, int fgsType) {
        try {
            OrderCheckJobService.scheduleNext(getApplicationContext(), 15_000, 60_000);
            OrderCheckReceiver.scheduleAlarmCheck(getApplicationContext(), 15_000);
        } catch (Throwable ignored) {}
        stopSelf();
    }

    @Override
    public void onTaskRemoved(Intent rootIntent) {
        SharedPreferences prefs = getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        if (prefs.getBoolean(KEY_ACTIVE, false)) {
            OrderCheckJobService.scheduleNext(getApplicationContext(), 10_000, 60_000);
            OrderCheckReceiver.scheduleAlarmCheck(getApplicationContext(), 8_000);
        }
        super.onTaskRemoved(rootIntent);
    }

    private void startPolling() {
        if (scheduler != null && !scheduler.isShutdown()) {
            return;
        }
        scheduler = Executors.newSingleThreadScheduledExecutor();
        scheduler.scheduleWithFixedDelay(
            () -> pollAndAlertNow(getApplicationContext()),
            2,
            5,
            TimeUnit.SECONDS
        );
    }

    public static synchronized void pollAndAlertNow(Context ctx) {
        try {
            createChannels(ctx);
            SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
            if (!prefs.getBoolean(KEY_ACTIVE, false)) return;

            String baseUrl = prefs.getString(KEY_URL, "");
            String anonKey = prefs.getString(KEY_ANON, "");
            String accessToken = prefs.getString(KEY_ACCESS, "");
            if (baseUrl.isEmpty() || anonKey.isEmpty() || accessToken.isEmpty()) return;

            String endpoint =
                baseUrl +
                "/rest/v1/bookings?status=eq.pending&select=id,booking_code,customer_name,service_name,service_price,booking_date,start_time&order=created_at.desc&limit=15";

            HttpResult res = httpGet(endpoint, anonKey, accessToken);
            if (res.code == 401) {
                if (refreshSessionToken(prefs, baseUrl, anonKey)) {
                    accessToken = prefs.getString(KEY_ACCESS, "");
                    res = httpGet(endpoint, anonKey, accessToken);
                }
            }

            if (res.code < 200 || res.code >= 300 || res.body == null) return;

            JSONArray arr = new JSONArray(res.body);
            Set<String> seen = new HashSet<>(prefs.getStringSet(KEY_SEEN_IDS, new HashSet<>()));
            boolean alreadySeeded = prefs.getBoolean(KEY_INITIAL_SEEDED, false);

            if (!alreadySeeded) {
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.getJSONObject(i);
                    String id = obj.optString("id");
                    if (!id.isEmpty()) seen.add(id);
                }
                prefs
                    .edit()
                    .putStringSet(KEY_SEEN_IDS, seen)
                    .putBoolean(KEY_INITIAL_SEEDED, true)
                    .apply();
                return;
            }

            for (int i = 0; i < arr.length(); i++) {
                JSONObject obj = arr.getJSONObject(i);
                String id = obj.optString("id");
                if (id.isEmpty() || seen.contains(id)) continue;

                seen.add(id);
                prefs.edit().putStringSet(KEY_SEEN_IDS, seen).apply();

                String customerName = obj.optString("customer_name", "Pelanggan");
                String serviceName = obj.optString("service_name", "Layanan Pijat");
                String startTime = obj.optString("start_time", "00:00");
                if (startTime.length() >= 5) startTime = startTime.substring(0, 5);
                String bookingDate = obj.optString("booking_date", "");
                long price = obj.optLong("service_price", 0);

                String title = "Orderan Masuk! • " + customerName;
                String body =
                    serviceName +
                    " (Rp " +
                    String.format(Locale.US, "%,d", price).replace(',', '.') +
                    ") • " +
                    bookingDate +
                    " " +
                    startTime;
                String spoken =
                    "Orderan masuk! Orderan masuk dari " +
                    customerName +
                    ", layanan " +
                    serviceName +
                    ", pukul " +
                    startTime +
                    ".";

                triggerNativeAlert(ctx, title, body, spoken);
                OrderAlertPlugin.notifyOrderUpdateToJs(id);
                break;
            }
        } catch (Throwable ignored) {}
    }

    private static boolean refreshSessionToken(
        SharedPreferences prefs,
        String baseUrl,
        String anonKey
    ) {
        String refresh = prefs.getString(KEY_REFRESH, "");
        if (refresh.isEmpty()) return false;
        try {
            URL url = new URL(baseUrl + "/auth/v1/token?grant_type=refresh_token");
            HttpURLConnection conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("POST");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);
            conn.setRequestProperty("apikey", anonKey);
            conn.setRequestProperty("Content-Type", "application/json");
            conn.setDoOutput(true);
            String payload = "{\"refresh_token\":\"" + refresh + "\"}";
            try (OutputStream os = conn.getOutputStream()) {
                os.write(payload.getBytes(StandardCharsets.UTF_8));
            }
            if (conn.getResponseCode() == 200) {
                String body = readStream(conn);
                JSONObject json = new JSONObject(body);
                String newAccess = json.optString("access_token", "");
                String newRefresh = json.optString("refresh_token", refresh);
                if (!newAccess.isEmpty()) {
                    prefs
                        .edit()
                        .putString(KEY_ACCESS, newAccess)
                        .putString(KEY_REFRESH, newRefresh)
                        .apply();
                    return true;
                }
            }
        } catch (Throwable ignored) {}
        return false;
    }

    private static class HttpResult {
        final int code;
        final String body;

        HttpResult(int code, String body) {
            this.code = code;
            this.body = body;
        }
    }

    private static HttpResult httpGet(String urlStr, String anonKey, String accessToken) {
        HttpURLConnection conn = null;
        try {
            URL url = new URL(urlStr);
            conn = (HttpURLConnection) url.openConnection();
            conn.setRequestMethod("GET");
            conn.setConnectTimeout(6000);
            conn.setReadTimeout(6000);
            conn.setRequestProperty("apikey", anonKey);
            conn.setRequestProperty("Authorization", "Bearer " + accessToken);
            int code = conn.getResponseCode();
            String body = code >= 200 && code < 300 ? readStream(conn) : null;
            return new HttpResult(code, body);
        } catch (Throwable e) {
            return new HttpResult(0, null);
        } finally {
            if (conn != null) conn.disconnect();
        }
    }

    private static String readStream(HttpURLConnection conn) throws Exception {
        StringBuilder sb = new StringBuilder();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(conn.getInputStream()))) {
            String line;
            while ((line = br.readLine()) != null) {
                sb.append(line);
            }
        }
        return sb.toString();
    }

    public static void markBookingSeen(Context ctx, String bookingId) {
        if (bookingId == null || bookingId.isEmpty()) return;
        SharedPreferences prefs = ctx.getSharedPreferences(PREFS_NAME, MODE_PRIVATE);
        Set<String> seen = new HashSet<>(prefs.getStringSet(KEY_SEEN_IDS, new HashSet<>()));
        seen.add(bookingId);
        prefs.edit().putStringSet(KEY_SEEN_IDS, seen).putBoolean(KEY_INITIAL_SEEDED, true).apply();
    }

    private static void triggerNativeAlert(Context ctx, String title, String body, String spoken) {
        wakeCpuAndScreen(ctx);
        ensureTtsInitialized(ctx);

        mainHandler.post(() -> {
            showHeadsUpNotification(ctx, title, body);
            vibrateNow(ctx);
            playAttentionSound(ctx);

            if (sharedTtsReady && sharedTts != null) {
                pendingSpokenText = null;
                mainHandler.postDelayed(() -> speakWithRepeat(ctx, spoken), 500);
            } else {
                pendingSpokenText = spoken;
            }
        });
    }

    @SuppressWarnings("deprecation")
    private static void wakeCpuAndScreen(Context ctx) {
        try {
            PowerManager pm = (PowerManager) ctx.getSystemService(POWER_SERVICE);
            if (pm == null) return;

            PowerManager.WakeLock cpuLock = pm.newWakeLock(
                PowerManager.PARTIAL_WAKE_LOCK,
                "HomeCareAdmin:OrderAlertCpu"
            );
            cpuLock.acquire(15000);

            if (!pm.isInteractive()) {
                PowerManager.WakeLock screenLock = pm.newWakeLock(
                    PowerManager.SCREEN_BRIGHT_WAKE_LOCK | PowerManager.ACQUIRE_CAUSES_WAKEUP,
                    "HomeCareAdmin:OrderAlertScreen"
                );
                screenLock.acquire(7000);
            }
        } catch (Throwable ignored) {}
    }

    public static void showHeadsUpNotification(Context ctx, String title, String body) {
        if (
            Build.VERSION.SDK_INT >= Build.VERSION_CODES.TIRAMISU &&
            ActivityCompat.checkSelfPermission(ctx, Manifest.permission.POST_NOTIFICATIONS) !=
            PackageManager.PERMISSION_GRANTED
        ) {
            return;
        }

        Intent launchIntent = new Intent(ctx, MainActivity.class);
        launchIntent.setFlags(
            Intent.FLAG_ACTIVITY_NEW_TASK |
            Intent.FLAG_ACTIVITY_SINGLE_TOP |
            Intent.FLAG_ACTIVITY_CLEAR_TOP
        );
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pendingIntent = PendingIntent.getActivity(ctx, 101, launchIntent, flags);

        NotificationCompat.Builder builder = new NotificationCompat.Builder(ctx, ALERT_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle(title)
            .setContentText(body)
            .setStyle(new NotificationCompat.BigTextStyle().bigText(body))
            .setPriority(NotificationCompat.PRIORITY_MAX)
            .setCategory(NotificationCompat.CATEGORY_CALL)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setAutoCancel(true)
            .setContentIntent(pendingIntent)
            .setFullScreenIntent(pendingIntent, true)
            .setDefaults(NotificationCompat.DEFAULT_ALL);

        try {
            NotificationManagerCompat.from(ctx).notify(
                (int) (System.currentTimeMillis() % 100000),
                builder.build()
            );
        } catch (Throwable ignored) {}
    }

    private static void vibrateNow(Context ctx) {
        try {
            long[] pattern = new long[] { 0, 400, 150, 400, 150, 400 };
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
                VibratorManager vm = (VibratorManager) ctx.getSystemService(
                    Context.VIBRATOR_MANAGER_SERVICE
                );
                if (vm != null) {
                    vm.getDefaultVibrator().vibrate(VibrationEffect.createWaveform(pattern, -1));
                }
            } else {
                Vibrator vib = (Vibrator) ctx.getSystemService(Context.VIBRATOR_SERVICE);
                if (vib != null) {
                    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
                        vib.vibrate(VibrationEffect.createWaveform(pattern, -1));
                    } else {
                        vib.vibrate(pattern, -1);
                    }
                }
            }
        } catch (Throwable ignored) {}
    }

    private static void playAttentionSound(Context ctx) {
        try {
            int stream = pickLoudestAlertStream(ctx);
            ToneGenerator tg = new ToneGenerator(stream, ToneGenerator.MAX_VOLUME);
            tg.startTone(ToneGenerator.TONE_PROP_BEEP2, 420);
            mainHandler.postDelayed(tg::release, 700);
        } catch (Throwable ignored) {}
    }

    private Notification buildForegroundNotification() {
        Intent launchIntent = new Intent(this, MainActivity.class);
        launchIntent.setFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getActivity(this, 0, launchIntent, flags);

        return new NotificationCompat.Builder(this, SERVICE_CHANNEL_ID)
            .setSmallIcon(android.R.drawable.ic_popup_reminder)
            .setContentTitle("HomeCare Admin Aktif")
            .setContentText("Siap menerima notifikasi suara orderan masuk")
            .setPriority(NotificationCompat.PRIORITY_LOW)
            .setOngoing(true)
            .setContentIntent(pi)
            .build();
    }

    public static void createChannels(Context ctx) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) ctx.getSystemService(
                Context.NOTIFICATION_SERVICE
            );
            if (nm == null) return;

            NotificationChannel bgChannel = new NotificationChannel(
                SERVICE_CHANNEL_ID,
                "Pemantau Orderan Latar Belakang",
                NotificationManager.IMPORTANCE_LOW
            );
            bgChannel.setDescription(
                "Menjaga notifikasi orderan masuk tetap aktif saat aplikasi ditutup"
            );
            nm.createNotificationChannel(bgChannel);

            NotificationChannel alertChannel = new NotificationChannel(
                ALERT_CHANNEL_ID,
                "Orderan Masuk HomeCare",
                NotificationManager.IMPORTANCE_HIGH
            );
            alertChannel.setDescription(
                "Popup layar dan suara notifikasi saat ada pesanan pelanggan baru"
            );
            alertChannel.enableVibration(true);
            alertChannel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            alertChannel.setVibrationPattern(new long[] { 0, 400, 150, 400, 150, 400 });
            Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            alertChannel.setSound(soundUri, attrs);
            nm.createNotificationChannel(alertChannel);
        }
    }

    @Override
    public void onDestroy() {
        if (scheduler != null) {
            scheduler.shutdownNow();
            scheduler = null;
        }
        super.onDestroy();
    }

    @Nullable
    @Override
    public IBinder onBind(Intent intent) {
        return null;
    }
}

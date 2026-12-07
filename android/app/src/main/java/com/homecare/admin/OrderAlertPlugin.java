package com.homecare.admin;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioAttributes;
import android.media.AudioManager;
import android.media.RingtoneManager;
import android.media.ToneGenerator;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.PowerManager;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.os.VibratorManager;
import android.provider.Settings;
import android.speech.tts.TextToSpeech;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.util.Locale;

@CapacitorPlugin(name = "OrderAlert")
public class OrderAlertPlugin extends Plugin implements TextToSpeech.OnInitListener {

    private static final String CHANNEL_ID = "homecare_incoming_order_v4";
    private static volatile OrderAlertPlugin activeInstance;

    private TextToSpeech tts;
    private boolean ttsReady = false;
    private String pendingSpokenText = null;
    private int pendingRepeatCount = 1;
    private final Handler mainHandler = new Handler(Looper.getMainLooper());
    private Runnable pendingRepeatRunnable;

    @Override
    public void load() {
        activeInstance = this;
        OrderMonitorService.createChannels(getContext());
        createOrderChannel();
        initTts();
    }

    private void initTts() {
        try {
            tts = new TextToSpeech(getContext().getApplicationContext(), this);
        } catch (Throwable ignored) {}
    }

    public static void notifyOrderUpdateToJs(String bookingId) {
        OrderAlertPlugin inst = activeInstance;
        if (inst != null) {
            JSObject data = new JSObject();
            data.put("bookingId", bookingId);
            inst.notifyListeners("orderDetected", data);
        }
    }

    @Override
    public void onInit(int status) {
        if (status == TextToSpeech.SUCCESS && tts != null) {
            Locale idLocale = new Locale("id", "ID");
            int res = tts.setLanguage(idLocale);
            if (res == TextToSpeech.LANG_MISSING_DATA || res == TextToSpeech.LANG_NOT_SUPPORTED) {
                tts.setLanguage(Locale.getDefault());
            }
            tts.setSpeechRate(0.98f);
            tts.setPitch(1.02f);
            ttsReady = true;

            if (pendingSpokenText != null && !pendingSpokenText.isEmpty()) {
                String text = pendingSpokenText;
                int repeat = pendingRepeatCount;
                pendingSpokenText = null;
                speakOrder(text, repeat);
            }
        }
    }

    private void createOrderChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationManager nm = (NotificationManager) getContext()
                .getSystemService(Context.NOTIFICATION_SERVICE);
            if (nm == null) return;

            NotificationChannel channel = new NotificationChannel(
                CHANNEL_ID,
                "Orderan Masuk HomeCare",
                NotificationManager.IMPORTANCE_HIGH
            );
            channel.setDescription("Popup layar dan suara notifikasi saat ada pesanan pelanggan baru");
            channel.enableVibration(true);
            channel.setLockscreenVisibility(Notification.VISIBILITY_PUBLIC);
            channel.setVibrationPattern(new long[] { 0, 400, 150, 400, 150, 400 });
            Uri soundUri = RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
            AudioAttributes attrs = new AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_NOTIFICATION_RINGTONE)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build();
            channel.setSound(soundUri, attrs);
            nm.createNotificationChannel(channel);
        }
    }

    @PluginMethod
    public void startBackgroundMonitor(PluginCall call) {
        String supabaseUrl = call.getString("supabaseUrl", "");
        String supabaseAnonKey = call.getString("supabaseAnonKey", "");
        String accessToken = call.getString("accessToken", "");
        String refreshToken = call.getString("refreshToken", "");

        if (supabaseUrl.isEmpty() || supabaseAnonKey.isEmpty() || accessToken.isEmpty()) {
            call.resolve();
            return;
        }

        SharedPreferences prefs = getContext()
            .getSharedPreferences(OrderMonitorService.PREFS_NAME, Context.MODE_PRIVATE);
        prefs
            .edit()
            .putString(OrderMonitorService.KEY_URL, supabaseUrl)
            .putString(OrderMonitorService.KEY_ANON, supabaseAnonKey)
            .putString(OrderMonitorService.KEY_ACCESS, accessToken)
            .putString(OrderMonitorService.KEY_REFRESH, refreshToken)
            .putBoolean(OrderMonitorService.KEY_ACTIVE, true)
            .apply();

        try {
            Intent serviceIntent = new Intent(getContext(), OrderMonitorService.class);
            ContextCompat.startForegroundService(getContext(), serviceIntent);
        } catch (Throwable ignored) {}
        OrderCheckJobService.scheduleNext(getContext(), 15_000, 60_000);
        OrderCheckReceiver.scheduleAlarmCheck(getContext(), 15_000);

        JSObject ret = new JSObject();
        ret.put("started", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopBackgroundMonitor(PluginCall call) {
        SharedPreferences prefs = getContext()
            .getSharedPreferences(OrderMonitorService.PREFS_NAME, Context.MODE_PRIVATE);
        prefs
            .edit()
            .putBoolean(OrderMonitorService.KEY_ACTIVE, false)
            .putBoolean(OrderMonitorService.KEY_INITIAL_SEEDED, false)
            .remove(OrderMonitorService.KEY_ACCESS)
            .remove(OrderMonitorService.KEY_SEEN_IDS)
            .apply();

        OrderCheckJobService.cancelAll(getContext());
        OrderCheckReceiver.cancelAlarm(getContext());
        Intent serviceIntent = new Intent(getContext(), OrderMonitorService.class);
        getContext().stopService(serviceIntent);
        call.resolve();
    }

    @PluginMethod
    public void notifyIncomingOrder(PluginCall call) {
        String bookingId = call.getString("bookingId", "");
        String title = call.getString("title", "Orderan Masuk!");
        String body = call.getString("body", "Ada pesanan pijat homecare baru.");
        String spokenText = call.getString("spokenText", "Orderan masuk! Ada pesanan baru.");
        int repeatCount = Math.min(Math.max(call.getInt("repeatCount", 2), 1), 3);

        if (!bookingId.isEmpty()) {
            OrderMonitorService.markBookingSeen(getContext(), bookingId);
        }

        mainHandler.post(() -> {
            stopInternal();
            OrderMonitorService.showHeadsUpNotification(getContext(), title, body);
            vibratePattern();
            playAttentionTone();
            speakOrder(spokenText, repeatCount);
        });

        JSObject ret = new JSObject();
        ret.put("triggered", true);
        call.resolve(ret);
    }

    @PluginMethod
    public void stopAlert(PluginCall call) {
        mainHandler.post(this::stopInternal);
        call.resolve();
    }

    @PluginMethod
    public void isIgnoringBatteryOptimizations(PluginCall call) {
        boolean ignoring = true;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
            if (pm != null) {
                ignoring = pm.isIgnoringBatteryOptimizations(getContext().getPackageName());
            }
        }
        JSObject ret = new JSObject();
        ret.put("ignoring", ignoring);
        call.resolve(ret);
    }

    @PluginMethod
    public void requestIgnoreBatteryOptimizations(PluginCall call) {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            try {
                PowerManager pm = (PowerManager) getContext().getSystemService(Context.POWER_SERVICE);
                String pkg = getContext().getPackageName();
                if (pm != null && !pm.isIgnoringBatteryOptimizations(pkg)) {
                    Intent intent = new Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS);
                    intent.setData(Uri.parse("package:" + pkg));
                    intent.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
                    getContext().startActivity(intent);
                }
            } catch (Throwable ignored) {}
        }
        call.resolve();
    }

    private void stopInternal() {
        pendingSpokenText = null;
        if (pendingRepeatRunnable != null) {
            mainHandler.removeCallbacks(pendingRepeatRunnable);
            pendingRepeatRunnable = null;
        }
        if (tts != null) {
            try {
                tts.stop();
            } catch (Throwable ignored) {}
        }
    }

    private void vibratePattern() {
        try {
            Context ctx = getContext();
            long[] pattern = new long[] { 0, 350, 150, 350, 150, 400 };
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

    private void playAttentionTone() {
        try {
            int stream = OrderMonitorService.pickLoudestAlertStream(getContext());
            ToneGenerator tg = new ToneGenerator(stream, ToneGenerator.MAX_VOLUME);
            tg.startTone(ToneGenerator.TONE_PROP_BEEP2, 420);
            mainHandler.postDelayed(tg::release, 700);
        } catch (Throwable ignored) {}
    }

    private void speakOrder(String spokenText, int repeatCount) {
        if (!ttsReady || tts == null) {
            pendingSpokenText = spokenText;
            pendingRepeatCount = repeatCount;
            if (tts == null) initTts();
            return;
        }

        try {
            int stream = OrderMonitorService.pickLoudestAlertStream(getContext());
            AudioManager am = (AudioManager) getContext().getSystemService(Context.AUDIO_SERVICE);
            if (am != null) {
                am.requestAudioFocus(null, stream, AudioManager.AUDIOFOCUS_GAIN_TRANSIENT_MAY_DUCK);
            }
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.LOLLIPOP) {
                tts.setAudioAttributes(OrderMonitorService.buildSpeechAttributesForStream(stream));
            }

            Bundle params = new Bundle();
            params.putInt(TextToSpeech.Engine.KEY_PARAM_STREAM, stream);
            params.putFloat(TextToSpeech.Engine.KEY_PARAM_VOLUME, 1.0f);

            mainHandler.postDelayed(() -> {
                if (tts == null) return;
                try {
                    int res = tts.speak(spokenText, TextToSpeech.QUEUE_FLUSH, params, "homecare_order_1");
                    if (res == TextToSpeech.ERROR) {
                        ttsReady = false;
                        pendingSpokenText = spokenText;
                        pendingRepeatCount = repeatCount;
                        try {
                            tts.shutdown();
                        } catch (Throwable ignored) {}
                        initTts();
                    }
                } catch (Throwable ignored) {}
            }, 450);

            if (repeatCount > 1) {
                pendingRepeatRunnable = () -> {
                    if (tts == null || !ttsReady) return;
                    try {
                        tts.speak(spokenText, TextToSpeech.QUEUE_ADD, params, "homecare_order_2");
                    } catch (Throwable ignored) {}
                };
                mainHandler.postDelayed(pendingRepeatRunnable, 4800);
            }
        } catch (Throwable ignored) {}
    }

    @Override
    protected void handleOnDestroy() {
        if (activeInstance == this) {
            activeInstance = null;
        }
        stopInternal();
        if (tts != null) {
            try {
                tts.shutdown();
            } catch (Throwable ignored) {}
            tts = null;
        }
        super.handleOnDestroy();
    }
}

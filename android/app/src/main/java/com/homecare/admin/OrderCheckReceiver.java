package com.homecare.admin;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import android.os.SystemClock;
import androidx.core.content.ContextCompat;
import java.util.concurrent.Executors;

public class OrderCheckReceiver extends BroadcastReceiver {

    public static final String ACTION_CHECK_ORDERS = "com.homecare.admin.ACTION_CHECK_ORDERS";
    private static final int ALARM_REQ_CODE = 7003;

    public static void scheduleAlarmCheck(Context ctx, long delayMs) {
        SharedPreferences prefs = ctx.getSharedPreferences(
            OrderMonitorService.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        if (!prefs.getBoolean(OrderMonitorService.KEY_ACTIVE, false)) {
            return;
        }

        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;

        Intent intent = new Intent(ctx, OrderCheckReceiver.class);
        intent.setAction(ACTION_CHECK_ORDERS);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, ALARM_REQ_CODE, intent, flags);
        long triggerAt = SystemClock.elapsedRealtime() + delayMs;

        try {
            if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
                am.setAndAllowWhileIdle(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            } else {
                am.set(AlarmManager.ELAPSED_REALTIME_WAKEUP, triggerAt, pi);
            }
        } catch (Throwable ignored) {}
    }

    public static void cancelAlarm(Context ctx) {
        AlarmManager am = (AlarmManager) ctx.getSystemService(Context.ALARM_SERVICE);
        if (am == null) return;
        Intent intent = new Intent(ctx, OrderCheckReceiver.class);
        intent.setAction(ACTION_CHECK_ORDERS);
        int flags = PendingIntent.FLAG_NO_CREATE;
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.M) {
            flags |= PendingIntent.FLAG_IMMUTABLE;
        }
        PendingIntent pi = PendingIntent.getBroadcast(ctx, ALARM_REQ_CODE, intent, flags);
        if (pi != null) {
            am.cancel(pi);
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        SharedPreferences prefs = context.getSharedPreferences(
            OrderMonitorService.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        if (!prefs.getBoolean(OrderMonitorService.KEY_ACTIVE, false)) {
            return;
        }

        String action = intent != null ? intent.getAction() : null;
        boolean shouldRun =
            Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(action) ||
            "android.intent.action.QUICKBOOT_POWERON".equals(action) ||
            "com.htc.intent.action.QUICKBOOT_POWERON".equals(action) ||
            ACTION_CHECK_ORDERS.equals(action);

        if (shouldRun) {
            try {
                Intent serviceIntent = new Intent(context, OrderMonitorService.class);
                ContextCompat.startForegroundService(context, serviceIntent);
            } catch (Throwable ignored) {
                // Android 15+ membatasi startForegroundService dataSync dari boot/bg; Job & Alarm tetap berjalan
            }

            OrderCheckJobService.scheduleNext(context, 3_000, 10_000);
            PendingResult pending = goAsync();
            Executors.newSingleThreadExecutor().execute(() -> {
                try {
                    OrderMonitorService.pollAndAlertNow(context.getApplicationContext());
                    scheduleAlarmCheck(context.getApplicationContext(), 15_000);
                } finally {
                    pending.finish();
                }
            });
        }
    }
}

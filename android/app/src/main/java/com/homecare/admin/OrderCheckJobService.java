package com.homecare.admin;

import android.app.job.JobInfo;
import android.app.job.JobParameters;
import android.app.job.JobScheduler;
import android.app.job.JobService;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class OrderCheckJobService extends JobService {

    public static final int JOB_ID = 7002;
    private final ExecutorService executor = Executors.newSingleThreadExecutor();

    public static void scheduleNext(Context ctx, long minLatencyMs, long maxDelayMs) {
        SharedPreferences prefs = ctx.getSharedPreferences(
            OrderMonitorService.PREFS_NAME,
            Context.MODE_PRIVATE
        );
        if (!prefs.getBoolean(OrderMonitorService.KEY_ACTIVE, false)) {
            return;
        }

        JobScheduler scheduler = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler == null) return;

        ComponentName component = new ComponentName(ctx, OrderCheckJobService.class);
        JobInfo job = new JobInfo.Builder(JOB_ID, component)
            .setRequiredNetworkType(JobInfo.NETWORK_TYPE_ANY)
            .setMinimumLatency(minLatencyMs)
            .setOverrideDeadline(maxDelayMs)
            .setPersisted(true)
            .build();

        try {
            scheduler.schedule(job);
        } catch (Throwable ignored) {}
    }

    public static void cancelAll(Context ctx) {
        JobScheduler scheduler = (JobScheduler) ctx.getSystemService(Context.JOB_SCHEDULER_SERVICE);
        if (scheduler != null) {
            try {
                scheduler.cancel(JOB_ID);
            } catch (Throwable ignored) {}
        }
    }

    @Override
    public boolean onStartJob(JobParameters params) {
        executor.execute(() -> {
            try {
                SharedPreferences prefs = getSharedPreferences(
                    OrderMonitorService.PREFS_NAME,
                    Context.MODE_PRIVATE
                );
                if (prefs.getBoolean(OrderMonitorService.KEY_ACTIVE, false)) {
                    OrderMonitorService.pollAndAlertNow(getApplicationContext());
                    scheduleNext(getApplicationContext(), 15_000, 60_000);
                }
            } finally {
                jobFinished(params, false);
            }
        });
        return true;
    }

    @Override
    public boolean onStopJob(JobParameters params) {
        return true;
    }
}

package app.dayweave.mobile;

import android.annotation.SuppressLint;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;

import org.json.JSONArray;
import org.json.JSONException;

import java.time.DateTimeException;
import java.time.LocalDateTime;
import java.time.ZoneId;

/** One inexact alarm at a time. The queue stores wall-clock times, never notes or measurements. */
public final class Reminders extends BroadcastReceiver {
    static final String CHANNEL = "daily";
    private static final String ALARM = BuildConfig.APPLICATION_ID + ".NEXT";
    private static final String QUEUE = "queue";

    static void prepare(Context c) {
        NotificationChannel channel = new NotificationChannel(CHANNEL, "日程提醒",
                NotificationManager.IMPORTANCE_DEFAULT);
        channel.setDescription("提醒你查看日程，锁屏不显示私人内容");
        c.getSystemService(NotificationManager.class).createNotificationChannel(channel);
    }

    static boolean allowed(Context c) {
        NotificationManager service = c.getSystemService(NotificationManager.class);
        NotificationChannel channel = service.getNotificationChannel(CHANNEL);
        return service.areNotificationsEnabled() && channel != null
                && channel.getImportance() != NotificationManager.IMPORTANCE_NONE;
    }

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("reminders", Context.MODE_PRIVATE);
    }

    static synchronized boolean replace(Context c, String queue) {
        try {
            if (queue.length() > 100000) return false;
            JSONArray times = new JSONArray(queue);
            if (times.length() > 4096) return false;
            for (int i = 0; i < times.length(); i++) LocalDateTime.parse(times.getString(i));
            prefs(c).edit().putString(QUEUE, queue).apply();
            schedule(c);
            return true;
        } catch (JSONException | DateTimeException | SecurityException e) {
            return false;
        }
    }

    private static synchronized void schedule(Context c) {
        AlarmManager manager = c.getSystemService(AlarmManager.class);
        Intent intent = new Intent(c, Reminders.class).setAction(ALARM);
        PendingIntent existing = PendingIntent.getBroadcast(c, 41, intent,
                PendingIntent.FLAG_NO_CREATE | PendingIntent.FLAG_IMMUTABLE);
        if (existing != null) manager.cancel(existing);
        if (!allowed(c)) return;
        long now = System.currentTimeMillis();
        long trigger = Long.MAX_VALUE;
        try {
            JSONArray queue = new JSONArray(prefs(c).getString(QUEUE, "[]"));
            ZoneId here = ZoneId.systemDefault();
            for (int i = 0; i < queue.length(); i++) {
                long time = LocalDateTime.parse(queue.getString(i)).atZone(here).toInstant().toEpochMilli();
                if (time > now && time < trigger) trigger = time;
            }
        } catch (JSONException | DateTimeException ignored) {
            return;
        }
        if (trigger == Long.MAX_VALUE) return;
        PendingIntent next = PendingIntent.getBroadcast(c, 41, intent.putExtra("time", trigger),
                PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, trigger, next);
    }

    @SuppressLint("MissingPermission") // Checked with areNotificationsEnabled() before notifying.
    @Override public void onReceive(Context c, Intent intent) {
        prepare(c);
        long elapsed = System.currentTimeMillis() - intent.getLongExtra("time", 0);
        if (ALARM.equals(intent.getAction()) && elapsed >= 0 && elapsed <= 60 * 60 * 1000 && allowed(c)) {
            PendingIntent open = PendingIntent.getActivity(c, 42,
                    new Intent(c, MainActivity.class).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP)
                            .putExtra("today", true),
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
            Notification n = new Notification.Builder(c, CHANNEL)
                    .setSmallIcon(R.drawable.ic_notice)
                    .setContentTitle("日程提醒").setContentText("到时间了，看看接下来的安排吧。")
                    .setContentIntent(open).setAutoCancel(true)
                    .setVisibility(Notification.VISIBILITY_PRIVATE).build();
            c.getSystemService(NotificationManager.class).notify(41, n);
        }
        schedule(c);
    }
}

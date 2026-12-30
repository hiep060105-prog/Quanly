package com.huuhiep.quanly;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.os.Build;
import org.json.JSONArray;
import org.json.JSONObject;

/** Hen gio va hien thong bao, ke ca khi da dong app. */
public class Alarms extends BroadcastReceiver {
    private static final int IMMUTABLE = 0x04000000;
    private static final long DAY = 86400000L;
    private static final String CHANNEL = "nhac-lich";

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("nhac", Context.MODE_PRIVATE);
    }

    private static PendingIntent pending(Context c, int i) {
        Intent intent = new Intent(c, Alarms.class).setAction("nhac").putExtra("i", i);
        return PendingIntent.getBroadcast(c, i, intent,
                PendingIntent.FLAG_UPDATE_CURRENT | IMMUTABLE);
    }

    private static void set(Context c, int i, long at) {
        AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
        Intent open = new Intent(c, MainActivity.class);
        PendingIntent show = PendingIntent.getActivity(c, 0, open, IMMUTABLE);
        try {
            am.setAlarmClock(new AlarmManager.AlarmClockInfo(at, show), pending(c, i));
        } catch (SecurityException e) {
            am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, pending(c, i));
        }
    }

    static synchronized void replace(Context c, String json) {
        try {
            if (json.equals(prefs(c).getString("list", "[]"))) return;
            AlarmManager am = (AlarmManager) c.getSystemService(Context.ALARM_SERVICE);
            int old = new JSONArray(prefs(c).getString("list", "[]")).length();
            for (int i = 0; i < old; i++) am.cancel(pending(c, i));
            prefs(c).edit().putString("list", json).commit();
            rearm(c);
        } catch (Exception e) {
            android.util.Log.e("QuanLy", "Khong hen duoc lich", e);
        }
    }

    /** Hen lai khi mo app (Android xoa hen gio neu app bi buoc dung). */
    static synchronized void restore(Context c) {
        try {
            rearm(c);
        } catch (Exception e) {
            android.util.Log.e("QuanLy", "Khong hen lai duoc", e);
        }
    }

    private static void rearm(Context c) throws Exception {
        JSONArray list = new JSONArray(prefs(c).getString("list", "[]"));
        long now = System.currentTimeMillis();
        for (int i = 0; i < list.length() && i < 200; i++) {
            JSONObject item = list.getJSONObject(i);
            long at = item.getLong("at");
            if (item.optBoolean("daily"))
                while (at <= now) at += DAY;
            if (at > now) set(c, i, at);
        }
    }

    @Override
    public void onReceive(Context c, Intent intent) {
        try {
            if (!"nhac".equals(intent.getAction())) {   // may vua khoi dong lai
                rearm(c);
                return;
            }
            int i = intent.getIntExtra("i", -1);
            JSONArray list = new JSONArray(prefs(c).getString("list", "[]"));
            if (i < 0 || i >= list.length()) return;
            JSONObject item = list.getJSONObject(i);
            notify(c, i, item.getString("title"), item.getString("text"));
            if (item.optBoolean("daily"))
                set(c, i, System.currentTimeMillis() + DAY
                        - (System.currentTimeMillis() - item.getLong("at")) % DAY);
        } catch (Exception e) {
            android.util.Log.e("QuanLy", "Khong hien duoc thong bao", e);
        }
    }

    @SuppressWarnings("deprecation")
    private static void notify(Context c, int id, String title, String text) throws Exception {
        NotificationManager nm =
                (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        Notification.Builder b = new Notification.Builder(c)
                .setSmallIcon(android.R.drawable.ic_lock_idle_alarm)
                .setContentTitle("🔔 " + title)
                .setContentText(text)
                .setAutoCancel(true)
                .setDefaults(Notification.DEFAULT_ALL)
                .setPriority(Notification.PRIORITY_HIGH)
                .setContentIntent(PendingIntent.getActivity(c, 0,
                        new Intent(c, MainActivity.class), IMMUTABLE));
        if (Build.VERSION.SDK_INT >= 26) {
            Class<?> type = Class.forName("android.app.NotificationChannel");
            Object channel = type.getConstructor(String.class, CharSequence.class, int.class)
                    .newInstance(CHANNEL, "Nhắc lịch", 4);
            nm.getClass().getMethod("createNotificationChannel", type).invoke(nm, channel);
            b.getClass().getMethod("setChannelId", String.class).invoke(b, CHANNEL);
        }
        nm.notify(id, b.build());
    }
}

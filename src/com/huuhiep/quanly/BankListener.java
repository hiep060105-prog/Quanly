package com.huuhiep.quanly;

import android.app.Notification;
import android.content.ComponentName;
import android.content.Context;
import android.content.SharedPreferences;
import android.provider.Settings;
import android.service.notification.NotificationListenerService;
import android.service.notification.StatusBarNotification;
import java.text.Normalizer;
import org.json.JSONArray;
import org.json.JSONObject;

/** Chi doc thong bao cua app Techcombank; khong luu so tai khoan. */
public class BankListener extends NotificationListenerService {
    private static final String BANK = "vn.com.techcombank.bb.app";
    private static final long SAME = 10 * 60 * 1000L;

    private static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences("nganhang", Context.MODE_PRIVATE);
    }

    static boolean allowed(Context c) {
        String list = Settings.Secure.getString(c.getContentResolver(),
                "enabled_notification_listeners");
        return list != null
                && list.contains(new ComponentName(c, BankListener.class).flattenToString());
    }

    /** 0: dang tat, 1: chua cap quyen, 2: dang chay */
    static int status(Context c) {
        if (!prefs(c).getBoolean("on", false)) return 0;
        return allowed(c) ? 2 : 1;
    }

    static synchronized void setOn(Context c, boolean on) {
        SharedPreferences.Editor e = prefs(c).edit().putBoolean("on", on);
        if (!on) e.remove("list").remove("seen");   // tat hoac dang xuat thi xoa hang cho
        e.commit();
    }

    static synchronized String list(Context c) {
        return prefs(c).getString("list", "[]");
    }

    static synchronized void done(Context c, String id) {
        try {
            JSONArray old = new JSONArray(list(c));
            JSONArray keep = new JSONArray();
            for (int i = 0; i < old.length(); i++)
                if (!old.getJSONObject(i).getString("id").equals(id))
                    keep.put(old.getJSONObject(i));
            prefs(c).edit().putString("list", keep.toString()).commit();
        } catch (Exception e) {
            android.util.Log.e("QuanLy", "Khong xoa duoc giao dich cho", e);
        }
    }

    @Override
    public void onListenerConnected() {
        // Doc bu cac thong bao con tren thanh thong bao
        try {
            StatusBarNotification[] now = getActiveNotifications();
            if (now != null)
                for (StatusBarNotification n : now) take(this, n);
        } catch (Exception e) {
            android.util.Log.e("QuanLy", "Khong doc bu duoc", e);
        }
    }

    @Override
    public void onNotificationPosted(StatusBarNotification n) {
        take(this, n);
    }

    private static synchronized void take(Context c, StatusBarNotification n) {
        try {
            if (!BANK.equals(n.getPackageName()) || status(c) != 2) return;
            if ((n.getNotification().flags & Notification.FLAG_GROUP_SUMMARY) != 0) return;
            CharSequence title = n.getNotification().extras.getCharSequence("android.title");
            CharSequence text = n.getNotification().extras.getCharSequence("android.bigText");
            if (text == null)
                text = n.getNotification().extras.getCharSequence("android.text");
            // Chi nhan bien dong so du dang "+ VND 6,000" hoac "- VND 6,000"
            if (title == null || text == null
                    || !title.toString().trim().matches("[+-][\\s\\u00a0]*VND[\\s\\u00a0]*[\\d.,]+")) return;

            String key = Integer.toHexString((title + "|" + text).hashCode());
            long time = n.getPostTime();
            JSONObject seen = new JSONObject(prefs(c).getString("seen", "{}"));
            if (seen.has(key) && Math.abs(time - seen.getLong(key)) < SAME) return;
            if (seen.length() > 200) seen = new JSONObject();
            seen.put(key, time);

            StringBuilder note = new StringBuilder();
            for (String line : Normalizer.normalize(text, Normalizer.Form.NFC).split("\n"))
                if (!line.startsWith("Tài khoản") && !line.startsWith("Số dư"))
                    note.append(line.trim()).append(' ');

            JSONArray list = new JSONArray(list(c));
            if (list.length() >= 50) return;
            list.put(new JSONObject().put("id", key + "-" + time)
                    .put("title", title.toString().trim()).put("note", note.toString().trim())
                    .put("time", time));
            prefs(c).edit().putString("list", list.toString())
                    .putString("seen", seen.toString()).commit();
            Alarms.notify(c, 9000, title.toString().trim(), "Chạm để ghi vào quỹ");
        } catch (Exception e) {
            android.util.Log.e("QuanLy", "Khong doc duoc thong bao ngan hang", e);
        }
    }
}

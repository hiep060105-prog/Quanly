"use strict";
// Khoa publishable duoc phep de trong app: du lieu duoc bao ve bang RLS tren may chu
const API = "https://ewdnnyfjriqytiyrmzxl.supabase.co";
const APIKEY = "sb_publishable_i_-pYZ-3g37iYlQtSD6eoQ_EBWE-9JF";
const DOMAIN = "@quanly-huuhiep.app";   // ten dang nhap duoc doi thanh dia chi noi bo

const read = k => { try { return JSON.parse(localStorage.getItem(k)); } catch (e) { return null; } };
let session = read("ql-session");
const IMG = "img-" + (session ? session.uid : "khach") + "-";
const DATA_KEY = () => "vi-va-lich:" + session.uid;
const META_KEY = () => "ql-meta:" + session.uid;
const meta = () => read(META_KEY()) || {base: null, dirty: false, rev: 0};
const setMeta = m => localStorage.setItem(META_KEY(), JSON.stringify(m));
let booting = false, started = false, pushTimer = 0, busy = null;
const q = id => document.getElementById(id);

async function call(path, options = {}) {
  const headers = {apikey: APIKEY, "Content-Type": "application/json", ...options.headers};
  if (options.token) headers.Authorization = "Bearer " + options.token;
  const stop = new AbortController();
  const timer = setTimeout(() => stop.abort(), 15000);
  try {
    const res = await fetch(API + path, {method: options.method || "GET", headers,
      body: options.body && JSON.stringify(options.body), signal: stop.signal});
    const text = await res.text();
    const json = text ? JSON.parse(text) : null;
    if (!res.ok) throw Object.assign(new Error((json && (json.msg || json.message
      || json.error_description)) || res.status),
      {status: res.status, code: json && (json.error_code || json.code)});
    return json;
  } finally { clearTimeout(timer); }
}

function keep(answer, name) {
  session = {uid: answer.user.id, name, access: answer.access_token,
    refresh: answer.refresh_token, until: Date.now() + answer.expires_in * 1000};
  localStorage.setItem("ql-session", JSON.stringify(session));
}

async function token() {
  if (Date.now() < session.until - 60000) return session.access;
  try {
    keep(await call("/auth/v1/token?grant_type=refresh_token",
      {method: "POST", body: {refresh_token: session.refresh}}), session.name);
  } catch (e) {
    if (e.status === 400 || e.status === 401) {   // phien het han han: dang nhap lai
      localStorage.removeItem("ql-session");
      if (window.Android && window.Android.bankSet) window.Android.bankSet(false);
      location.reload();
    }
    throw e;
  }
  return session.access;
}

/* ---------- BAO TRI VA CAP NHAT ---------- */
const VERSION = window.Android && window.Android.version ? window.Android.version() : 0;
let maintenance = false;

function showGate(config) {
  const update = VERSION > 0 && config.ban_moi > VERSION;
  maintenance = !!config.bao_tri;
  q("gate").hidden = !maintenance && !update;
  if (q("gate").hidden) return;
  document.activeElement.blur();
  q("gateIcon").textContent = maintenance ? "🛠️" : "🚀";
  q("gateTitle").textContent = maintenance ? "Đang bảo trì" : "Đã có bản mới";
  q("gateText").textContent = maintenance ? config.thong_bao
    : "Bạn cần cập nhật để dùng tiếp. Tải xong hãy mở file và bấm Cài đặt. Đừng gỡ app cũ.";
  q("gateButton").textContent = maintenance ? "Thử lại" : "Cập nhật";
  q("gateButton").onclick = maintenance ? checkConfig : () => window.Android.open(config.link_tai);
}

async function checkConfig() {
  try {
    const rows = await call("/rest/v1/cau_hinh?select=bao_tri,thong_bao,ban_moi,link_tai&id=eq.1");
    if (!rows[0]) return;
    localStorage.setItem("ql-config", JSON.stringify(rows[0]));
    showGate(rows[0]);
  } catch (e) {}
}
// Mat mang: van bat cap nhat neu da biet co ban moi, nhung khong khoa vi bao tri cu
function watchConfig() {
  const saved = read("ql-config");
  if (saved) showGate({...saved, bao_tri: false});
  checkConfig();
  setInterval(checkConfig, 60000);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) checkConfig(); });
}

/* ---------- DONG BO ---------- */
const state = text => { q("cloud").textContent = text; };

function changed() {
  const m = meta();
  m.dirty = true;
  m.rev++;
  setMeta(m);
  state("⏳ Đang chờ lưu");
  clearTimeout(pushTimer);
  pushTimer = setTimeout(sync, 1200);
}

async function fetchRow() {
  const rows = await call("/rest/v1/du_lieu?select=noi_dung,cap_nhat", {token: await token()});
  return rows[0] || null;
}

function takeServer(row) {
  localStorage.setItem(DATA_KEY(), JSON.stringify(row.noi_dung));
  setMeta({base: row.cap_nhat, dirty: false, rev: 0});
}

async function push(row) {
  const rev = meta().rev;
  const body = {noi_dung: read(DATA_KEY()), cap_nhat: new Date().toISOString()};
  const out = await call("/rest/v1/du_lieu" + (row
      ? "?user_id=eq." + session.uid + "&cap_nhat=eq." + encodeURIComponent(row.cap_nhat) : ""),
    {method: row ? "PATCH" : "POST", body, token: await token(),
      headers: {Prefer: "return=representation"}});
  if (!out.length) return;   // may khac vua ghi: lan dong bo sau se hoi
  const m = meta();
  m.base = out[0].cap_nhat;
  m.dirty = m.rev !== rev;
  setMeta(m);
}

async function syncOnce() {
  try {
    const row = await fetchRow();
    const m = meta();
    const newer = row && row.cap_nhat !== m.base;
    if (newer && (!m.dirty || !confirm("Dữ liệu trên máy chủ đã được máy khác thay đổi.\n\n"
        + "OK: giữ dữ liệu trên MÁY NÀY\nHuỷ: lấy dữ liệu trên MÁY CHỦ"))) {
      takeServer(row);
      location.reload();
      return;
    }
    if (m.dirty || !row) await push(row);
    state(meta().dirty ? "⏳ Đang chờ lưu" : "☁️ Đã lưu lên máy chủ");
  } catch (e) {
    state("📴 Chưa lưu được, sẽ thử lại khi có mạng");
  }
}
// Moi lan chi chay mot lan dong bo
function sync() {
  if (maintenance) return Promise.resolve();
  if (!busy) busy = syncOnce().finally(() => busy = null);
  return busy;
}

/* ---------- NHAC LICH TREN ANDROID ---------- */
function setAlarms() {
  if (!window.Android) return;
  const now = Date.now();
  const list = data.events.map(ev => {
    let at = new Date(ev.at).getTime() - ev.before * 60000;
    const daily = ev.repeat === "daily";
    if (daily) while (at <= now) at += 86400000;
    return {at, daily, done: ev.done && !daily,
      title: ev.name, text: ev.at.slice(11) + (ev.debt || ev.loan ? " · Đến hạn trả nợ" : " · Nhắc lịch")};
  }).filter(x => !x.done && x.at > now);
  window.Android.schedule(JSON.stringify(list));
}

/* ---------- DANG NHAP ---------- */
const ERRORS = {
  invalid_credentials: "Sai tên đăng nhập hoặc mật khẩu",
  user_already_exists: "Tên đăng nhập này đã có người dùng",
  weak_password: "Mật khẩu quá yếu, hãy đặt dài hơn",
  email_not_confirmed: "Máy chủ chưa tắt 'Confirm email'",
  signup_disabled: "Máy chủ đang tắt chức năng tạo tài khoản",
  over_request_rate_limit: "Thử quá nhiều lần, chờ ít phút rồi thử lại",
  over_email_send_rate_limit: "Máy chủ chưa tắt 'Confirm email'"};
let creating = false;

function panel(id) {
  ["ask", "authPanel", "loading"].forEach(x => q(x).hidden = x !== id);
}
function openForm(isNew) {
  creating = isNew;
  q("authTitle").textContent = isNew ? "Tạo tài khoản mới" : "Đăng nhập";
  q("authGo").textContent = isNew ? "Tạo tài khoản" : "Đăng nhập";
  q("pass2").hidden = q("warn").hidden = !isNew;
  q("pass").autocomplete = isNew ? "new-password" : "current-password";
  q("authError").textContent = "";
  panel("authPanel");
}
q("haveYes").onclick = () => openForm(false);
q("haveNo").onclick = () => openForm(true);
q("authBack").onclick = () => panel("ask");
q("showPass").onchange = () => q("pass").type = q("pass2").type = q("showPass").checked ? "text" : "password";

q("fAuth").onsubmit = async e => {
  e.preventDefault();
  const name = q("user").value.trim().toLowerCase();
  const password = q("pass").value;
  const fail = text => q("authError").textContent = text;
  fail("");
  if (!/^[a-z0-9_]{3,30}$/.test(name))
    return fail("Tên đăng nhập 3-30 ký tự: chữ không dấu, số hoặc dấu _");
  if (password.length < 6) return fail("Mật khẩu cần ít nhất 6 ký tự");
  if (creating && password !== q("pass2").value) return fail("Hai lần nhập mật khẩu chưa giống nhau");
  q("authGo").disabled = true;
  try {
    const answer = await call(creating ? "/auth/v1/signup" : "/auth/v1/token?grant_type=password",
      {method: "POST", body: {email: name + DOMAIN, password}});
    if (!answer.access_token) return fail(ERRORS.email_not_confirmed);
    keep(answer, name);
    location.hash = "";
    location.reload();
  } catch (e) {
    fail(ERRORS[e.code] || (e.status ? "Máy chủ báo lỗi: " + e.message
      : "Không kết nối được, kiểm tra mạng rồi thử lại"));
  } finally { q("authGo").disabled = false; }
};

async function logout() {
  if (!confirm("Đăng xuất khỏi tài khoản " + session.name + "?")) return;
  clearTimeout(pushTimer);
  if (meta().dirty) {
    await sync();
    if (meta().dirty && !confirm("Chưa lưu được lên máy chủ. Dữ liệu vẫn nằm trên máy này. Vẫn đăng xuất?")) return;
  }
  if (window.Android) window.Android.schedule("[]");
  if (window.Android && window.Android.bankSet) window.Android.bankSet(false);
  localStorage.removeItem("ql-session");
  location.hash = "";
  location.reload();
}

/* ---------- KHOI DONG ---------- */
async function start() {
  watchConfig();
  q("logout").onclick = q("loadOut").onclick = logout;
  if (!session) {
    document.body.classList.add("locked");
    q("auth").hidden = false;
    return;
  }
  q("who").textContent = session.name;
  if (!localStorage.getItem(DATA_KEY())) {   // may moi: tai du lieu truoc
    document.body.classList.add("locked");
    q("auth").hidden = false;
    panel("loading");
    q("retry").hidden = true;
    q("retry").onclick = () => location.reload();
    try {
      const row = await fetchRow();
      if (row) { takeServer(row); location.reload(); return; }
    } catch (e) {
      q("loadText").textContent = "Không tải được dữ liệu. Kiểm tra mạng rồi thử lại.";
      q("retry").hidden = false;
      return;
    }
    document.body.classList.remove("locked");
    q("auth").hidden = true;
  }
  startApp();
  sync().then(startGoals);
  setInterval(() => { if (meta().dirty) sync(); }, 20000);
  window.addEventListener("online", sync);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && !/INPUT|SELECT/.test(document.activeElement.tagName)) sync();
  });
}

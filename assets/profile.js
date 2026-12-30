"use strict";
/* Ho so nguoi dung (ten hien thi, anh dai dien, mat khau) va khoi phuc sau khi xoa tien */

const profile = () => data.profile || (data.profile = {name: "", avatar: ""});
const displayName = () => (data.profile && data.profile.name) || session.name;

function paintAvatar(node) {
  const img = data.profile && data.profile.avatar;
  node.style.backgroundImage = img ? "url(" + img + ")" : "";
  node.textContent = img ? "" : [...displayName().trim()][0].toUpperCase();
}
function renderProfile() {
  if (!session) return;
  $("who").textContent = displayName();
  paintAvatar($("miniAvatar"));
  paintAvatar($("bigAvatar"));
  $("loginName").textContent = "Tên đăng nhập: " + session.name;
  $("avatarRemove").hidden = !(data.profile && data.profile.avatar);
  if (document.activeElement !== $("fullName")) $("fullName").value = displayName();
  $("restoreMoney").disabled = !data.backup;
}

// Cat anh thanh hinh vuong nho de dong bo cung du lieu
function chooseAvatar() {
  const file = $("pickAvatar").files[0];
  if (!file) return;
  const img = new Image();
  img.onload = () => {
    const side = Math.min(img.width, img.height);
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    c.getContext("2d").drawImage(img, (img.width - side) / 2, (img.height - side) / 2,
      side, side, 0, 0, 256, 256);
    profile().avatar = c.toDataURL("image/jpeg", 0.8);
    URL.revokeObjectURL(img.src);
    save();
    toast("Đã đổi ảnh đại diện");
  };
  img.onerror = () => alert("Không mở được ảnh này, hãy chọn ảnh JPG hoặc PNG");
  img.src = URL.createObjectURL(file);
}

async function changePassword(e) {
  e.preventDefault();
  const old = $("oldPass").value, next = $("newPass").value;
  const say = text => $("passNote").textContent = text;
  say("");
  if (!old) return say("Hãy nhập mật khẩu hiện tại");
  if (next.length < 6) return say("Mật khẩu mới cần ít nhất 6 ký tự");
  if (next !== $("newPass2").value) return say("Hai lần nhập mật khẩu mới chưa giống nhau");
  if (next === old) return say("Mật khẩu mới phải khác mật khẩu cũ");
  $("passSave").disabled = true;
  try {
    // Dang nhap lai bang mat khau cu de chac chan dung nguoi
    keep(await call("/auth/v1/token?grant_type=password",
      {method: "POST", body: {email: session.name + DOMAIN, password: old}}), session.name);
    await call("/auth/v1/user", {method: "PUT", token: session.access,
      body: {password: next, current_password: old}});
    e.target.reset();
    toast("Đã đổi mật khẩu 🔒");
  } catch (err) {
    say(err.code === "invalid_credentials" ? "Mật khẩu hiện tại chưa đúng"
      : ERRORS[err.code] || (err.status ? "Máy chủ báo lỗi: " + err.message
        : "Không kết nối được, hãy thử lại khi có mạng"));
  } finally { $("passSave").disabled = false; }
}

/* ---------- SAO LUU VA KHOI PHUC TIEN ---------- */
function backupMoney() {
  const empty = !data.history.length && totalMoney() === 0;
  if (empty) return;   // khong ghi de ban sao luu bang du lieu rong
  data.backup = JSON.parse(JSON.stringify({at: today(), day: data.day, free: data.free,
    saving: data.saving, salary: data.salary, salaryMonth: data.salaryMonth,
    history: data.history,
    funds: data.funds.map(f => ({id: f.id, balance: f.balance, reserve: f.reserve,
      filled: f.filled, key: f.key})),
    debts: data.debts.map(d => ({id: d.id, balance: d.balance}))}));
}
function restoreMoney() {
  const b = data.backup;
  if (!b) return;
  if (!confirm("Khôi phục tiền và lịch sử như trước lần xoá ngày " + vnDate(b.at)
    + "?\n\nNhững gì bạn nhập sau khi xoá sẽ bị thay thế.")) return;
  Object.assign(data, {free: b.free, saving: b.saving, salary: b.salary,
    salaryMonth: b.salaryMonth, history: b.history, day: b.day});
  data.funds.forEach(f => Object.assign(f, {balance: 0, reserve: 0, filled: 0, key: ""},
    b.funds.find(x => x.id === f.id)));
  data.debts.forEach(d => d.balance = (b.debts.find(x => x.id === d.id) || {balance: 0}).balance);
  // Quy da bi xoa sau do: tien chuyen ve Chua chia
  b.funds.filter(x => !findFund(x.id)).forEach(x => data.free += x.balance + x.reserve);
  b.debts.filter(x => !findDebt(x.id)).forEach(x => data.free += x.balance);
  delete data.backup;
  roll();
  save();
  toast("Đã khôi phục ♻️");
}

function setupProfile() {
  $("restoreMoney").onclick = restoreMoney;
  $("avatarChange").onclick = () => { $("pickAvatar").value = ""; $("pickAvatar").click(); };
  $("pickAvatar").onchange = chooseAvatar;
  $("avatarRemove").onclick = () => { profile().avatar = ""; save(); };
  $("fName").onsubmit = e => {
    e.preventDefault();
    const name = $("fullName").value.trim();
    if (!name) return alert("Hãy nhập tên hiển thị");
    profile().name = name;
    $("fullName").blur();
    save();
    toast("Đã đổi tên");
  };
  $("fPass").onsubmit = changePassword;
}

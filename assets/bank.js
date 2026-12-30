"use strict";
// Giao dich doc tu thong bao Techcombank: luon hoi truoc khi ghi vao quy
const bankOk = () => !!(window.Android && window.Android.bankStatus);
let bankShown = "";

function parseBank(item) {
  const m = item.title.match(/^\s*([+-])\s*VND\s*([\d.,]+)/);
  if (!m) return null;
  return {id: item.id, income: m[1] === "+", amount: parseMoney(m[2]),
    note: item.note.replace(/\.?\s*Ma tham chieu.*$/i, "").trim() || "Giao dịch ngân hàng"};
}

function finishBank(t) {
  data.bankSeen = (data.bankSeen || []).concat(t.id).slice(-200);
  window.Android.bankDone(t.id);
}

function bankCard(t) {
  const box = el("div", undefined, "card");
  box.append(
    el("b", (t.income ? "💰 Nhận +" : "💸 Chuyển -") + money(t.amount),
      "amount " + (t.income ? "green" : "red")),
    el("div", t.note));
  const skip = button("Bỏ qua (chuyển giữa tài khoản của tôi)", () => {
    if (!confirm("Bỏ qua, không ghi khoản " + money(t.amount) + " này?")) return;
    finishBank(t);
    save();
    renderBank();
  }, "del");

  if (t.income) {
    box.append(button("Chia vào quỹ", () => {
      finishBank(t);
      addIncome(t.amount, "Ngân hàng: " + t.note);
      save();
      renderBank();
      toast("Đã chia " + money(t.amount) + " vào quỹ 💸");
    }), skip);
    return box;
  }

  const what = el("input");
  what.placeholder = "Cho việc gì? Ví dụ ăn trưa";
  const pick = el("select");
  pick.append(...[{id: "", name: "— Chọn quỹ —"}, ...data.funds,
    {id: 0, name: "Chưa chia"}, {id: -1, name: "Tiết kiệm"}].map(f => {
      const o = el("option", f.name);
      o.value = f.id;
      return o;
    }));
  what.oninput = () => { const f = guessFund(what.value); if (f) pick.value = f.id; };
  box.append(what, pick, button("Ghi khoản chi", () => {
    if (pick.value === "") return alert("Hãy chọn quỹ cho khoản này");
    roll();
    const id = Number(pick.value);
    const f = findFund(id);
    const balance = id === -1 ? data.saving : f ? f.balance : data.free;
    if (t.amount > balance && !confirm("Khoản này làm quỹ bị âm. Vẫn ghi?")) return;
    const note = what.value.trim();
    changeBalance(id, -t.amount);
    if (f && note) learn(note, id);
    const name = id === -1 ? "Tiết kiệm" : f ? f.name : "Chưa chia";
    finishBank(t);
    data.history.push({type: "out", amount: t.amount, fund: id,
      note: name + ": " + (note || t.note), date: today()});
    save();
    renderBank();
    toast("Đã ghi vào quỹ " + name + " ✅");
  }), skip);
  return box;
}

function renderBank() {
  if (!bankOk()) return;
  const status = window.Android.bankStatus();
  const seen = data.bankSeen || [];
  const list = JSON.parse(window.Android.bankList())
    .filter(x => !seen.includes(x.id)).map(parseBank).filter(Boolean);
  // Chi ve lai khi co thay doi, de khong mat chu dang go
  const sign = JSON.stringify([status, list, data.funds.map(f => [f.id, f.name])]);
  if (sign === bankShown) return;
  bankShown = sign;

  q("bankEntry").hidden = false;
  q("subBank").textContent = list.length ? list.length + " giao dịch chờ ghi"
    : status === 2 ? "Đang theo dõi Techcombank" : status === 1 ? "Chưa cấp quyền" : "Đang tắt";
  q("bankState").textContent = status === 2 ? "✅ Đang theo dõi. Có tiền vào hay ra, app sẽ hỏi bạn."
    : status === 1 ? "⚠️ Đã bật nhưng chưa có quyền đọc thông báo." : "Đang tắt.";
  q("bankToggle").textContent = status ? "Tắt theo dõi" : "Bật theo dõi";
  q("bankToggle").className = status ? "del" : "";
  q("bankToggle").onclick = () => {
    if (status && list.length && !confirm("Tắt sẽ xoá " + list.length + " giao dịch đang chờ. Tắt?")) return;
    window.Android.bankSet(!status);
    renderBank();
  };
  q("bankSetup").hidden = status !== 1;
  q("bankGrant").onclick = () => window.Android.bankSettings(false);
  q("bankInfo").onclick = () => window.Android.bankSettings(true);

  q("bankList").replaceChildren(...list.map(bankCard));
  ["bankHome", "bankChi"].forEach(id => q(id).replaceChildren(...(list.length
    ? [button("🏦 " + list.length + " giao dịch ngân hàng đang chờ ghi",
        () => location.hash = "nganhang")] : [])));
}

function startBank() {
  renderBank();
  setInterval(renderBank, 2000);
}

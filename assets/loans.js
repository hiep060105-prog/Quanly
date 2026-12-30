"use strict";
/* Khoan vay do nguoi dung tu ke khai: tinh lai, lich tra, nhac han, bieu do */

// Lai suat thang suy ra tu: so tien vay P, gop M moi thang, n thang (du no giam dan)
function loanRate(P, M, n) {
  if (M * n <= P) return 0;
  let low = 0, high = 1;
  for (let i = 0; i < 100; i++) {
    const r = (low + high) / 2;
    const pay = P * r / (1 - Math.pow(1 + r, -n));
    if (pay > M) high = r; else low = r;
  }
  return (low + high) / 2;
}
// Bang tung ky: lai, goc, du no con lai
function loanPlan(l) {
  const r = loanRate(l.amount, l.monthly, l.term);
  let left = l.amount;
  const rows = [];
  for (let i = 1; i <= l.term; i++) {
    const interest = Math.round(left * r);
    const principal = i === l.term ? left : Math.min(left, Math.max(0, l.monthly - interest));
    left -= principal;
    rows.push({i, principal, interest: r ? Math.max(0, l.monthly - principal) : 0, left});
  }
  return {r, rows};
}
function loanInfo(l) {
  const plan = loanPlan(l);
  const total = Math.max(l.amount, l.monthly * l.term);
  const interest = total - l.amount;
  const done = plan.rows.slice(0, l.paid);
  const paidInterest = sum(done, x => x.interest);
  return {...plan, total, interest, paidInterest,
    paid: Math.min(total, l.monthly * l.paid),
    remain: Math.max(0, total - l.monthly * l.paid),
    debt: l.paid >= l.term ? 0 : l.paid ? plan.rows[l.paid - 1].left : l.amount,
    year: plan.r * 12 * 100,
    flat: interest / l.amount / (l.term / 12) * 100};
}
const pct = n => n.toLocaleString("vi-VN", {maximumFractionDigits: 1}) + "%";
const findLoan = id => data.loans.find(l => l.id === id);
// Ngay den han cua ky thu i (tinh tu ky ke tiep)
function dueOf(l, i) {
  let date = l.nextDue;
  for (let k = l.paid + 1; k < i; k++) date = monthAfter(date, l.day);
  for (let k = i; k <= l.paid; k++) {
    const [y, m] = date.split("-").map(Number);
    date = dayText(new Date(y, m - 2, Math.min(l.day, new Date(y, m - 1, 0).getDate()), 12));
  }
  return date;
}

function loanSchedule(l) {
  data.events = data.events.filter(ev => ev.loan !== l.id);
  if (l.paid < l.term)
    data.events.push({loan: l.id, name: "Trả góp: " + l.name, at: l.nextDue + "T" + l.time,
      before: l.before, done: false, told: false});
}

/* ---------- THEM / SUA ---------- */
let editingLoan = 0;
function openLoanForm(l) {
  editingLoan = l ? l.id : 0;
  $("fLoan").reset();
  $("loanDue").value = l ? l.nextDue : today();
  $("loanTime").value = l ? l.time : "08:00";
  $("loanBefore").value = l ? l.before : 1440;
  if (l) {
    $("loanName").value = l.name;
    $("loanAmount").value = l.amount.toLocaleString("vi-VN");
    $("loanTerm").value = l.term;
    $("loanMonthly").value = l.monthly.toLocaleString("vi-VN");
    $("loanPaid").value = l.paid;
  }
  $("loanSave").textContent = l ? "Lưu thay đổi" : "Thêm khoản vay";
  previewLoan();
  location.hash = "themvay";
}
function readLoan() {
  return {name: $("loanName").value.trim(), amount: readAmount($("loanAmount").value),
    term: Number($("loanTerm").value), monthly: readAmount($("loanMonthly").value),
    paid: Number($("loanPaid").value || 0), nextDue: $("loanDue").value,
    time: $("loanTime").value || "08:00", before: Number($("loanBefore").value)};
}
function loanError(l) {
  if (!l.name) return "Hãy nhập bên cho vay";
  if (!(l.amount > 0)) return "Hãy nhập số tiền vay";
  if (!(Number.isInteger(l.term) && l.term >= 1 && l.term <= 360)) return "Kỳ hạn từ 1 đến 360 tháng";
  if (!(l.monthly > 0)) return "Hãy nhập số tiền trả hằng tháng";
  if (l.monthly * l.term < l.amount)
    return "Trả " + money(l.monthly) + " × " + l.term + " tháng chưa đủ số tiền vay";
  if (!(Number.isInteger(l.paid) && l.paid >= 0 && l.paid <= l.term)) return "Số kỳ đã trả chưa đúng";
  if (!l.nextDue) return "Hãy chọn ngày trả kỳ tới";
  return "";
}
function previewLoan() {
  const l = readLoan();
  if (loanError({...l, name: "x", nextDue: "x", paid: 0})) return $("loanPreview").textContent = "";
  const x = loanInfo({...l, paid: 0});
  $("loanPreview").textContent = "Tổng phải trả " + money(x.total) + " · tiền lãi " + money(x.interest)
    + " · lãi ước tính " + pct(x.year) + "/năm";
}

/* ---------- TRA VA HOAN TAC ---------- */
function payLoan(l, amount, source) {
  if (!(amount > 0)) return alert("Số tiền chưa đúng");
  const fund = source === "x" ? null : Number(source);
  if (fund !== null) {
    const f = findFund(fund);
    const balance = fund === -1 ? data.saving : f ? f.balance : data.free;
    if (amount > balance && !confirm("Khoản này làm quỹ bị âm. Vẫn ghi?")) return;
  }
  if (!confirm("Ghi đã trả kỳ " + (l.paid + 1) + ": " + money(amount) + "?")) return;
  if (fund !== null) changeBalance(fund, -amount);
  data.history.push({type: "debt", amount, loan: l.id, fund, prevDue: l.nextDue,
    note: "Trả góp " + l.name + " (kỳ " + (l.paid + 1) + "/" + l.term + ")", date: today()});
  l.paid++;
  l.nextDue = monthAfter(l.nextDue, l.day);
  loanSchedule(l);
  $("alert").hidden = true;
  save();
  toast(l.paid >= l.term ? "🎉 Bạn đã trả xong khoản này" : "Đã ghi kỳ " + l.paid + " ✅");
}
function undoLoanPayment(h) {
  if (h.fund !== null) changeBalance(h.fund, h.amount);
  const l = findLoan(h.loan);
  if (l && l.paid > 0) {
    l.paid--;
    l.nextDue = h.prevDue;
    loanSchedule(l);
  }
}
function deleteLoan(l) {
  if (!confirm("Xoá khoản vay " + l.name + "? Lịch nhắc của khoản này cũng bị xoá.")) return;
  data.loans = data.loans.filter(x => x !== l);
  data.events = data.events.filter(ev => ev.loan !== l.id);
  location.hash = "vay";
  save();
}

/* ---------- VE ---------- */
function donut(parts, center) {
  const box = el("div", undefined, "donutbox");
  const ring = el("div", undefined, "ring");
  const all = sum(parts, x => x[1]);
  let at = 0;
  if (all) ring.style.background = "conic-gradient(" + parts.map(x => {
    const from = at;
    at += x[1] * 100 / all;
    return x[2] + " " + from + "% " + at + "%";
  }).join(",") + ")";
  ring.append(el("span", center));
  const legend = el("div", undefined, "legend");
  legend.append(...parts.map(x => {
    const row = el("div", undefined, "item");
    const dot = el("i");
    dot.style.background = x[2];
    row.append(dot, x[0], el("br"), el("b", money(x[1])));
    return row;
  }));
  box.append(ring, legend);
  return box;
}
// Cot chong: moi cot la [nhan, [[gia tri, mau]]]
function bars(cols) {
  const chart = el("div", undefined, "chart");
  const top = Math.max(1, ...cols.map(c => sum(c[1], p => p[0])));
  cols.forEach(c => {
    const col = el("div");
    c[1].forEach((p, k) => {
      const b = el("i");
      b.style.cssText = "height:" + p[0] * 100 / top + "px;background:" + p[1]
        + (k ? ";border-radius:0" : "");
      col.append(b);
    });
    col.append(el("span", c[0]));
    chart.append(col);
  });
  return chart;
}
function card(heading, ...nodes) {
  const box = el("div", undefined, "card");
  if (heading) box.append(el("h3", heading));
  box.append(...nodes);
  return box;
}
const row2 = (a, b) => line(el("span", a), el("b", b));
function entry(icon, text, note, action) {
  const b = button("", action, "entry");
  const span = el("span", text);
  span.append(el("small", note));
  b.append(el("i", icon), span);
  return b;
}

function loanList() {
  const open = data.loans.filter(l => l.paid < l.term);
  const infos = data.loans.map(loanInfo);
  const hero = el("div", undefined, "hero");
  hero.append(el("span", "Còn phải trả"), el("b", money(sum(infos, x => x.remain)), "big"),
    el("span", open.length + " khoản đang vay · mỗi tháng " + money(sum(open, l => l.monthly))));
  const nodes = [hero, button("➕ Thêm khoản vay", () => openLoanForm())];
  data.loans.forEach(l => {
    const x = loanInfo(l);
    const note = l.paid >= l.term ? "✅ Đã trả xong"
      : (today() >= l.nextDue ? "🔔 Đến hạn " : "Kỳ tới ") + vnDate(l.nextDue)
        + " · " + l.paid + "/" + l.term + " kỳ";
    const b = entry("🏛️", l.name, note, () => location.hash = "v-" + l.id);
    if (today() >= l.nextDue && l.paid < l.term) b.classList.add("debtdue");
    nodes.push(b);
  });
  if (!data.loans.length) nodes.push(el("div", "Chưa có khoản vay nào", "empty"));
  if (data.loans.length > 0)
    nodes.push(entry("📊", "Biểu đồ tổng", "So sánh các khoản vay", () => location.hash = "vtong"));
  return nodes;
}

function loanDetail(l) {
  const x = loanInfo(l);
  const top = card(l.name,
    row2("Số tiền vay", money(l.amount)),
    row2("Trả hằng tháng", money(l.monthly)),
    row2("Đã trả", l.paid + "/" + l.term + " kỳ · " + money(x.paid)),
    bar("v" + l.id, l.paid * 100 / l.term),
    row2("Còn phải trả", money(x.remain)));
  const rate = card("Lãi",
    row2("Tổng tiền lãi", money(x.interest)),
    row2("Tổng gốc + lãi", money(x.total)),
    row2("Lãi theo dư nợ giảm dần", pct(x.year) + "/năm"),
    row2("Quy ra lãi phẳng", pct(x.flat) + "/năm"),
    el("small", "Ước tính từ số bạn nhập, giả sử trả đều hằng tháng, chưa gồm phí. Hợp đồng vay mới là số chính xác."));
  const nodes = [top];
  if (l.paid < l.term) {
    const amount = el("input");
    amount.inputMode = "numeric";
    amount.value = l.monthly.toLocaleString("vi-VN");
    const source = el("select");
    source.append(...[{id: 0, name: "Trừ từ Chưa chia"},
      ...data.funds.map(f => ({id: f.id, name: "Trừ từ quỹ " + f.name})),
      {id: -1, name: "Trừ từ Tiết kiệm"}, {id: "x", name: "Không trừ vào quỹ"}].map(o => {
        const node = el("option", o.name);
        node.value = o.id;
        return node;
      }));
    nodes.push(card("Kỳ " + (l.paid + 1) + " · hạn " + vnDate(l.nextDue), amount, source,
      button("✅ Đã trả kỳ này", () => payLoan(l, readAmount(amount.value), source.value))));
  }
  nodes.push(rate,
    entry("📊", "Biểu đồ", "Gốc, lãi và dư nợ", () => location.hash = "vbd-" + l.id),
    entry("🗓️", "Lịch trả từng kỳ", "Gốc và lãi mỗi tháng", () => {
      loanPage = Math.floor(Math.min(l.paid, l.term - 1) / 12);
      location.hash = "vlt-" + l.id;
    }));
  const actions = el("div", undefined, "buttons");
  actions.append(button("✏️ Sửa", () => openLoanForm(l)), button("🗑️ Xoá", () => deleteLoan(l), "del"));
  nodes.push(actions);
  return nodes;
}

function loanCharts(l) {
  const x = loanInfo(l);
  // Du no: toi da 12 cot
  const step = Math.max(1, Math.ceil(l.term / 12));
  const debt = x.rows.filter(row => row.i % step === 0 || row.i === l.term);
  const years = [];
  x.rows.forEach(row => {
    const y = Math.floor((row.i - 1) / 12);
    years[y] = years[y] || [0, 0];
    years[y][0] += row.interest;
    years[y][1] += row.principal;
  });
  return [
    card("Gốc và lãi", donut([["Tiền gốc", l.amount, "#5b4ee6"], ["Tiền lãi", x.interest, "#f08c00"]],
      x.total ? Math.round(x.interest * 100 / x.total) + "% là lãi" : "")),
    card("Tiến độ", donut([["Đã trả", x.paid, "#12976a"], ["Còn phải trả", x.remain, "#e5484d"]],
      Math.round(l.paid * 100 / l.term) + "%")),
    card("Dư nợ gốc giảm dần", bars(debt.map(row => ["K" + row.i, [[row.left, "#5b4ee6"]]])),
      el("small", "Nợ gốc còn lại sau mỗi kỳ (K)")),
    card(years.length > 1 ? "Lãi và gốc theo từng năm" : "Lãi và gốc trong kỳ vay",
      bars(years.slice(0, 30).map((y, i) => [years.length > 1 ? "N" + (i + 1) : "Cả kỳ",
        [[y[0], "#f08c00"], [y[1], "#5b4ee6"]]])), el("small", "Cam là lãi, tím là gốc"))];
}

let loanPage = 0;
function loanTable(l) {
  const x = loanInfo(l);
  const pages = Math.ceil(l.term / 12);
  loanPage = Math.max(0, Math.min(loanPage, pages - 1));
  const nav = line(button("‹", () => { loanPage--; renderLoans(true); }),
    el("b", "Năm " + (loanPage + 1) + "/" + pages), button("›", () => { loanPage++; renderLoans(true); }));
  const list = card("", nav);
  x.rows.slice(loanPage * 12, loanPage * 12 + 12).forEach(row => {
    const info = el("div");
    info.append(el("b", (row.i <= l.paid ? "✅ " : "") + "Kỳ " + row.i + " · " + vnDate(dueOf(l, row.i))),
      el("div", "Gốc " + money(row.principal) + " · lãi " + money(row.interest)),
      el("small", "Dư nợ còn " + money(row.left)));
    info.className = "item";
    list.append(info);
  });
  return [list];
}

function loanTotals() {
  const colors = ["#5b4ee6", "#13b5a6", "#f08c00", "#e64980", "#1c7ed6", "#74b816"];
  const infos = data.loans.map(l => ({l, x: loanInfo(l)}));
  const remain = sum(infos, a => a.x.remain);
  return [
    card("Còn phải trả theo bên vay", donut(infos.filter(a => a.x.remain)
      .map((a, i) => [a.l.name, a.x.remain, colors[i % colors.length]]), remain ? "Còn nợ" : "Hết nợ")),
    card("Toàn bộ gốc và lãi", donut([["Tiền gốc", sum(data.loans, l => l.amount), "#5b4ee6"],
      ["Tiền lãi", sum(infos, a => a.x.interest), "#f08c00"]], "Tổng"))];
}

let loanShown = "";
function renderLoans(force) {
  if (!data.loans) data.loans = [];
  $("subLoan").textContent = data.loans.length
    ? "Còn phải trả " + money(sum(data.loans, l => loanInfo(l).remain)) : "Tính lãi và nhắc ngày trả";
  const m = location.hash.match(/^#(vay|vtong|v|vbd|vlt)(?:-(\d+))?$/);
  if (!m) { loanShown = ""; return; }
  // Chi ve lai khi co thay doi, de khong mat so dang go
  const sign = JSON.stringify([location.hash, data.loans, data.funds.map(f => [f.id, f.name]), today()]);
  if (!force && sign === loanShown) return;
  loanShown = sign;
  if (m[1] === "vay") return $("loanList").replaceChildren(...loanList());
  if (m[1] === "vtong") return $("loanView").replaceChildren(...loanTotals());
  const l = findLoan(Number(m[2]));
  if (!l) { location.hash = "vay"; return; }
  const draw = {v: loanDetail, vbd: loanCharts, vlt: loanTable}[m[1]];
  $("loanView").replaceChildren(...draw(l));
}

function setupLoans() {
  ["loanAmount", "loanTerm", "loanMonthly"].forEach(id => $(id).addEventListener("input", previewLoan));
  $("fLoan").onsubmit = e => {
    e.preventDefault();
    const l = readLoan();
    const error = loanError(l);
    if (error) return alert(error);
    if (loanRate(l.amount, l.monthly, l.term) > 0.08
      && !confirm("Lãi tính ra rất cao (trên 96%/năm). Bạn đã nhập đúng số chưa?")) return;
    const old = findLoan(editingLoan);
    const loan = old || {id: data.next++};
    const sameDue = old && old.nextDue === l.nextDue;
    Object.assign(loan, l, {day: sameDue ? old.day : Number(l.nextDue.slice(8))});
    if (!old) data.loans.push(loan);
    loanSchedule(loan);
    editingLoan = 0;
    save();
    location.hash = "v-" + loan.id;
    toast(old ? "Đã lưu" : "Đã thêm khoản vay và lịch nhắc 🏛️");
  };
}

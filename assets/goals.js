"use strict";
/* Muc tieu trong ngay: mo app lan dau trong ngay phai nhap, viec chua xong tu chuyen sang hom sau */

let newGoals = [], goalsReady = false;
const goals = () => data.goals || (data.goals = []);
const needGoals = () => data.goalDay !== today();

// Sang ngay moi: bo viec da xong, viec con lai tinh cho hom nay
function carryGoals() {
  const now = today();
  if (!goals().some(g => g.day < now)) return false;
  data.goals = goals().filter(g => g.day >= now || !g.done);
  data.goals.forEach(g => { if (g.day < now) Object.assign(g, {day: now, carried: true}); });
  return true;
}
const addGoal = text => goals().push({id: data.next++, text, done: false, day: today()});

function drawGate() {
  $("goalOld").hidden = !goals().length;
  $("goalOldList").replaceChildren(...goals().map(g => el("div", "↪️ " + g.text, "item")));
  $("goalNew").replaceChildren(...newGoals.map((text, i) => {
    const row = line(el("span", "🎯 " + text),
      button("✕", () => { newGoals.splice(i, 1); drawGate(); }, "del"));
    row.classList.add("item");
    return row;
  }));
}
// Goi sau khi da dong bo, de may khac nhap roi thi khong hoi lai
function goalCheck() {
  if (!goalsReady) return;
  if (carryGoals()) save();
  const show = needGoals();
  if (show === !$("goalGate").hidden) return;
  $("goalGate").hidden = !show;
  document.body.classList.toggle("asking", show);
  if (show) { newGoals = []; $("goalText").value = ""; document.activeElement.blur(); drawGate(); }
}
function takeTyped() {
  const text = $("goalText").value.trim();
  if (text) newGoals.push(text);
  $("goalText").value = "";
  drawGate();
  return text;
}

function renderGoals() {
  const list = goals().filter(g => g.day === today());
  const done = list.filter(g => g.done).length;
  $("subGoal").textContent = !list.length ? "Chưa có mục tiêu"
    : done === list.length ? "Đã xong cả " + done + " mục tiêu 🎉" : "Xong " + done + "/" + list.length;
  $("goalList").replaceChildren(...list.map(g => {
    const label = el("label", undefined, "check");
    const box = el("input");
    box.type = "checkbox";
    box.checked = g.done;
    box.onchange = () => { g.done = box.checked; save(); };
    const text = el("span", g.text, g.done ? "done" : "");
    if (g.carried && !g.done) text.append(el("small", " · từ hôm trước"));
    label.append(box, text);
    const row = line(label,
      button("✏️", () => {
        const next = prompt("Sửa mục tiêu", g.text);
        if (next && next.trim()) { g.text = next.trim().slice(0, 120); save(); }
      }),
      button("✕", () => {
        if (confirm("Xoá mục tiêu này?")) { data.goals = goals().filter(x => x !== g); save(); }
      }, "del"));
    row.classList.add("item");
    return row;
  }));
  if (!list.length) $("goalList").append(el("div", "🎯 Chưa có mục tiêu nào", "empty"));
}

function startGoals() {
  goalsReady = true;
  goalCheck();
}
function setupGoals() {
  $("fGoalGate").onsubmit = e => { e.preventDefault(); takeTyped(); $("goalText").focus(); };
  $("goalEnter").onclick = () => {
    takeTyped();
    if (!newGoals.length) return toast("Hãy nhập ít nhất 1 mục tiêu");
    newGoals.forEach(addGoal);
    data.goalDay = today();
    save();
    goalCheck();
  };
  $("fGoal").onsubmit = e => {
    e.preventDefault();
    const text = $("goalAdd").value.trim();
    if (!text) return;
    addGoal(text);
    e.target.reset();
    save();
  };
  setInterval(goalCheck, 30000);
  document.addEventListener("visibilitychange", () => {
    if (!document.hidden && goalsReady) sync().then(goalCheck);
  });
}

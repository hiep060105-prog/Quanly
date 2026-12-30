"use strict";
/* Chia se so: CHI XEM, chu so tu chon phan. Du lieu cua nguoi khac chi de hien thi, khong bao gio luu. */

const PARTS = {chitieu: "Chi tiêu", vay: "Khoản vay", lich: "Lịch nhắc"};
let shares = [];            // cac loi moi lien quan den toi
let viewed = null;          // {id, book} so dang xem

async function api(path, method, body, headers) {
  return call(path, {method, body, headers, token: await token()});
}
async function loadShares() {
  try {
    shares = await api("/rest/v1/chia_se?select=*&order=tao_luc");
    drawShares();
  } catch (e) {
    $("shareNote").textContent = "Cần có mạng để xem phần chia sẻ.";
  }
}
const partNames = list => (list || []).map(p => PARTS[p]).filter(Boolean).join(", ");
const match = s => "owner_id=eq." + s.owner_id + "&viewer_id=eq." + s.viewer_id;

async function act(work, done) {
  try {
    await work();
    if (done) toast(done);
    await loadShares();
  } catch (e) {
    alert(e.status ? "Máy chủ báo lỗi: " + e.message : "Cần có mạng, hãy thử lại");
  }
}
const accept = s => act(() => api("/rest/v1/chia_se?" + match(s), "PATCH", {trang_thai: "dong_y"}), "Đã đồng ý");
function remove(s, question, done) {
  if (confirm(question)) act(() => api("/rest/v1/chia_se?" + match(s), "DELETE"), done);
}

function drawShares() {
  if (!session) return;
  const mine = shares.filter(s => s.owner_id === session.uid);
  const theirs = shares.filter(s => s.viewer_id === session.uid);
  const waiting = theirs.filter(s => s.trang_thai === "cho");
  $("subShare").textContent = waiting.length ? waiting.length + " lời mời đang chờ bạn"
    : mine.length ? mine.length + " người được xem sổ của bạn" : "Cho người khác xem sổ của bạn";
  $("shareHome").replaceChildren(...(waiting.length
    ? [button("🤝 " + waiting.length + " lời mời xem sổ đang chờ", () => location.hash = "chiase")] : []));
  $("shareNote").textContent = "";

  const invited = theirs.map(s => {
    const box = card("", el("b", "📖 Sổ của " + s.owner_name, "amount"),
      el("small", "Được xem: " + partNames(s.phan)));
    box.append(s.trang_thai === "cho"
      ? button("Đồng ý xem", () => accept(s))
      : button("Mở sổ", () => location.hash = "xem-" + s.owner_id),
      button(s.trang_thai === "cho" ? "Từ chối" : "Rời khỏi", () =>
        remove(s, "Bỏ lời mời của " + s.owner_name + "?", "Đã bỏ"), "del"));
    return box;
  });
  $("sharedWithMe").replaceChildren(...invited);

  const viewers = mine.map(s => {
    const box = card("", el("b", "👤 " + s.viewer_name, "amount"),
      el("small", (s.trang_thai === "cho" ? "Chờ đồng ý · " : "Đang xem · ") + partNames(s.phan)));
    const actions = el("div", undefined, "buttons");
    actions.append(button("✏️ Đổi phần", () => {
      $("inviteName").value = s.viewer_name;
      Object.keys(PARTS).forEach(p => $("part-" + p).checked = s.phan.includes(p));
      $("inviteName").scrollIntoView({behavior: "smooth", block: "center"});
      toast("Chọn lại phần rồi bấm Mời");
    }), button("Gỡ quyền", () => remove(s, "Không cho " + s.viewer_name + " xem nữa?", "Đã gỡ quyền"), "del"));
    box.append(actions);
    return box;
  });
  $("myViewers").replaceChildren(...viewers);
  if (!viewers.length) $("myViewers").append(el("div", "Chưa chia sẻ cho ai", "empty"));
}

async function invite(e) {
  e.preventDefault();
  const name = $("inviteName").value.trim().toLowerCase();
  const parts = Object.keys(PARTS).filter(p => $("part-" + p).checked);
  if (!name) return alert("Hãy nhập tên đăng nhập của người muốn mời");
  if (!parts.length) return alert("Hãy chọn ít nhất một phần để chia sẻ");
  if (!confirm("Cho tài khoản \"" + name + "\" XEM: " + partNames(parts)
    + "?\nHãy chắc đúng tên, vì họ sẽ thấy số tiền của bạn.")) return;
  $("inviteSend").disabled = true;
  try {
    await api("/rest/v1/rpc/moi_xem", "POST", {ten: name, chon: parts});
    e.target.reset();
    toast("Đã gửi, chờ " + name + " đồng ý");
    await loadShares();
  } catch (err) {
    alert(/khong_tim_thay/.test(err.message) ? "Không có tài khoản tên \"" + name + "\""
      : /tu_moi/.test(err.message) ? "Đây là tài khoản của chính bạn"
      : err.status ? "Máy chủ báo lỗi: " + err.message : "Cần có mạng, hãy thử lại");
  } finally { $("inviteSend").disabled = false; }
}

/* ---------- XEM SO CUA NGUOI KHAC ---------- */
// Du lieu nguoi khac: ep kieu het, chi dua vao man hinh bang textContent
const num = v => Number.isFinite(Number(v)) ? Number(v) : 0;
const arr = v => Array.isArray(v) ? v.filter(x => x && typeof x === "object") : [];
const str = v => String(v === undefined || v === null ? "" : v).slice(0, 200);
const day = v => str(v).slice(0, 10).split("-").reverse().join("/");

async function openBook(id) {
  if (viewed && viewed.id === id) return drawBook();
  viewed = null;
  $("bookView").replaceChildren(el("div", "Đang tải...", "empty"));
  try {
    const book = await api("/rest/v1/rpc/xem_so", "POST", {chu: id});
    if (location.hash.indexOf("#xem-" + id) !== 0) return;
    if (!book) return $("bookView").replaceChildren(el("div", "Bạn không còn quyền xem sổ này", "empty"));
    viewed = {id, book};
    drawBook();
  } catch (e) {
    $("bookView").replaceChildren(el("div", "Không tải được, hãy kiểm tra mạng", "empty"));
  }
}

function drawBook() {
  const [, id, tab] = location.hash.match(/^#xem-([0-9a-f-]{36})(?:-(\w+))?$/) || [];
  if (!viewed || viewed.id !== id) return;
  const book = viewed.book;
  const share = shares.find(s => s.owner_id === id && s.viewer_id === session.uid);
  const owner = str(book.profile && book.profile.name) || (share ? share.owner_name : "");
  const tabs = (Array.isArray(book.phan) ? book.phan : []).filter(p => PARTS[p]);
  const now = tabs.includes(tab) ? tab : tabs[0];

  const head = el("div", undefined, "card viewing");
  head.append(el("b", "👀 Đang xem sổ của " + owner), el("small", "Chỉ xem, không sửa được"));
  const nav = el("div", undefined, "tabs");
  nav.append(...tabs.map(p => button(PARTS[p], () => location.hash = "xem-" + id + "-" + p, p === now ? "" : "off")));
  const nodes = [head, nav];
  const list = (title, rows) => {
    const box = card(title, ...rows);
    if (!rows.length) box.append(el("div", "Chưa có gì", "empty"));
    nodes.push(box);
  };
  const item = (top, bottom, extra) => {
    const node = el("div", undefined, "item");
    node.append(el("b", top), el("div", bottom));
    if (extra) node.append(el("small", extra));
    return node;
  };

  if (now === "chitieu") {
    const funds = arr(book.funds), debts = arr(book.debts);
    const hero = el("div", undefined, "hero");
    hero.append(el("span", "Còn lại để chi"),
      el("b", money(num(book.free) + sum(funds, f => num(f.balance) + num(f.reserve))), "big"),
      el("span", "Tiết kiệm " + money(num(book.saving))));
    nodes.push(hero);
    list("Quỹ", funds.map(f => item(str(f.name), "Còn " + money(num(f.balance)))));
    if (debts.length) list("Trả nợ", debts.map(d => item(str(d.name), "Đang giữ " + money(num(d.balance)))));
    list("Lịch sử gần đây", arr(book.history).slice(-30).reverse().map(h =>
      item((h.type === "in" ? "+" : h.type === "move" ? "⇄ " : "-") + money(num(h.amount)), str(h.note), day(h.date))));
  } else if (now === "vay") {
    list("Khoản vay", arr(book.loans).map(raw => {
      const l = {amount: num(raw.amount), monthly: num(raw.monthly), paid: num(raw.paid),
        term: Math.min(360, Math.max(1, Math.round(num(raw.term))))};
      const x = loanInfo(l);
      return item(str(raw.name), "Vay " + money(l.amount) + " · trả " + money(l.monthly) + "/tháng",
        "Đã trả " + l.paid + "/" + l.term + " kỳ · còn " + money(x.remain) + " · tổng lãi " + money(x.interest));
    }));
  } else if (now === "lich") {
    list("Lịch nhắc", arr(book.events).sort((a, b) => str(a.at).localeCompare(str(b.at))).map(ev =>
      item(str(ev.name), "🕒 " + str(ev.at).slice(11) + " · " + day(ev.at),
        (ev.repeat === "daily" ? "🔁 Hằng ngày" : "") + (ev.done ? " ✓ Đã xong" : ""))));
  }
  nodes.push(button("🔄 Tải lại", () => { viewed = null; openBook(id); }));
  $("bookView").replaceChildren(...nodes);
}

function routeShare() {
  const m = location.hash.match(/^#xem-([0-9a-f-]{36})/);
  if (m) return openBook(m[1]);
  viewed = null;
  $("bookView").replaceChildren();
  if (location.hash === "#chiase") loadShares();
}

function setupShare() {
  $("fInvite").onsubmit = invite;
  window.addEventListener("hashchange", routeShare);
  document.addEventListener("visibilitychange", () => { if (!document.hidden) loadShares(); });
  setInterval(loadShares, 60000);
  loadShares().then(routeShare);
}

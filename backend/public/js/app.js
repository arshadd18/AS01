const $ = (selector, root = document) => root.querySelector(selector);
const $$ = (selector, root = document) => [...root.querySelectorAll(selector)];
const currentPage = $("#app")?.dataset.page || "home";
let currentUser = null;
let activeConversation = null;
let activeGroup = null;

const escapeHtml = (value = "") => String(value).replace(/[&<>"']/g, (char) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[char]));
const money = (amount) => new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" }).format(Number(amount || 0));
const initials = (name = "?") => name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]?.toUpperCase() || "").join("");
const fmtDate = (date) => new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric", year: "numeric" }).format(new Date(date));
const notice = (message, type = "success") => {
  const el = $("#notice");
  if (!el) return;
  el.textContent = message;
  el.className = `notice show ${type}`;
  window.clearTimeout(notice.timer);
  notice.timer = window.setTimeout(() => el.classList.remove("show"), 5000);
};
const api = async (url, options = {}) => {
  const response = await fetch(url, {
    credentials: "same-origin",
    ...options,
    headers: { ...(options.body && !(options.body instanceof FormData) ? { "Content-Type": "application/json" } : {}), ...options.headers }
  });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) {
    if (response.status === 401 && !["login", "register"].includes(currentPage)) window.location.assign("/login");
    throw new Error(body.message || "That didn’t work. Please try again.");
  }
  return body;
};
const post = (url, payload) => api(url, { method: "POST", body: JSON.stringify(payload) });
const patch = (url, payload) => api(url, { method: "PATCH", body: JSON.stringify(payload) });
const formButton = (form, busy) => {
  const button = $("button[type=submit]", form);
  if (button) { button.disabled = busy; button.dataset.label ||= button.textContent; button.textContent = busy ? "Please wait…" : button.dataset.label; }
};
const withForm = async (form, action, onSuccess) => {
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    formButton(form, true);
    try { await action(new FormData(form)); form.reset(); onSuccess?.(); }
    catch (error) { const feedback = $(".form-feedback", form); if (feedback) feedback.textContent = error.message; else notice(error.message, "error"); }
    finally { formButton(form, false); }
  });
};
const getProfile = async () => {
  const result = await api("/users/userprofile", { method: "POST" });
  return result.data?.user || result.user;
};
const userNav = (user) => {
  const node = $("#nav-account");
  if (!node) return;
  node.innerHTML = `<a class="account-shortcut" href="/account"><span class="avatar">${escapeHtml(initials(user.name))}</span><span>${escapeHtml(user.name.split(" ")[0])}</span></a>`;
};
const loadSession = async () => {
  if (["login", "register", "error"].includes(currentPage)) return null;
  try { currentUser = await getProfile(); userNav(currentUser); return currentUser; }
  catch (error) { if (error.message) window.location.assign("/login"); return null; }
};

function transactionRows(transactions) {
  if (!transactions.length) return `<div class="empty-state"><span class="empty-illustration">✳</span><h3>A fresh start.</h3><p>Your wallet activity will show up here.</p></div>`;
  return transactions.map((item) => {
    const outgoing = item.sender?.id === currentUser?.id;
    const label = item.type === "DEPOSIT" ? "Wallet deposit" : outgoing ? `Sent to ${item.receiver?.name || "someone"}` : `Received from ${item.sender?.name || "wallet"}`;
    return `<div class="activity-row"><div class="activity-icon">${item.type === "DEPOSIT" ? "＋" : outgoing ? "↗" : "↙"}</div><div class="activity-copy"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(item.type.replaceAll("_", " "))} · ${fmtDate(item.createdAt)}</span></div><div class="activity-amount ${outgoing ? "out" : ""}">${outgoing ? "−" : "+"}${money(item.amount)}<span>${escapeHtml(item.status)}</span></div></div>`;
  }).join("");
}
function groupCard(group) {
  const members = group.members || [];
  const bills = group.bills || [];
  const initialsHtml = members.slice(0, 4).map((member) => `<span class="avatar" title="${escapeHtml(member.user?.name)}">${escapeHtml(initials(member.user?.name))}</span>`).join("");
  return `<a class="group-card" href="/groups/${group.id}"><div class="group-card-head"><span class="group-icon">${escapeHtml(initials(group.name))}</span><span class="panel-symbol">↗</span></div><h3>${escapeHtml(group.name)}</h3><p>${members.length} ${members.length === 1 ? "person" : "people"} · ${bills.length} ${bills.length === 1 ? "shared bill" : "shared bills"}</p><div class="group-card-foot"><span class="avatar-stack">${initialsHtml}</span><span>Open group →</span></div></a>`;
}
async function loadHome() {
  const [walletResult, transactionsResult, groupsResult] = await Promise.all([
    api("/users/wallet"), api("/users/wallet/transactions", { method: "POST" }), api("/group/")
  ]);
  const wallet = walletResult.data?.wallet || walletResult.wallet;
  const transactions = transactionsResult.data?.transactions || [];
  const groups = groupsResult.data?.groups || [];
  $("#wallet-balance").textContent = money(wallet.balance);
  $("#transactions").innerHTML = transactionRows(transactions.slice(0, 8));
  $("#home-groups").innerHTML = groups.length ? groups.slice(0, 3).map(groupCard).join("") : `<div class="empty-state"><h3>Your people, in one place.</h3><p>Create your first group for a trip, home, or shared plan.</p><a href="/groups" class="text-link">Create a group →</a></div>`;
}
async function loadGroups() {
  const result = await api("/group/");
  const groups = result.data?.groups || [];
  $("#groups-list").innerHTML = groups.length ? groups.map(groupCard).join("") : `<div class="empty-state panel"><span class="empty-illustration">✳</span><h3>Good things are shared.</h3><p>Create a group to start tracking expenses together.</p></div>`;
}
async function loadGroup() {
  const id = location.pathname.split("/").pop();
  const result = await api(`/group/${encodeURIComponent(id)}`);
  activeGroup = result.data?.group;
  if (!activeGroup) throw new Error("Group not found.");
  renderGroup(activeGroup);
}
function renderGroup(group) {
  const members = group.members || [];
  const bills = group.bills || [];
  const amOwner = members.find((member) => member.userId === currentUser.id)?.role === "OWNER";
  const people = members.map((member) => `<span class="member-chip"><span class="avatar">${escapeHtml(initials(member.user.name))}</span>${escapeHtml(member.user.name)}${member.role === "OWNER" ? " · owner" : ""}</span>`).join("");
  const billMarkup = bills.length ? bills.map((bill) => `<article class="bill-row"><div><div class="bill-description">${escapeHtml(bill.description)}</div><div class="bill-meta">${money(bill.amount)} · paid by ${escapeHtml(bill.paidBy.name)} · ${fmtDate(bill.createdAt)}</div><div class="split-list">${bill.splits.map((split) => `<span class="split-item">${escapeHtml(split.user.name)} · ${money(split.share)} ${split.isPaid ? "✓ paid" : currentUser.id === split.userId ? `<button data-pay="${bill.id}" data-split="${split.id}">Pay share</button>` : "· due"}</span>`).join("")}</div></div>${amOwner || bill.paidBy.id === currentUser.id ? `<button class="icon-button" data-delete-bill="${bill.id}" aria-label="Delete bill">×</button>` : ""}</article>`).join("") : `<div class="loading">No shared bills yet. Add the first one below.</div>`;
  const splitMembers = members.filter((member) => member.userId !== currentUser.id);
  $("#group-details").innerHTML = `<section class="panel"><div class="group-title-row"><div><span class="eyebrow">YOUR GROUP</span><h2>${escapeHtml(group.name)}</h2><p class="muted">Created ${fmtDate(group.createdAt)}</p></div>${amOwner ? `<button class="button outline" id="add-member">Add a person <span>＋</span></button>` : ""}</div><div class="group-stats"><span class="pill">${members.length} members</span><span class="pill">${bills.length} shared ${bills.length === 1 ? "expense" : "expenses"}</span></div><div class="member-list">${people}</div></section><section class="panel"><div class="panel-heading"><div><span class="eyebrow">KEEP THE TAB CLEAR</span><h2>Shared expenses</h2></div></div>${billMarkup}<div class="bill-form"><h3>Add an expense</h3><p class="muted small">You paid. Choose how much each other member owes; shares must equal the total.</p><form id="bill-form" class="stack-form"><div class="bill-form-grid"><label>What was it for?<input name="description" placeholder="Groceries, dinner…" required maxlength="160"></label><label>Total amount<input name="amount" id="bill-amount" type="number" min="0.01" step="0.01" placeholder="0.00" required></label></div><div id="split-inputs" class="stack-form">${splitMembers.map((member) => `<label>${escapeHtml(member.user.name)}’s share<input type="number" min="0.01" step="0.01" data-user-id="${member.userId}" placeholder="0.00" required></label>`).join("") || `<p class="muted small">Add at least one other person to split a bill.</p>`}</div><button class="button primary" type="submit" ${splitMembers.length ? "" : "disabled"}>Save expense <span>→</span></button></form></div></section>`;
  $("#bill-form")?.addEventListener("submit", async (event) => {
    event.preventDefault(); const form = event.currentTarget; formButton(form, true);
    const splits = $$('[data-user-id]', form).map((input) => ({ userId: Number(input.dataset.userId), share: input.value }));
    try { await post(`/group/${group.id}/bills`, { description: form.elements.description.value, amount: form.elements.amount.value, splits }); notice("Expense added to the group."); await loadGroup(); }
    catch (error) { notice(error.message, "error"); } finally { formButton(form, false); }
  });
  $$('[data-pay]').forEach((button) => button.addEventListener("click", async () => { if (!confirm("Pay this share from your wallet?")) return; try { await post(`/group/bills/${button.dataset.pay}/splits/${button.dataset.split}/pay`, {}); notice("Your share is paid."); await loadGroup(); } catch (error) { notice(error.message, "error"); } }));
  $$('[data-delete-bill]').forEach((button) => button.addEventListener("click", async () => { if (!confirm("Delete this expense?")) return; try { await api(`/group/bills/${button.dataset.deleteBill}`, { method: "DELETE" }); notice("Expense deleted."); await loadGroup(); } catch (error) { notice(error.message, "error"); } }));
  $("#add-member")?.addEventListener("click", () => openUserPicker("Add someone to this group", async (user) => { await post(`/group/${group.id}/addMember`, { userId: user.id }); notice(`${user.name} joined the group.`); await loadGroup(); }));
}

async function loadConversations() {
  const result = await api("/chat/conversations");
  const conversations = result.data?.conversations || [];
  $("#conversation-list").innerHTML = conversations.length ? conversations.map((conversation) => {
    const other = conversation.members.map((member) => member.user).find((user) => user.id !== currentUser.id);
    const label = other?.name || "Group conversation";
    const latest = conversation.messages?.[0];
    return `<button class="conversation-item ${activeConversation?.id === conversation.id ? "active" : ""}" data-conversation="${conversation.id}"><span class="avatar">${escapeHtml(initials(label))}</span><span class="conversation-text"><strong>${escapeHtml(label)}</strong><span>${escapeHtml(latest?.content || (latest ? "Money sent" : "Start a conversation"))}</span></span></button>`;
  }).join("") : `<div class="empty-state"><p>No conversations yet.</p><button class="button outline" id="empty-new-chat">Start a chat</button></div>`;
  $$('[data-conversation]').forEach((button) => button.addEventListener("click", () => selectConversation(Number(button.dataset.conversation))));
  $("#empty-new-chat")?.addEventListener("click", () => openUserPicker("Start a conversation", async (user) => { const response = await post("/chat/conversation", { userId: user.id }); activeConversation = response.data?.conversation; await loadConversations(); await selectConversation(activeConversation.id); }));
}
async function selectConversation(id) {
  const result = await api("/chat/conversations");
  const conversation = (result.data?.conversations || []).find((item) => item.id === id);
  if (!conversation) return;
  activeConversation = conversation;
  const other = conversation.members.map((member) => member.user).find((user) => user.id !== currentUser.id);
  $("#chat-header").innerHTML = `<span class="avatar">${escapeHtml(initials(other?.name || "Group"))}</span>${escapeHtml(other?.name || "Group conversation")}`;
  $("#message-form").classList.remove("hidden");
  $$('.conversation-item').forEach((button) => button.classList.toggle("active", Number(button.dataset.conversation) === id));
  const messageResult = await api(`/chat/conversation/${id}/messages?page=1&limit=100`);
  const messages = (messageResult.data?.messages || []).slice().reverse();
  $("#message-list").innerHTML = messages.map((message) => `<div class="message-bubble ${message.sender.id === currentUser.id ? "own" : ""}">${message.type === "MONEY" ? `Sent ${money(message.transaction?.amount)}` : escapeHtml(message.content || "") }<small>${escapeHtml(message.sender.name)} · ${new Date(message.createdAt).toLocaleTimeString([], { hour: "numeric", minute: "2-digit" })}</small></div>`).join("");
  $("#message-list").scrollTop = $("#message-list").scrollHeight;
}
async function openUserPicker(title, choose) {
  try {
    const result = await api("/users/directory"); const users = result.data?.users || [];
    if (!users.length) return notice("No other accounts are available yet.", "error");
    const backdrop = document.createElement("div"); backdrop.className = "modal-backdrop";
    backdrop.innerHTML = `<section class="modal" role="dialog" aria-modal="true" aria-label="${escapeHtml(title)}"><div class="panel-heading"><h2>${escapeHtml(title)}</h2><button class="icon-button" data-close aria-label="Close">×</button></div><p>Choose someone with a Commonplace account.</p><div class="modal-list">${users.map((user) => `<button data-user="${user.id}"><span class="avatar">${escapeHtml(initials(user.name))}</span><span>${escapeHtml(user.name)}<small class="muted" style="display:block;font-weight:400">${escapeHtml(user.email)}</small></span></button>`).join("")}</div></section>`;
    document.body.append(backdrop); backdrop.querySelector("[data-close]").focus();
    backdrop.addEventListener("click", async (event) => { if (event.target === backdrop || event.target.closest("[data-close]")) return backdrop.remove(); const button = event.target.closest("[data-user]"); if (!button) return; const user = users.find((item) => item.id === Number(button.dataset.user)); backdrop.remove(); try { await choose(user); } catch (error) { notice(error.message, "error"); } });
  } catch (error) { notice(error.message, "error"); }
}

function initAuth() {
  const form = $("#auth-form"); if (!form) return;
  form.addEventListener("submit", async (event) => {
    event.preventDefault(); formButton(form, true);
    const values = Object.fromEntries(new FormData(form));
    try { await post(`/users/${form.dataset.mode}`, values); window.location.assign("/"); }
    catch (error) { $(".form-feedback", form).textContent = error.message; }
    finally { formButton(form, false); }
  });
}
function initHome() {
  loadHome().catch((error) => notice(error.message, "error"));
  withForm($("#deposit-form"), async (form) => { await post("/users/wallet/deposit", { amount: form.get("amount") }); notice("Funds added to your wallet."); await loadHome(); });
  withForm($("#transfer-form"), async (form) => { await post("/users/wallet/p2ptransfer", { receiverEmail: form.get("receiverEmail"), amount: form.get("amount") }); notice("Your transfer is on its way."); await loadHome(); });
  $$('[data-open="deposit"]').forEach((button) => button.addEventListener("click", () => $("#deposit-form input")?.focus()));
}
function initGroups() {
  loadGroups().catch((error) => notice(error.message, "error"));
  withForm($("#create-group-form"), async (form) => { await post("/group/createGroup", { name: form.get("name") }); notice("Your group is ready."); await loadGroups(); });
}
function initAccount() {
  getProfile().then((user) => { currentUser = user; const form = $("#profile-form"); form.elements.name.value = user.name; form.elements.email.value = user.email; $("#profile-avatar").textContent = initials(user.name); }).catch((error) => notice(error.message, "error"));
  withForm($("#profile-form"), async (form) => { await post("/users/updateuserdetails", { name: form.get("name"), email: form.get("email") }); notice("Your details have been updated."); });
  withForm($("#password-form"), async (form) => { await post("/users/updatepassword", { oldpassword: form.get("oldpassword"), newpassword: form.get("newpassword") }); notice("Password updated. Please sign in again."); window.setTimeout(() => window.location.assign("/login"), 1200); });
  $("#logout-button")?.addEventListener("click", async () => { try { await post("/users/logout", {}); window.location.assign("/login"); } catch (error) { notice(error.message, "error"); } });
}
function initChat() {
  loadConversations().catch((error) => notice(error.message, "error"));
  $("#new-chat")?.addEventListener("click", () => openUserPicker("Start a conversation", async (user) => { const result = await post("/chat/conversation", { userId: user.id }); const conversation = result.data?.conversation; await loadConversations(); await selectConversation(conversation.id); }));
  $("#message-form")?.addEventListener("submit", async (event) => { event.preventDefault(); const form = event.currentTarget; const content = form.elements.content.value.trim(); if (!content || !activeConversation) return; try { await post(`/chat/conversation/${activeConversation.id}/message`, { content }); form.reset(); await selectConversation(activeConversation.id); } catch (error) { notice(error.message, "error"); } });
}
function initNav() {
  const active = currentPage === "group" ? "groups" : currentPage;
  $$('[data-nav]').forEach((link) => { if (link.dataset.nav === active) link.classList.add("active"); });
  const toggle = $("#menu-toggle"); toggle?.addEventListener("click", () => { const open = toggle.getAttribute("aria-expanded") !== "true"; toggle.setAttribute("aria-expanded", String(open)); $("#nav-links").classList.toggle("open", open); });
  const date = $("#today-label"); if (date) date.textContent = new Intl.DateTimeFormat(undefined, { weekday: "short", month: "short", day: "numeric" }).format(new Date());
}

document.addEventListener("DOMContentLoaded", async () => {
  initNav(); initAuth();
  if (["login", "register", "error"].includes(currentPage)) return;
  const user = await loadSession(); if (!user) return;
  if (currentPage === "home") initHome();
  if (currentPage === "groups") initGroups();
  if (currentPage === "group") loadGroup().catch((error) => { $("#group-details").innerHTML = `<div class="empty-state panel"><h2>We couldn’t open this group.</h2><p>${escapeHtml(error.message)}</p><a class="text-link" href="/groups">Back to groups</a></div>`; });
  if (currentPage === "chat") initChat();
  if (currentPage === "account") initAccount();
});

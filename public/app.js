const logoutBtn = document.getElementById("logout");

const showCreateTab = document.getElementById("show-create-tab");
const showHistoryTab = document.getElementById("show-history-tab");
const showUsersTab = document.getElementById("show-users-tab");

const createTab = document.getElementById("create-tab");
const historyTab = document.getElementById("history-tab");
const usersTab = document.getElementById("users-tab");

// Receipt creation & preview elements
const receiptForm = document.getElementById("receipt-form");
const formMessage = document.getElementById("form-message");
const savedReceiptPanel = document.getElementById("saved-receipt-panel");
const printReceiptBtn = document.getElementById("print-receipt");
const closeReceiptBtn = document.getElementById("close-receipt");

const previewReceiptNo = document.getElementById("preview-receipt-no");
const previewDate = document.getElementById("preview-date");
const previewName = document.getElementById("preview-name");
const previewPlace = document.getElementById("preview-place");
const previewAmount = document.getElementById("preview-amount");
const previewAmountWords = document.getElementById("preview-amount-words");

// Receipt history & admin modify elements
const receiptListEl = document.getElementById("receipt-list");
const searchInput = document.getElementById("search");
const searchButton = document.getElementById("search-button");

const editReceiptForm = document.getElementById("edit-receipt-form");
const editReceiptNo = document.getElementById("edit-receipt-no");
const editReceiptIdInput = document.getElementById("edit-receipt-id");
const editReceiptDateInput = document.getElementById("edit-receipt-date");
const editReceiptNameInput = document.getElementById("edit-receipt-name");
const editReceiptPlaceInput = document.getElementById("edit-receipt-place");
const editReceiptAmountInput = document.getElementById("edit-receipt-amount");
const editReceiptStatusSelect = document.getElementById("edit-receipt-status");
const editReceiptNotesInput = document.getElementById("edit-receipt-notes");
const cancelEditReceiptBtn = document.getElementById("cancel-edit-receipt-btn");
const editReceiptMessage = document.getElementById("edit-receipt-message");

// Admin user management elements
const createUserForm = document.getElementById("create-user-form");
const userFormMessage = document.getElementById("user-form-message");
const userListEl = document.getElementById("user-list");
const refreshUsersBtn = document.getElementById("refresh-users-btn");
const resetPasswordForm = document.getElementById("reset-password-form");
const resetTargetUsername = document.getElementById("reset-target-username");
const resetUserIdInput = document.getElementById("reset-user-id");
const cancelResetBtn = document.getElementById("cancel-reset-btn");
const resetPasswordMessage = document.getElementById("reset-password-message");

let currentUser = null;
let loadedReceipts = [];
let activeStatusFilter = "all"; // "all" | "paid" | "offer"

function getUserRole() {
  return String(currentUser?.role || "").toLowerCase();
}

function isAdminUser() {
  return getUserRole() === "admin";
}

function canCreateOrViewReceipts() {
  const role = getUserRole();
  return role === "admin" || role === "user";
}

function applyRolePermissions() {
  const admin = isAdminUser();
  const role = getUserRole();

  document.body.dataset.role = role || "guest";

  if (showUsersTab) {
    showUsersTab.hidden = !admin;
  }
  if (!admin && usersTab) {
    usersTab.hidden = true;
    if (showUsersTab?.classList.contains("active")) {
      setActiveTab(showCreateTab, createTab);
    }
  }
  if (!admin && editReceiptForm) {
    editReceiptForm.reset();
    editReceiptForm.hidden = true;
  }
}

async function getCurrentUser(forceRefresh = false) {
  if (currentUser && !forceRefresh) {
    applyRolePermissions();
    return currentUser;
  }
  try {
    const res = await fetch("/api/auth/me", { credentials: "same-origin" });
    if (res.status === 401) {
      window.location.href = "/";
      return null;
    }
    if (!res.ok) return null;
    const data = await res.json();
    currentUser = data.user || data || null;
    applyRolePermissions();
    return currentUser;
  } catch {
    return null;
  }
}

function setActiveTab(activeBtn, activePanel) {
  if (activePanel === usersTab && !isAdminUser()) {
    activeBtn = showCreateTab;
    activePanel = createTab;
  }
  [showCreateTab, showHistoryTab, showUsersTab].forEach((btn) => {
    if (btn) btn.classList.toggle("active", btn === activeBtn);
  });
  [createTab, historyTab, usersTab].forEach((panel) => {
    if (panel) panel.hidden = panel !== activePanel;
  });
}

function formatDate(value) {
  if (!value) return "";
  if (typeof value === "string") {
    const isoMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) {
      const [, year, month, day] = isoMatch;
      return `${day}-${month}-${year}`;
    }
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${day}-${month}-${year}`;
}

function formatDateInput(value) {
  if (!value) return "";
  if (typeof value === "string") {
    const isoMatch = value.trim().match(/^(\d{4})-(\d{2})-(\d{2})/);
    if (isoMatch) return isoMatch[0];
  }
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "";
  const day = String(d.getUTCDate()).padStart(2, "0");
  const month = String(d.getUTCMonth() + 1).padStart(2, "0");
  const year = d.getUTCFullYear();
  return `${year}-${month}-${day}`;
}

function formatAmount(value) {
  const num = Number(value);
  return Number.isFinite(num) ? `₹${num.toFixed(2)}` : "";
}

function normalizeReceiptStatus(status) {
  return String(status || "Paid").trim();
}

function matchesStatusFilter(receipt, filterKey) {
  if (!filterKey || filterKey === "all") return true;
  const statusLower = normalizeReceiptStatus(receipt?.status).toLowerCase();
  if (filterKey === "paid") {
    return statusLower === "paid";
  }
  if (filterKey === "offer") {
    return statusLower === "offer" || statusLower === "pending";
  }
  return true;
}

function getFilteredReceipts(receipts) {
  return (Array.isArray(receipts) ? receipts : []).filter((r) =>
    matchesStatusFilter(r, activeStatusFilter)
  );
}

function syncHistoryFilterButtons() {
  const bar = document.getElementById("receipt-status-filter-bar");
  if (!bar) return;
  bar.querySelectorAll("[data-filter-status]").forEach((btn) => {
    const isActive = btn.dataset.filterStatus === activeStatusFilter;
    btn.classList.toggle("active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  });
}

function ensureHistoryFilterBar() {
  if (!historyTab || !receiptListEl) return null;

  let bar = document.getElementById("receipt-status-filter-bar");
  if (!bar) {
    bar = document.createElement("div");
    bar.id = "receipt-status-filter-bar";
    bar.className = "receipt-filter-bar";
    bar.setAttribute("role", "group");
    bar.setAttribute("aria-label", "Filter receipts by status");

    const options = [
      { key: "all", label: "All" },
      { key: "paid", label: "Paid" },
      { key: "offer", label: "Offer" }
    ];

    options.forEach(({ key, label }) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "secondary receipt-filter-btn";
      btn.dataset.filterStatus = key;
      btn.textContent = label;
      btn.addEventListener("click", () => {
        activeStatusFilter = key;
        syncHistoryFilterButtons();
        renderReceiptsList(loadedReceipts);
      });
      bar.append(btn);
    });

    receiptListEl.parentNode.insertBefore(bar, receiptListEl);
  }

  syncHistoryFilterButtons();
  return bar;
}

function resolveUserDisplay(userOrString) {
  if (!userOrString) return "";
  if (typeof userOrString === "object") {
    return String(userOrString.username || userOrString.name || userOrString.email || "").trim();
  }
  if (typeof userOrString === "string") {
    return userOrString.trim();
  }
  return "";
}

function getReceiptCreatorName(receipt) {
  if (!receipt) return "—";
  return (
    resolveUserDisplay(receipt.createdBy) ||
    resolveUserDisplay(receipt.createdByUsername) ||
    resolveUserDisplay(receipt.createdByName) ||
    resolveUserDisplay(receipt.creatorName) ||
    resolveUserDisplay(receipt.username) ||
    "—"
  );
}

function getReceiptUpdaterName(receipt) {
  if (!receipt) return "";
  return (
    resolveUserDisplay(receipt.updatedBy) ||
    resolveUserDisplay(receipt.updatedByUsername) ||
    resolveUserDisplay(receipt.updatedByName) ||
    ""
  );
}

function openReceiptPreview(receipt) {
  if (!savedReceiptPanel || !receipt) return;

  if (previewReceiptNo) previewReceiptNo.textContent = receipt.receiptNo || "";
  if (previewDate) previewDate.textContent = formatDate(receipt.receiptDate);
  if (previewName) previewName.textContent = receipt.name || "";
  if (previewPlace) previewPlace.textContent = receipt.place || "";
  if (previewAmount) previewAmount.textContent = formatAmount(receipt.amount);

  if (previewAmountWords) {
    previewAmountWords.textContent = numberToWords(Number(receipt.amount));
  }

  savedReceiptPanel.hidden = false;
  savedReceiptPanel.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

function openEditReceiptForm(receipt) {
  if (!isAdminUser() || !editReceiptForm || !receipt) return;
  const id = receipt._id || receipt.id || "";

  editReceiptForm.reset();
  if (editReceiptIdInput) editReceiptIdInput.value = id;
  if (editReceiptNo) editReceiptNo.textContent = receipt.receiptNo ? `(${receipt.receiptNo})` : "";
  if (editReceiptDateInput) editReceiptDateInput.value = formatDateInput(receipt.receiptDate);
  if (editReceiptNameInput) editReceiptNameInput.value = receipt.name || "";
  if (editReceiptPlaceInput) editReceiptPlaceInput.value = receipt.place || "";
  if (editReceiptAmountInput) editReceiptAmountInput.value = receipt.amount ?? "";
  if (editReceiptStatusSelect) editReceiptStatusSelect.value = receipt.status || "Paid";
  if (editReceiptNotesInput) editReceiptNotesInput.value = receipt.notes || "";
  if (editReceiptMessage) {
    editReceiptMessage.textContent = "";
    editReceiptMessage.className = "message";
  }

  editReceiptForm.hidden = false;
  editReceiptForm.scrollIntoView({ behavior: "smooth", block: "nearest" });
}

async function deleteReceipt(receipt) {
  if (!isAdminUser() || !receipt) return;
  const id = receipt._id || receipt.id;
  if (!id) return;

  const label = receipt.receiptNo ? `receipt ${receipt.receiptNo}` : "this receipt";
  if (!window.confirm(`Delete ${label}? This cannot be undone.`)) return;

  try {
    const res = await fetch(`/api/receipts/${encodeURIComponent(id)}`, {
      method: "DELETE",
      credentials: "same-origin"
    });

    if (res.status === 401) {
      window.location.href = "/";
      return;
    }

    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      window.alert(data.error || "Could not delete receipt.");
      return;
    }

    if (editReceiptForm && editReceiptIdInput && editReceiptIdInput.value === String(id)) {
      editReceiptForm.reset();
      editReceiptForm.hidden = true;
    }

    await loadReceipts(searchInput ? searchInput.value.trim() : "");
  } catch {
    window.alert("Network error while deleting receipt.");
  }
}

function renderReceiptsList(receipts) {
  if (!receiptListEl) return;
  ensureHistoryFilterBar();

  const admin = isAdminUser();
  const filtered = getFilteredReceipts(receipts);

  if (!filtered.length) {
    const emptyMsg =
      activeStatusFilter === "all"
        ? "No receipts found."
        : `No ${activeStatusFilter === "paid" ? "Paid" : "Offer"} receipts found.`;
    receiptListEl.innerHTML = `<p class="muted">${emptyMsg}</p>`;
    return;
  }

  receiptListEl.innerHTML = "";

  let totalAmount = 0;
  filtered.forEach((r) => {
    const numericAmount = Number(r.amount);
    if (Number.isFinite(numericAmount)) {
      totalAmount += numericAmount;
    }
  });

  const summaryBar = document.createElement("div");
  summaryBar.className = "receipt-summary-bar";
  const countLabel = filtered.length === 1 ? "1 receipt" : `${filtered.length} receipts`;
  const filterSuffix =
    activeStatusFilter === "paid"
      ? " • Paid"
      : activeStatusFilter === "offer"
      ? " • Offer"
      : "";
  summaryBar.innerHTML = `
    <span>Total (${countLabel}${filterSuffix})</span>
    <strong>${formatAmount(totalAmount)}</strong>
  `;
  receiptListEl.append(summaryBar);

  const cardsContainer = document.createElement("div");
  cardsContainer.className = "receipt-cards";

  filtered.forEach((r) => {
    const card = document.createElement("article");
    card.className = "receipt-card";

    const header = document.createElement("div");
    header.className = "receipt-card-header";

    const titleGroup = document.createElement("div");
    const noEl = document.createElement("strong");
    noEl.className = "receipt-card-no";
    noEl.textContent = r.receiptNo || "—";

    const dateEl = document.createElement("span");
    dateEl.className = "muted small receipt-card-date";
    dateEl.textContent = formatDate(r.receiptDate) || "—";

    titleGroup.append(noEl, dateEl);

    const statusText = normalizeReceiptStatus(r.status);
    const isOfferOrPending =
      statusText.toLowerCase() === "offer" || statusText.toLowerCase() === "pending";
    const statusBadge = document.createElement("span");
    statusBadge.className = `status-badge ${isOfferOrPending ? "status-pending" : "status-paid"}`;
    statusBadge.textContent = statusText;

    header.append(titleGroup, statusBadge);

    const body = document.createElement("div");
    body.className = "receipt-card-body";

    const nameRow = document.createElement("div");
    nameRow.className = "receipt-card-row";
    nameRow.innerHTML = `<span class="muted small">Name</span><strong></strong>`;
    nameRow.querySelector("strong").textContent = r.name || "—";

    const placeRow = document.createElement("div");
    placeRow.className = "receipt-card-row";
    placeRow.innerHTML = `<span class="muted small">Place</span><span></span>`;
    placeRow.querySelector("span:last-child").textContent = r.place || "—";

    const amountRow = document.createElement("div");
    amountRow.className = "receipt-card-row";
    amountRow.innerHTML = `<span class="muted small">Amount</span><strong class="receipt-card-amount"></strong>`;
    amountRow.querySelector("strong").textContent = formatAmount(r.amount) || "—";

    body.append(nameRow, placeRow, amountRow);

    if (r.notes) {
      const notesRow = document.createElement("div");
      notesRow.className = "receipt-card-notes-row";

      const notesLabel = document.createElement("span");
      notesLabel.className = "muted small";
      notesLabel.textContent = "Notes";

      const notesEl = document.createElement("p");
      notesEl.className = "receipt-card-notes";
      notesEl.textContent = r.notes;

      notesRow.append(notesLabel, notesEl);
      body.append(notesRow);
    }

    const createdByRow = document.createElement("div");
    createdByRow.className = "receipt-card-row receipt-card-created-by";
    createdByRow.innerHTML = `<span class="muted small">Created by</span><span></span>`;
    createdByRow.querySelector("span:last-child").textContent = getReceiptCreatorName(r);
    body.append(createdByRow);

    const updaterName = getReceiptUpdaterName(r);
    if (updaterName) {
      const updatedByRow = document.createElement("div");
      updatedByRow.className = "receipt-card-row receipt-card-updated-by";
      updatedByRow.innerHTML = `<span class="muted small">Updated by</span><span></span>`;
      updatedByRow.querySelector("span:last-child").textContent = updaterName;
      body.append(updatedByRow);
    }

    const actions = document.createElement("div");
    actions.className = "receipt-actions receipt-card-actions";

    const previewBtn = document.createElement("button");
    previewBtn.type = "button";
    previewBtn.className = "secondary";
    previewBtn.textContent = "Preview";
    previewBtn.addEventListener("click", () => openReceiptPreview(r));
    actions.append(previewBtn);

    if (admin) {
      const modifyBtn = document.createElement("button");
      modifyBtn.type = "button";
      modifyBtn.className = "secondary";
      modifyBtn.textContent = "Modify";
      modifyBtn.addEventListener("click", () => openEditReceiptForm(r));

      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "ghost delete-receipt-btn";
      deleteBtn.textContent = "Delete";
      deleteBtn.addEventListener("click", () => deleteReceipt(r));

      actions.append(modifyBtn, deleteBtn);
    }

    card.append(header, body, actions);
    cardsContainer.append(card);
  });

  receiptListEl.append(cardsContainer);
}

async function loadReceipts(query = "") {
  if (!receiptListEl) return;
  ensureHistoryFilterBar();
  receiptListEl.innerHTML = '<p class="muted">Loading receipts…</p>';

  try {
    await getCurrentUser();
    if (!canCreateOrViewReceipts()) {
      receiptListEl.innerHTML = '<p class="message error">Access denied for your account role.</p>';
      return;
    }

    const url = query
      ? `/api/receipts?q=${encodeURIComponent(query)}`
      : "/api/receipts";
    const res = await fetch(url, { credentials: "same-origin" });

    if (res.status === 401) {
      window.location.href = "/";
      return;
    }

    const data = await res.json();
    if (!res.ok) {
      receiptListEl.innerHTML = `<p class="message">${data.error || "Could not load receipts."}</p>`;
      return;
    }

    const receipts = Array.isArray(data) ? data : data.receipts || [];
    loadedReceipts = receipts;
    renderReceiptsList(receipts);
  } catch {
    receiptListEl.innerHTML = '<p class="message">Network error while loading receipts.</p>';
  }
}

async function deleteUser(userId, username) {
  if (!isAdminUser() || !userId) return;
  if (userFormMessage) userFormMessage.textContent = `Deleting ${username}...`;

  try {
    const res = await fetch(`/api/auth/users/${encodeURIComponent(userId)}`, {
      method: "DELETE",
      credentials: "same-origin"
    });
    const data = await res.json();

    if (!res.ok) {
      if (userFormMessage) userFormMessage.textContent = data.error || "Failed to delete user.";
      return;
    }

    if (resetPasswordForm && resetUserIdInput && resetUserIdInput.value === userId) {
      resetPasswordForm.reset();
      resetPasswordForm.hidden = true;
    }

    if (userFormMessage) userFormMessage.textContent = data.message || `Deleted user ${username}`;
    loadUsers();
  } catch {
    if (userFormMessage) userFormMessage.textContent = "Network error while deleting user.";
  }
}

async function loadUsers() {
  if (!userListEl) return;
  await getCurrentUser();
  if (!isAdminUser()) {
    userListEl.innerHTML = '<p class="message error">Only admin users can manage accounts.</p>';
    return;
  }

  userListEl.innerHTML = '<p class="muted">Loading users…</p>';

  try {
    const [activeUser, res] = await Promise.all([
      getCurrentUser(),
      fetch("/api/auth/users", { credentials: "same-origin" })
    ]);
    const activeUserId = activeUser?.id || activeUser?._id || null;
    const data = await res.json();

    if (!res.ok) {
      userListEl.innerHTML = `<p class="message">${data.error || "Could not load users."}</p>`;
      return;
    }

    if (!data.users || !data.users.length) {
      userListEl.innerHTML = '<p class="muted">No users found.</p>';
      return;
    }

    userListEl.innerHTML = "";
    data.users.forEach((user) => {
      const userKey = user.id || user._id;
      const displayName = user.username || user.email || "";
      const row = document.createElement("div");
      row.className = "receipt-item";

      const info = document.createElement("div");
      const strong = document.createElement("strong");
      strong.textContent = displayName;

      const meta = document.createElement("span");
      meta.className = "muted small";
      const dateStr = formatDate(user.createdAt);
      meta.textContent = ` (${user.role}${dateStr ? ` • Added ${dateStr}` : ""})`;

      info.append(strong, meta);

      const actions = document.createElement("div");
      actions.className = "receipt-actions";

      const resetBtn = document.createElement("button");
      resetBtn.type = "button";
      resetBtn.className = "secondary";
      resetBtn.textContent = "Reset Password";
      resetBtn.addEventListener("click", () => {
        if (!resetPasswordForm) return;
        resetPasswordForm.reset();
        if (resetUserIdInput) resetUserIdInput.value = userKey;
        if (resetTargetUsername) resetTargetUsername.textContent = displayName;
        if (resetPasswordMessage) resetPasswordMessage.textContent = "";
        resetPasswordForm.hidden = false;
      });

      const isCurrentUser = activeUserId && String(userKey) === String(activeUserId);
      const deleteBtn = document.createElement("button");
      deleteBtn.type = "button";
      deleteBtn.className = "ghost";
      deleteBtn.textContent = isCurrentUser ? "Current Account" : "Delete";
      deleteBtn.disabled = Boolean(isCurrentUser);

      if (!isCurrentUser) {
        deleteBtn.addEventListener("click", () => {
          deleteUser(userKey, displayName);
        });
      }

      actions.append(resetBtn, deleteBtn);
      row.append(info, actions);
      userListEl.append(row);
    });
  } catch {
    userListEl.innerHTML = '<p class="message">Network error while loading users.</p>';
  }
}

// Tab listeners
if (showCreateTab && createTab) {
  showCreateTab.addEventListener("click", () => setActiveTab(showCreateTab, createTab));
}
if (showHistoryTab && historyTab) {
  showHistoryTab.addEventListener("click", () => {
    setActiveTab(showHistoryTab, historyTab);
    loadReceipts(searchInput ? searchInput.value.trim() : "");
  });
}
if (showUsersTab && usersTab) {
  showUsersTab.addEventListener("click", () => {
    if (!isAdminUser()) return;
    setActiveTab(showUsersTab, usersTab);
    loadUsers();
  });
}

// Create receipt handler
if (receiptForm) {
  const dateInput = receiptForm.querySelector('input[name="receiptDate"]');
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().slice(0, 10);
  }

  receiptForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!canCreateOrViewReceipts()) {
      if (formMessage) formMessage.textContent = "You do not have permission to create receipts.";
      return;
    }
    if (formMessage) formMessage.textContent = "Saving receipt...";

    const formData = new FormData(receiptForm);
    const payload = Object.fromEntries(formData.entries());

    try {
      const res = await fetch("/api/receipts", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (res.status === 401) {
        window.location.href = "/";
        return;
      }

      if (!res.ok) {
        if (formMessage) formMessage.textContent = data.error || "Could not save receipt.";
        return;
      }

      receiptForm.reset();
      if (dateInput) dateInput.value = new Date().toISOString().slice(0, 10);
      if (formMessage) formMessage.textContent = `Saved receipt ${data.receipt.receiptNo}`;
      openReceiptPreview(data.receipt);
      loadReceipts(searchInput ? searchInput.value.trim() : "");
    } catch {
      if (formMessage) formMessage.textContent = "Network error while saving receipt.";
    }
  });
}

// Edit receipt handler (admin only)
if (cancelEditReceiptBtn && editReceiptForm) {
  cancelEditReceiptBtn.addEventListener("click", () => {
    editReceiptForm.reset();
    editReceiptForm.hidden = true;
    if (editReceiptMessage) {
      editReceiptMessage.textContent = "";
      editReceiptMessage.className = "message";
    }
  });
}

if (editReceiptForm) {
  editReceiptForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdminUser()) return;

    const receiptId = editReceiptIdInput ? editReceiptIdInput.value : "";
    if (!receiptId) return;

    const payload = {
      receiptDate: editReceiptDateInput ? editReceiptDateInput.value : "",
      name: editReceiptNameInput ? editReceiptNameInput.value.trim() : "",
      place: editReceiptPlaceInput ? editReceiptPlaceInput.value.trim() : "",
      amount: editReceiptAmountInput ? Number(editReceiptAmountInput.value) : undefined,
      status: editReceiptStatusSelect ? editReceiptStatusSelect.value : "Paid",
      notes: editReceiptNotesInput ? editReceiptNotesInput.value.trim() : ""
    };

    if (editReceiptMessage) {
      editReceiptMessage.textContent = "Saving changes...";
      editReceiptMessage.className = "message";
    }

    try {
      const res = await fetch(`/api/receipts/${encodeURIComponent(receiptId)}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });

      if (res.status === 401) {
        window.location.href = "/";
        return;
      }

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        if (editReceiptMessage) {
          editReceiptMessage.textContent = data.error || "Could not update receipt.";
          editReceiptMessage.className = "message error";
        }
        return;
      }

      editReceiptForm.reset();
      editReceiptForm.hidden = true;
      await loadReceipts(searchInput ? searchInput.value.trim() : "");
    } catch {
      if (editReceiptMessage) {
        editReceiptMessage.textContent = "Network error while updating receipt.";
        editReceiptMessage.className = "message error";
      }
    }
  });
}

// Search & preview controls
if (searchButton) {
  searchButton.addEventListener("click", () => {
    loadReceipts(searchInput ? searchInput.value.trim() : "");
  });
}
if (searchInput) {
  searchInput.addEventListener("keydown", (e) => {
    if (e.key === "Enter") {
      e.preventDefault();
      loadReceipts(searchInput.value.trim());
    }
  });
}
if (printReceiptBtn) {
  printReceiptBtn.addEventListener("click", () => window.print());
}
if (closeReceiptBtn && savedReceiptPanel) {
  closeReceiptBtn.addEventListener("click", () => {
    savedReceiptPanel.hidden = true;
  });
}

// User management listeners
if (refreshUsersBtn) {
  refreshUsersBtn.addEventListener("click", loadUsers);
}

if (createUserForm) {
  createUserForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdminUser()) {
      if (userFormMessage) userFormMessage.textContent = "Only admin users can create accounts.";
      return;
    }
    if (userFormMessage) userFormMessage.textContent = "Creating user...";

    const formData = new FormData(createUserForm);
    const payload = {
      username: String(formData.get("username") || "").trim().toLowerCase(),
      password: String(formData.get("password") || ""),
      role: String(formData.get("role") || "user").toLowerCase()
    };

    try {
      const res = await fetch("/api/auth/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });
      const data = await res.json();

      if (!res.ok) {
        if (userFormMessage) userFormMessage.textContent = data.error || "Failed to create user.";
        return;
      }

      createUserForm.reset();
      if (userFormMessage) userFormMessage.textContent = `User created: ${data.user.username}`;
      loadUsers();
    } catch {
      if (userFormMessage) userFormMessage.textContent = "Network error while creating user.";
    }
  });
}

if (cancelResetBtn && resetPasswordForm) {
  cancelResetBtn.addEventListener("click", () => {
    resetPasswordForm.reset();
    resetPasswordForm.hidden = true;
    if (resetPasswordMessage) resetPasswordMessage.textContent = "";
  });
}

if (resetPasswordForm) {
  resetPasswordForm.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (!isAdminUser()) return;
    const userId = resetUserIdInput.value;
    const password = new FormData(resetPasswordForm).get("password");

    if (resetPasswordMessage) resetPasswordMessage.textContent = "Updating password...";

    try {
      const res = await fetch(`/api/auth/users/${encodeURIComponent(userId)}/password`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ password })
      });
      const data = await res.json();

      if (!res.ok) {
        if (resetPasswordMessage) resetPasswordMessage.textContent = data.error || "Failed to update password.";
        return;
      }

      resetPasswordForm.reset();
      resetPasswordForm.hidden = true;
      if (userFormMessage) userFormMessage.textContent = data.message || "Password updated.";
    } catch {
      if (resetPasswordMessage) resetPasswordMessage.textContent = "Network error while updating password.";
    }
  });
}

// Logout handler
if (logoutBtn) {
  logoutBtn.addEventListener("click", async () => {
    try {
      await fetch("/api/auth/logout", {
        method: "POST",
        credentials: "same-origin"
      });
    } finally {
      window.location.href = "/";
    }
  });
}

// Initial load
getCurrentUser().then(() => loadReceipts());


function numberToWords(num) {
  const ones = [
    "", "One", "Two", "Three", "Four", "Five",
    "Six", "Seven", "Eight", "Nine", "Ten",
    "Eleven", "Twelve", "Thirteen", "Fourteen",
    "Fifteen", "Sixteen", "Seventeen", "Eighteen",
    "Nineteen"
  ];

  const tens = [
    "", "", "Twenty", "Thirty", "Forty",
    "Fifty", "Sixty", "Seventy", "Eighty", "Ninety"
  ];

  function convert(n) {
    if (n < 20) return ones[n];

    if (n < 100) {
      return tens[Math.floor(n / 10)] +
        (n % 10 ? " " + ones[n % 10] : "");
    }

    if (n < 1000) {
      return ones[Math.floor(n / 100)] + " Hundred" +
        (n % 100 ? " " + convert(n % 100) : "");
    }

    if (n < 100000) {
      return convert(Math.floor(n / 1000)) + " Thousand" +
        (n % 1000 ? " " + convert(n % 1000) : "");
    }

    if (n < 10000000) {
      return convert(Math.floor(n / 100000)) + " Lakh" +
        (n % 100000 ? " " + convert(n % 100000) : "");
    }

    return convert(Math.floor(n / 10000000)) + " Crore" +
      (n % 10000000 ? " " + convert(n % 10000000) : "");
  }

  const rupees = Math.floor(num);
  const paise = Math.round((num - rupees) * 100);

  let result = rupees === 0 ? "Zero" : convert(rupees);
  result += " Rupees";

  if (paise > 0) {
    result += " and " + convert(paise) + " Paise";
  }

  return result + " Only";
}

// Go to Top button
function initGoToTopButton() {
  let goTopBtn = document.getElementById("go-to-top-btn");

  if (!goTopBtn) {
    goTopBtn = document.createElement("button");
    goTopBtn.id = "go-to-top-btn";
    goTopBtn.type = "button";
    goTopBtn.className = "go-to-top-btn secondary";
    goTopBtn.setAttribute("aria-label", "Go to top");
    goTopBtn.setAttribute("title", "Go to top");
    goTopBtn.textContent = "↑";
    goTopBtn.hidden = true;
    document.body.append(goTopBtn);
  } else {
    goTopBtn.textContent = "↑";
    goTopBtn.setAttribute("aria-label", "Go to top");
    goTopBtn.setAttribute("title", "Go to top");
  }

  function toggleGoTopVisibility() {
    const scrollY = window.scrollY || document.documentElement.scrollTop || 0;
    goTopBtn.hidden = scrollY < 240;
  }

  goTopBtn.addEventListener("click", () => {
    window.scrollTo({
      top: 0,
      behavior: "smooth"
    });
  });

  window.addEventListener("scroll", toggleGoTopVisibility, { passive: true });
  toggleGoTopVisibility();
}

initGoToTopButton();

const form = document.getElementById("receipt-form");
const list = document.getElementById("receipt-list");
const message = document.getElementById("form-message");
const dateInput = form.elements.receiptDate;

dateInput.value = new Date().toLocaleDateString("en-CA");

function escapeHtml(value) {
  return String(value ?? "").replace(/[&<>"']/g, c => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[c]));
}

function money(value) {
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR"
  }).format(value);
}

function displayDate(value) {
  if (!value) return "";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? value
    : date.toLocaleDateString("en-IN");
}

function showReceipt(receipt) {
  document.getElementById("preview-receipt-no").textContent =
    receipt.receiptNo || "";

  document.getElementById("preview-date").textContent =
    displayDate(receipt.receiptDate);

  document.getElementById("preview-name").textContent =
    receipt.name || "";

  document.getElementById("preview-place").textContent =
    receipt.place || "";

  document.getElementById("preview-amount").textContent =
    money(receipt.amount);

  const panel = document.getElementById("saved-receipt-panel");
  panel.hidden = false;
  panel.scrollIntoView({ behavior: "smooth", block: "start" });
}

async function loadReceipts() {
  const q = document.getElementById("search").value.trim();
  list.innerHTML = '<p class="muted">Loading…</p>';

  try {
    const r = await fetch(`/api/receipts?q=${encodeURIComponent(q)}`);

    if (r.status === 401) {
      location.href = "/";
      return;
    }

    const data = await r.json();
    if (!r.ok) throw new Error(data.error);

    if (!data.receipts.length) {
      list.innerHTML = '<p class="muted empty">No receipts found.</p>';
      return;
    }

    list.innerHTML = data.receipts.map(x => `
      <article class="receipt-item">
        <div class="receipt-main">
          <div class="receipt-title">${escapeHtml(x.name)}</div>
          <div class="receipt-meta">
            ${escapeHtml(x.receiptNo)} ·
            ${displayDate(x.receiptDate)} ·
            ${escapeHtml(x.place || "—")}
          </div>
        </div>
        <div class="receipt-side">
          <strong>${money(x.amount)}</strong>
          <span class="status ${x.status === "Paid" ? "paid" : "pending"}">
            ${escapeHtml(x.status)}
          </span>
        </div>
      </article>
    `).join("");

  } catch (e) {
    list.innerHTML = `<p class="error">${escapeHtml(e.message)}</p>`;
  }
}

form.addEventListener("submit", async e => {
  e.preventDefault();

  const button = form.querySelector("button[type=submit]");
  button.disabled = true;
  button.textContent = "Saving…";
  message.textContent = "";

  const data = Object.fromEntries(new FormData(form).entries());

  try {
    const r = await fetch("/api/receipts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data)
    });

    const result = await r.json();

    if (!r.ok) {
      throw new Error(result.error || "Could not save receipt.");
    }

    message.textContent =
      `Saved successfully: ${result.receipt.receiptNo}`;
    message.className = "message success";

    showReceipt(result.receipt);

    form.elements.name.value = "";
    form.elements.place.value = "";
    form.elements.amount.value = "";
    form.elements.notes.value = "";

    await loadReceipts();

  } catch (err) {
    message.textContent = err.message;
    message.className = "message error";

  } finally {
    button.disabled = false;
    button.textContent = "Save receipt";
  }
});

document.getElementById("search-button")
  .addEventListener("click", loadReceipts);

document.getElementById("search")
  .addEventListener("keydown", e => {
    if (e.key === "Enter") loadReceipts();
  });

document.getElementById("logout")
  .addEventListener("click", async () => {
    await fetch("/api/auth/logout", { method: "POST" });
    location.href = "/";
  });

document.getElementById("print-receipt")
  .addEventListener("click", () => window.print());

document.getElementById("close-receipt")
  .addEventListener("click", () => {
    document.getElementById("saved-receipt-panel").hidden = true;
  });

loadReceipts();


// WISDOM homepage tab switching

const createTabButton = document.getElementById("show-create-tab");
const historyTabButton = document.getElementById("show-history-tab");
const createTabPanel = document.getElementById("create-tab");
const historyTabPanel = document.getElementById("history-tab");

createTabButton.addEventListener("click", () => {
  createTabPanel.hidden = false;
  historyTabPanel.hidden = true;

  createTabButton.classList.add("active");
  historyTabButton.classList.remove("active");
});

historyTabButton.addEventListener("click", () => {
  createTabPanel.hidden = true;
  historyTabPanel.hidden = false;

  historyTabButton.classList.add("active");
  createTabButton.classList.remove("active");

  loadReceipts();
});


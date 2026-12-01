document.getElementById("login-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const form = new FormData(e.currentTarget);
  const error = document.getElementById("login-error");
  error.textContent = "";
  try {
    const response = await fetch("/api/auth/login", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: form.get("email"), password: form.get("password") })
    });
    const data = await response.json();
    if (!response.ok) throw new Error(data.error || "Sign in failed.");
    location.href = "/app";
  } catch (err) { error.textContent = err.message; }
});
fetch("/api/auth/me").then(r => { if (r.ok) location.href = "/app"; }).catch(() => {});

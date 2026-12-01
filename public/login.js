const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");

if (loginForm) {
  const submitBtn = loginForm.querySelector('button[type="submit"]');

  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();

    if (loginMessage) {
      loginMessage.textContent = "Signing in...";
      loginMessage.className = "message";
    }
    if (submitBtn) submitBtn.disabled = true;

    const formData = new FormData(loginForm);
    const payload = {
      username: String(formData.get("username") || "").trim().toLowerCase(),
      password: String(formData.get("password") || "")
    };

    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify(payload)
      });
      const data = await res.json().catch(() => ({}));

      if (!res.ok) {
        if (loginMessage) {
          loginMessage.textContent = data.error || "Sign in failed.";
          loginMessage.className = "message error";
        }
        if (submitBtn) submitBtn.disabled = false;
        return;
      }

      window.location.href = "/app";
    } catch {
      if (loginMessage) {
        loginMessage.textContent = "Network error while signing in.";
        loginMessage.className = "message error";
      }
      if (submitBtn) submitBtn.disabled = false;
    }
  });
}
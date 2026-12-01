const loginForm = document.getElementById("login-form");
const loginMessage = document.getElementById("login-message");

if (loginForm) {
  loginForm.addEventListener("submit", async (event) => {
    event.preventDefault();
    if (loginMessage) loginMessage.textContent = "Signing in...";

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
      const data = await res.json();

      if (!res.ok) {
        if (loginMessage) loginMessage.textContent = data.error || "Sign in failed.";
        return;
      }

      window.location.href = "/app";
    } catch {
      if (loginMessage) loginMessage.textContent = "Network error while signing in.";
    }
  });
}
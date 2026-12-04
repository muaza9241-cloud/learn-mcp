const styles = `
  :root { color-scheme: light dark; font-family: ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif; }
  body { margin: 0; min-height: 100vh; display: grid; place-items: center; background: #f6f7f9; color: #111827; }
  main { width: min(420px, calc(100vw - 2rem)); background: #fff; border: 1px solid #e5e7eb; border-radius: 12px; padding: 1.5rem; box-shadow: 0 10px 30px rgba(0,0,0,.06); }
  h1 { font-size: 1.25rem; margin: 0 0 1rem; }
  label { display: block; font-size: .875rem; font-weight: 600; margin: .75rem 0 .25rem; }
  input { width: 100%; box-sizing: border-box; padding: .6rem .7rem; border: 1px solid #d1d5db; border-radius: 8px; font: inherit; }
  button { width: 100%; margin-top: 1rem; padding: .7rem; border: 0; border-radius: 8px; font: inherit; font-weight: 600; cursor: pointer; background: #111827; color: #fff; }
  button.secondary { background: #e5e7eb; color: #111827; margin-top: .5rem; }
  .muted { color: #6b7280; font-size: .875rem; margin-top: 1rem; }
  .error { color: #b91c1c; font-size: .875rem; min-height: 1.2em; }
  a { color: #4f46e5; }
  @media (prefers-color-scheme: dark) {
    body { background: #0b0f19; color: #e5e7eb; }
    main { background: #111827; border-color: #1f2937; }
    input { background: #0b0f19; color: #e5e7eb; border-color: #374151; }
    button { background: #e5e7eb; color: #111827; }
    button.secondary { background: #374151; color: #e5e7eb; }
    .muted { color: #9ca3af; }
  }
`;

function layout(title: string, body: string): string {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>${title}</title>
  <style>${styles}</style>
</head>
<body>
  <main>${body}</main>
</body>
</html>`;
}

const authFormScript = (endpoint: string, fallbackPath: string) => `
  const form = document.getElementById("auth-form");
  const error = document.getElementById("error");
  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    error.textContent = "";
    const data = Object.fromEntries(new FormData(form));
    const response = await fetch(${JSON.stringify(endpoint)}, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify(data),
      credentials: "same-origin",
    });
    if (!response.ok) {
      const body = await response.json().catch(() => ({}));
      error.textContent = body.message ?? "Something went wrong. Please try again.";
      return;
    }
    const params = new URLSearchParams(location.search);
    if (params.has("client_id")) {
      location.href = "/api/auth/oauth2/authorize?" + params.toString();
    } else {
      location.href = ${JSON.stringify(fallbackPath)};
    }
  });
`;

export const signInPage = layout(
  "Sign in",
  `<h1>Sign in to Stockroom Notes</h1>
  <form id="auth-form">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="email" required>
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="current-password" required>
    <button type="submit">Sign in</button>
    <p class="error" id="error" role="alert"></p>
    <p class="muted">New here? <a id="sign-up-link" href="/sign-up">Create an account</a></p>
  </form>
  <script>
    document.getElementById("sign-up-link").href = "/sign-up" + location.search;
    ${authFormScript("/api/auth/sign-in/email", "/")}
  </script>`,
);

export const signUpPage = layout(
  "Create an account",
  `<h1>Create your Stockroom account</h1>
  <form id="auth-form">
    <label for="name">Name</label>
    <input id="name" name="name" type="text" autocomplete="name" required>
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="email" required>
    <label for="password">Password</label>
    <input id="password" name="password" type="password" autocomplete="new-password" minlength="8" required>
    <button type="submit">Create account</button>
    <p class="error" id="error" role="alert"></p>
    <p class="muted">Already have an account? <a id="sign-in-link" href="/sign-in">Sign in</a></p>
  </form>
  <script>
    document.getElementById("sign-in-link").href = "/sign-in" + location.search;
    ${authFormScript("/api/auth/sign-up/email", "/")}
  </script>`,
);

export const consentPage = layout(
  "Authorize access",
  `<h1>Authorize access</h1>
  <p><strong id="client-name">This application</strong> wants to use your Stockroom notes on your behalf.</p>
  <p class="muted">Signed-in users only see the notes that belong to them. You can approve or deny this request.</p>
  <button id="approve" type="button">Approve</button>
  <button id="deny" class="secondary" type="button">Deny</button>
  <p class="error" id="error" role="alert"></p>
  <script>
    const params = Object.fromEntries(new URLSearchParams(location.search));
    const clientName = params.client_name ?? params.client_id ?? "This application";
    document.getElementById("client-name").textContent = clientName;
    const error = document.getElementById("error");
    async function decide(accept) {
      error.textContent = "";
      const response = await fetch("/api/auth/oauth2/consent", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          ...params,
          consentCode: params.consentCode ?? params.consent_code,
          accept,
        }),
        credentials: "same-origin",
      });
      if (!response.ok) {
        const body = await response.json().catch(() => ({}));
        error.textContent = body.message ?? "The consent decision could not be saved.";
        return;
      }
      const body = await response.json().catch(() => ({}));
      location.href = body.url ?? body.redirect_uri ?? "/";
    }
    document.getElementById("approve").addEventListener("click", () => decide(true));
    document.getElementById("deny").addEventListener("click", () => decide(false));
  </script>`,
);

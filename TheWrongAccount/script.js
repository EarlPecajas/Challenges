const form = document.getElementById("login-form");
const formMessage = document.getElementById("form-message");
const submitButton = document.getElementById("submit-button");
const dashboard = document.getElementById("dashboard");
const authCard = document.querySelector(".auth-card");

function createDetail(label, value) {
  const wrapper = document.createElement("div");
  const heading = document.createElement("p");
  const content = document.createElement("p");

  heading.className = "detail-label";
  heading.textContent = label;
  content.className = "detail-value";
  content.textContent = value;
  wrapper.append(heading, content);
  return wrapper;
}

function showDashboard(result) {
  const { account } = result;
  const top = document.createElement("div");
  const headingGroup = document.createElement("div");
  const eyebrow = document.createElement("p");
  const heading = document.createElement("h2");
  const subtitle = document.createElement("p");
  const badge = document.createElement("span");
  const details = document.createElement("div");
  const notice = document.createElement("p");
  const signOut = document.createElement("button");

  top.className = "dashboard-top";
  headingGroup.append(eyebrow, heading, subtitle);
  eyebrow.className = "eyebrow";
  eyebrow.textContent = "NORTHSTAR WORKSPACE";
  heading.textContent = `Welcome, ${account.name}`;
  subtitle.textContent = account.title;
  badge.className = "account-badge";
  badge.textContent = account.role;
  top.append(headingGroup, badge);

  details.className = "account-details";
  details.append(
    createDetail("Department", account.department),
    createDetail("Employee ID", account.employeeId),
    createDetail("Username", account.username),
    createDetail("Access", account.role),
  );

  notice.className = "dashboard-notice";
  notice.textContent = result.notice;
  dashboard.replaceChildren(top, details, notice);

  if (result.flag) {
    const panel = document.createElement("div");
    const label = document.createElement("p");
    const line = document.createElement("div");
    const flag = document.createElement("code");
    const copy = document.createElement("button");

    panel.className = "flag-panel";
    label.textContent = "Restricted project record";
    line.className = "flag-line";
    flag.className = "flag-value";
    flag.textContent = result.flag;
    copy.className = "flag-copy";
    copy.type = "button";
    copy.textContent = "Copy";
    copy.addEventListener("click", async () => {
      try {
        await navigator.clipboard.writeText(result.flag);
        copy.textContent = "Copied";
      } catch (error) {
        copy.textContent = "Copy unavailable";
      }
    });
    line.append(flag, copy);
    panel.append(label, line);
    dashboard.append(panel);
  }

  signOut.className = "sign-out";
  signOut.type = "button";
  signOut.textContent = "Sign out";
  signOut.addEventListener("click", () => {
    dashboard.hidden = true;
    dashboard.replaceChildren();
    authCard.hidden = false;
    form.reset();
    formMessage.textContent = "";
    document.getElementById("username").focus();
  });
  dashboard.append(signOut);

  authCard.hidden = true;
  dashboard.hidden = false;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  formMessage.textContent = "";
  submitButton.disabled = true;

  try {
    const response = await fetch("/api/wrong-account/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        username: form.elements.username.value,
        password: form.elements.password.value,
      }),
    });
    const result = await response.json();

    if (!response.ok) {
      formMessage.textContent = result.error || "Unable to sign in. Please try again.";
      return;
    }

    showDashboard(result);
  } catch (error) {
    formMessage.textContent = "The sign-in service is unavailable. Please try again.";
  } finally {
    submitButton.disabled = false;
  }
});

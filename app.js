const pages = {
  page1: document.getElementById("page1"),
  page2: document.getElementById("page2"),
  page3: document.getElementById("page3"),
  page3No: document.getElementById("page3-no"),
  page4: document.getElementById("page4"),
  pageFinal: document.getElementById("pageFinal"),
};

const responses = {
  "زعلانة مني؟": null,
  "رأيك": null,
};

// البريد اللي تود إرسال الردود إليه.
// (ضع هنا بريدك الفعلي إذا أردت أن يعمل هذا تلقائياً)
const ownerEmail = "yousefalfarajat@gmail.com";

let currentPage = "page1";
const historyStack = [];

function showPage(pageKey) {
  Object.values(pages).forEach((page) => page.classList.remove("active"));
  const page = pages[pageKey];
  if (!page) return;
  page.classList.add("active");
  currentPage = pageKey;
}

function navigateTo(pageKey) {
  if (pageKey === currentPage) return;
  historyStack.push(currentPage);
  showPage(pageKey);
  if (pageKey === "pageFinal") {
    showFinalResponses();
  }
}

function goBack() {
  const previous = historyStack.pop();
  if (!previous) return;
  showPage(previous);
}

function getResponsesText() {
  const lines = [];
  Object.entries(responses).forEach(([question, answer]) => {
    if (answer == null || answer === "") return;
    lines.push(`${question}\n${answer}`);
  });
  return lines.join("\n\n");
}

function showFinalResponses() {
  const text = getResponsesText();
  const container = document.getElementById("finalResponses");
  if (!container) return;

  if (!text) {
    container.classList.add("hidden");
    return;
  }

  container.classList.remove("hidden");
  container.innerHTML = text
    .split("\n\n")
    .map((block) => `<p>${escapeHtml(block).replace(/\n/g, "<br>")}</p>`)
    .join("");
}

function setSendStatus(message, type = "info") {
  const statusEl = document.getElementById("sendStatus");
  if (!statusEl) return;
  statusEl.textContent = message || "";
  statusEl.className = "status";
  if (type === "success") statusEl.classList.add("status--success");
  if (type === "error") statusEl.classList.add("status--error");
}

function getGmailComposeUrl(subject, body) {
  const params = new URLSearchParams({
    view: "cm",
    fs: "1",
    to: ownerEmail,
    su: subject || "إجابات",
    body: body || "",
  });
  return `https://mail.google.com/mail/?${params.toString()}`;
}

function getMailtoUrl(subject, body) {
  const params = new URLSearchParams({
    subject: subject || "إجابات",
    body: body || "",
  });
  return `mailto:${ownerEmail}?${params.toString()}`;
}

function copyResponsesToClipboard() {
  const text = getResponsesText();
  if (!text) return;

  const openGmail = () => {
    const gmailUrl = getGmailComposeUrl("إجابات", text);
    window.open(gmailUrl, "_blank");
  };

  navigator.clipboard
    .writeText(text)
    .then(() => {
      alert("تم نسخ الإجابات. سيتم فتح Gmail لإرسالها.");
      openGmail();
    })
    .catch(() => {
      alert("تعذر نسخ الإجابات تلقائياً. سيتم فتح Gmail لتتمكن من اللصق.");
      openGmail();
    });
}

async function sendResponsesViaEmailJs() {
  const body = getResponsesText();
  if (!body) return { success: false, message: "لا توجد إجابات" };

  showFinalResponses();

  // 1) Configure your EmailJS settings (sign up at https://www.emailjs.com)
  // 2) Create an email service (e.g., service_gmail) and a template (e.g., template_q8e3f9)
  // 3) Replace the placeholders below with your real IDs.
  const serviceId = "ms20092011";
  const templateId = "template_oot72og";

  // Ensure EmailJS is loaded.
  if (!window.emailjs || typeof emailjs.send !== "function") {
    return { success: false, message: "مكتبة EmailJS غير محملة. تأكد من اتصال الإنترنت أو فتح الصفحة عبر http/https." };
  }

  // The template should contain variables (e.g., {{subject}}, {{message}}, {{to_email}}) and should be configured to send to your inbox.
  // If your template does not include {{to_email}}, set the recipient in EmailJS dashboard.
  const templateParams = {
    to_email: ownerEmail,
    subject: "إجابات",
    message: body,
  };

  try {
    const result = await emailjs.send(serviceId, templateId, templateParams);
    if (result.status === 200) {
      return { success: true };
    }
    return { success: false, message: "فشل الإرسال" };
  } catch (error) {
    console.error("EmailJS error", error);
    return { success: false, message: error.text || error.message || "خطأ غير معروف" };
  }
}

async function sendResponsesViaFormSubmit() {
  const body = getResponsesText();
  if (!body) return { success: false, message: "لا توجد إجابات" };
  if (!ownerEmail) return { success: false, message: "لم يتم ضبط بريد المستلم (ownerEmail)" };

  const formData = new FormData();
  formData.append("_subject", "إجابات");
  formData.append("message", body);
  formData.append("_captcha", "false");

  try {
    const response = await fetch(
      `https://formsubmit.co/ajax/${encodeURIComponent(ownerEmail)}`,
      {
        method: "POST",
        body: formData,
      }
    );
    const json = await response.json();
    if (response.ok && json.success) {
      return { success: true };
    }
    return { success: false, message: json.message || "فشل إرسال FormSubmit" };
  } catch (error) {
    console.error("FormSubmit error", error);
    return { success: false, message: error.message || "خطأ غير معروف" };
  }
}

async function sendResponsesNow() {
  const body = getResponsesText();
  if (!body) return;

  showFinalResponses();
  setSendStatus("جاري إرسال الإجابات...", "info");

  // Try sending via EmailJS (most reliable client-side email delivery)
  const emailResult = await sendResponsesViaEmailJs();
  if (emailResult.success) {
    setSendStatus(
      "تم إرسال الإجابات إلى بريدك. تأكد من صندوق الوارد/البريد غير المرغوب.",
      "success"
    );
    return;
  }

  // If EmailJS fails, attempt FormSubmit as a fallback.
  setSendStatus(
    `EmailJS فشل: ${emailResult.message} — سأحاول إرسال النسخة بواسطة FormSubmit...`,
    "error"
  );

  const formResult = await sendResponsesViaFormSubmit();
  if (formResult.success) {
    setSendStatus(
      "تم إرسال الإجابات عبر FormSubmit. تأكد من صندوق الوارد/البريد غير المرغوب.",
      "success"
    );
    return;
  }

  const mailtoUrl = getMailtoUrl("إجابات", body);
  setSendStatus(
    `لم يتمكن النظام من إرسال الإجابات تلقائياً. (EmailJS: ${emailResult.message}; FormSubmit: ${formResult.message}). سيتم فتح تطبيق البريد لإرسالها يدوياً.`,
    "error"
  );

  window.location.href = mailtoUrl;
}



function downloadResponses() {
  const body = getResponsesText();
  if (!body) return;

  showFinalResponses();

  const blob = new Blob([body], { type: "text/plain;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "answers.txt";
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}

function resetFlow() {
  document.getElementById("txtReason").value = "";
  responses["زعلانة مني؟"] = null;
  responses["رأيك"] = null;
  historyStack.length = 0;
  setSendStatus("", "info");
  showPage("page1");
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/\"/g, "&quot;")
    .replace(/\'/g, "&#39;");
}

// Page navigation
const btnBacks = document.querySelectorAll(".btnBack");
btnBacks.forEach((btn) => btn.addEventListener("click", goBack));

// Page 1 -> Page 2
document.getElementById("btnPage1Next").addEventListener("click", () => {
  navigateTo("page2");
});

// Page 2 -> Page 3
document.getElementById("btnPage2Next").addEventListener("click", () => {
  navigateTo("page3");
});

// Page 3 answers
document.getElementById("btnAnswerYes").addEventListener("click", () => {
  responses["زعلانة مني؟"] = "اه كثير";
  navigateTo("page4");
});

document.getElementById("btnAnswerNo").addEventListener("click", () => {
  responses["زعلانة مني؟"] = "لا مافي";
  navigateTo("page3No");
});

// Page 3No -> Final
document.getElementById("btnPage3NoNext").addEventListener("click", () => {
  navigateTo("pageFinal");
});

// Page 4 -> Final (submit reason)
document.getElementById("btnSubmitReason").addEventListener("click", () => {
  const txt = document.getElementById("txtReason").value.trim();
  responses["رأيك"] = txt || "(لم يتم إدخال رأي)";
  navigateTo("pageFinal");
});

document.getElementById("btnCopyForManual").addEventListener("click", () => {
  copyResponsesToClipboard();
});

// Ensure initial render
showPage("page1");

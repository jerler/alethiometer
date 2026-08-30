const AI_MODE_STORAGE_KEY = "alethiometer:ai-mode";

function canUseLocalStorage() {
  try {
    const testKey = `${AI_MODE_STORAGE_KEY}:test`;
    localStorage.setItem(testKey, "1");
    localStorage.removeItem(testKey);
    return true;
  } catch {
    return false;
  }
}

function readStoredPreference() {
  if (!canUseLocalStorage()) return false;
  return localStorage.getItem(AI_MODE_STORAGE_KEY) === "true";
}

function storePreference(enabled) {
  if (!canUseLocalStorage()) return;
  localStorage.setItem(AI_MODE_STORAGE_KEY, String(enabled));
}

function createInterpretationShell() {
  const section = document.createElement("section");
  section.className = "ai-interpretation";
  section.setAttribute("aria-labelledby", "aiInterpretationTitle");
  section.innerHTML = `
    <div class="ai-interpretation-heading">
      <span class="ai-interpretation-mark" aria-hidden="true">✦</span>
      <h3 id="aiInterpretationTitle">AI Interpretation</h3>
    </div>
    <div class="ai-interpretation-body" data-ai-interpretation-body></div>
  `;
  return section;
}

function paragraphsFromText(text) {
  return String(text)
    .split(/\n{2,}/)
    .map((paragraph) => paragraph.trim())
    .filter(Boolean);
}

export function createAiMode({ toggleEl, descriptionEl, announceStatus = () => {} }) {
  let enabled = readStoredPreference();
  let activeController = null;

  function syncToggle() {
    if (!toggleEl) return;
    toggleEl.checked = enabled;
    toggleEl.setAttribute("aria-checked", String(enabled));
  }

  function setEnabled(nextEnabled, { persist = true } = {}) {
    enabled = Boolean(nextEnabled);
    syncToggle();
    if (persist) storePreference(enabled);
  }

  function bindEvents() {
    if (!toggleEl) return;
    syncToggle();
    toggleEl.addEventListener("change", () => {
      setEnabled(toggleEl.checked);
      announceStatus(`AI Mode ${toggleEl.checked ? "on" : "off"}`);
    });
  }

  function abortInterpretation() {
    activeController?.abort();
    activeController = null;
  }

  function showLoading(entryEl) {
    const shell = createInterpretationShell();
    shell.dataset.state = "loading";
    shell.querySelector("[data-ai-interpretation-body]").innerHTML = `
      <p class="ai-interpretation-status">Drawing the symbols together…</p>
    `;
    entryEl.appendChild(shell);
    announceStatus("AI interpretation is being generated");
    return shell;
  }

  function showError(shell, message) {
    if (!shell) return;
    shell.dataset.state = "error";
    shell.querySelector("[data-ai-interpretation-body]").innerHTML = `
      <p class="ai-interpretation-status"></p>
    `;
    shell.querySelector(".ai-interpretation-status").textContent = message;
  }

  function showSuccess(shell, interpretation) {
    if (!shell) return;
    shell.dataset.state = "success";
    const body = shell.querySelector("[data-ai-interpretation-body]");
    body.innerHTML = "";

    paragraphsFromText(interpretation).forEach((paragraph) => {
      const p = document.createElement("p");
      p.textContent = paragraph;
      body.appendChild(p);
    });
  }

  async function interpret({ questionDegs, sequence, entryEl }) {
    if (!enabled || !entryEl) return false;

    abortInterpretation();
    const controller = new AbortController();
    activeController = controller;
    const shell = showLoading(entryEl);

    const answer = sequence.map(({ symbol, turns }) => ({
      deg: symbol.deg,
      depth: turns >= 3 ? "deep" : turns === 2 ? "secondary" : "primary",
    }));

    try {
      const response = await fetch("/api/interpret", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          question: questionDegs,
          answer,
        }),
      });

      const data = await response.json().catch(() => ({}));

      if (!response.ok) {
        const message =
          response.status === 429
            ? "The AI reader has reached its free usage limit. Your reading is still available above for your own interpretation."
            : data?.message ||
              "The AI interpretation could not be completed. Your reading is still available above.";
        showError(shell, message);
        announceStatus("AI interpretation unavailable");
        return false;
      }

      if (!data?.interpretation) throw new Error("Missing interpretation");

      showSuccess(shell, data.interpretation);
      announceStatus("AI interpretation finished");
      return true;
    } catch (error) {
      if (error?.name === "AbortError") {
        shell.remove();
        return false;
      }

      showError(
        shell,
        "The AI interpretation could not be completed. Your reading is still available above.",
      );
      announceStatus("AI interpretation unavailable");
      return false;
    } finally {
      if (activeController === controller) activeController = null;
    }
  }

  if (descriptionEl) {
    descriptionEl.textContent =
      "When enabled, only the symbols in your question and reading are sent to Google's Gemini API after the reading is complete.";
  }

  return {
    bindEvents,
    setEnabled,
    isEnabled: () => enabled,
    interpret,
    abortInterpretation,
  };
}

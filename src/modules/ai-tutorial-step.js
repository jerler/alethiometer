const SVG_NS = "http://www.w3.org/2000/svg";

export function attachAiTutorialStep({ rootEl, aiControlEl, panelUI }) {
  if (!rootEl || !aiControlEl) return;

  const nextBtn = rootEl.querySelector("#tutorialNext");
  const backBtn = rootEl.querySelector("#tutorialBack");
  const rememberButton = rootEl.querySelector("#tutorialRememberButton");
  const progressEl = rootEl.querySelector("#tutorialProgress");
  const titleEl = rootEl.querySelector("#tutorialTitle");
  const bodyEl = rootEl.querySelector("#tutorialBody");
  const maskHolesEl = rootEl.querySelector("#tutorialMaskHoles");
  const outlinesEl = rootEl.querySelector("#tutorialOutlines");
  const cardEl = rootEl.querySelector(".tutorial-card");

  let showingAiStep = false;
  let conclusionSnapshot = null;

  function snapshotConclusion() {
    conclusionSnapshot = {
      progress: progressEl?.textContent ?? "",
      title: titleEl?.innerHTML ?? "",
      body: bodyEl?.innerHTML ?? "",
      backHidden: backBtn?.hidden ?? false,
    };
  }

  function renderTarget() {
    maskHolesEl?.replaceChildren();
    outlinesEl?.replaceChildren();

    const rect = aiControlEl.getBoundingClientRect();
    if (!rect.width || !rect.height) return;

    const padding = 7;
    const left = Math.max(0, rect.left - padding);
    const top = Math.max(0, rect.top - padding);
    const width = Math.min(window.innerWidth - left, rect.width + padding * 2);
    const height = Math.min(window.innerHeight - top, rect.height + padding * 2);

    const hole = document.createElementNS(SVG_NS, "rect");
    hole.setAttribute("x", String(left));
    hole.setAttribute("y", String(top));
    hole.setAttribute("width", String(width));
    hole.setAttribute("height", String(height));
    hole.setAttribute("rx", "18");
    hole.setAttribute("ry", "18");
    hole.setAttribute("fill", "black");
    maskHolesEl?.appendChild(hole);

    const outline = document.createElement("div");
    outline.className = "tutorial-target-outline";
    outline.style.left = `${left}px`;
    outline.style.top = `${top}px`;
    outline.style.width = `${width}px`;
    outline.style.height = `${height}px`;
    outline.style.borderRadius = "18px";
    outlinesEl?.appendChild(outline);

    if (cardEl) {
      cardEl.style.visibility = "visible";
    }
  }

  function showAiStep() {
    snapshotConclusion();
    showingAiStep = true;
    rootEl.dataset.tutorialStep = "ai-mode";

    panelUI.showPanelTab("arms");
    if (panelUI.isMobileLayout()) panelUI.openMobilePanel();

    const match = conclusionSnapshot.progress.match(/Step (\d+) of (\d+)/i);
    if (progressEl) {
      const finalNumber = match ? Number(match[2]) + 1 : null;
      progressEl.textContent = finalNumber
        ? `Step ${finalNumber} of ${finalNumber}`
        : "AI Mode";
    }

    if (titleEl) titleEl.innerHTML = "AI-assisted readings <span aria-hidden=\"true\">✨</span>";
    if (bodyEl) {
      bodyEl.innerHTML = `
        <p>
          Learning to read an alethiometer takes practice. If you would like a little help,
          switch on <strong>AI Mode</strong> before you concentrate.
        </p>
        <p>
          The alethiometer still chooses its answer normally. AI Mode only interprets the
          completed sequence of symbols and their reading depths; it never chooses or changes
          the result.
        </p>
        <p>
          AI Mode is optional, and you can always leave it off to interpret the symbols yourself
          with the Dictionary.
        </p>
      `;
    }

    if (backBtn) backBtn.hidden = false;
    if (nextBtn) nextBtn.textContent = "Finish";

    requestAnimationFrame(() => {
      renderTarget();
      nextBtn?.focus();
    });
  }

  function restoreConclusion() {
    if (!conclusionSnapshot) return;
    showingAiStep = false;
    rootEl.dataset.tutorialStep = "conclusion";
    if (progressEl) progressEl.textContent = conclusionSnapshot.progress;
    if (titleEl) titleEl.innerHTML = conclusionSnapshot.title;
    if (bodyEl) bodyEl.innerHTML = conclusionSnapshot.body;
    if (backBtn) backBtn.hidden = conclusionSnapshot.backHidden;
    maskHolesEl?.replaceChildren();
    outlinesEl?.replaceChildren();
  }

  function interceptFinish(event) {
    if (rootEl.hidden) return;

    if (!showingAiStep && rootEl.dataset.tutorialStep === "conclusion") {
      event.preventDefault();
      event.stopImmediatePropagation();
      showAiStep();
      return;
    }

    if (showingAiStep) {
      // Restore the tutorial's real final step before its own click handler runs.
      // Its internal state is still on the conclusion, so the normal close logic
      // and remember preference behaviour remain unchanged.
      restoreConclusion();
    }
  }

  nextBtn?.addEventListener("click", interceptFinish, true);
  rememberButton?.addEventListener("click", interceptFinish, true);

  backBtn?.addEventListener(
    "click",
    (event) => {
      if (!showingAiStep) return;
      event.preventDefault();
      event.stopImmediatePropagation();
      restoreConclusion();
      requestAnimationFrame(() => nextBtn?.focus());
    },
    true,
  );

  window.addEventListener("resize", () => {
    if (showingAiStep) renderTarget();
  });
}

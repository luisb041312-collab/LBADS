(function () {
  "use strict";

  const $ = (sel, scope) => (scope || document).querySelector(sel);
  const $$ = (sel, scope) => Array.from((scope || document).querySelectorAll(sel));
  const brand = window.__BRAND__ || {};

  function safe(fn, name) {
    try { fn(); } catch (e) { console.warn("[" + name + "]", e); }
  }

  const state = {
    idx: 0,
    history: [], // pasos visitados, para que «Anterior» vuelva al paso real
    answers: {} // negocio, problema, presupuesto, nombre, whatsapp, autorizacion
  };

  // Pasos que no son preguntas (no cuentan en «1 / 3»)
  const NON_QUESTIONS = ["contacto", "final"];

  let steps = [];
  let progressBar, counter, backBtn;

  function currentStep() { return steps[state.idx]; }

  function isQuestion(step) {
    return !NON_QUESTIONS.includes(step.dataset.step);
  }

  function updateChrome() {
    const questions = steps.filter(isQuestion);
    const qIndex = questions.indexOf(currentStep());
    const total = questions.length;

    if (progressBar) {
      let pct = 0;
      const id = currentStep().dataset.step;
      if (id === "contacto" || id === "final") pct = 100;
      else if (qIndex >= 0) pct = Math.round((qIndex / total) * 100);
      progressBar.style.width = pct + "%";
    }
    if (counter) {
      counter.textContent = qIndex >= 0 ? (qIndex + 1) + " / " + total : "";
    }
    // En «final» el «Anterior» va dentro del paso (data-back-inline) para no tapar el texto
    const cur = currentStep().dataset.step;
    if (backBtn) backBtn.hidden = state.idx === 0 || cur === "final";
  }

  function goTo(newIdx, isBack) {
    if (newIdx < 0 || newIdx >= steps.length || newIdx === state.idx) return;
    if (!isBack) state.history.push(state.idx);
    const from = currentStep();
    const to = steps[newIdx];
    from.classList.add("is-leaving");
    from.classList.remove("is-active");
    setTimeout(() => from.classList.remove("is-leaving"), 600);

    state.idx = newIdx;
    to.classList.add("is-active");
    updateChrome();

    if (to.dataset.step === "final") renderFinal();

    // Focus the first input of the new step (slight delay for the transition)
    setTimeout(() => {
      const input = $(".finput", to);
      if (input) input.focus({ preventScroll: true });
    }, 350);
  }

  function validateAndStore(step) {
    const inputs = $$(".finput", step);
    for (const input of inputs) {
      const value = input.value.trim();
      if (input.required && !value) {
        input.classList.add("is-error");
        input.addEventListener("input", () => input.classList.remove("is-error"), { once: true });
        input.focus();
        return false;
      }
      if (input.type === "email" && value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value)) {
        input.classList.add("is-error");
        input.addEventListener("input", () => input.classList.remove("is-error"), { once: true });
        input.focus();
        return false;
      }
      if (input.name) state.answers[input.name] = value;
    }
    // Autorización de datos (Ley 1581 de 2012): casilla obligatoria antes de enviar
    for (const box of $$('input[type="checkbox"][required]', step)) {
      if (!box.checked) {
        const label = box.closest(".fconsent");
        if (label) {
          label.classList.add("is-error");
          box.addEventListener("change", () => label.classList.remove("is-error"), { once: true });
        }
        box.focus();
        return false;
      }
      if (box.name) state.answers[box.name] = "Sí";
    }
    return true;
  }

  function next() {
    if (!validateAndStore(currentStep())) return;
    goTo(state.idx + 1);
  }

  // Guarda el contacto en la hoja de Google antes de salir de la página.
  // Sin brand.registro (la dirección del Apps Script) no envía nada.
  function guardar(a) {
    if (!brand.registro) return;
    const datos = JSON.stringify({
      nombre: a.nombre, whatsapp: a.whatsapp, negocio: a.negocio,
      problema: a.problema, presupuesto: a.presupuesto,
      origen: location.search.slice(1)
    });
    // sendBeacon termina el envío aunque la página ya esté saliendo hacia Calendly
    if (!(navigator.sendBeacon && navigator.sendBeacon(brand.registro, datos))) {
      fetch(brand.registro, { method: "POST", mode: "no-cors", keepalive: true, body: datos }).catch(() => {});
    }
  }

  function renderFinal() {
    const a = state.answers;
    const nameEl = $("[data-final-name]");
    if (nameEl && a.nombre) nameEl.textContent = a.nombre.split(" ")[0];

    const params = new URLSearchParams();
    if (a.nombre) params.set("name", a.nombre);
    // a1 rellena la primera pregunta propia del evento de Calendly (hay que crearla)
    const resumen = [
      a.negocio && "Negocio: " + a.negocio,
      a.problema && "Problema: " + a.problema,
      a.presupuesto && "Publicidad al mes: " + a.presupuesto,
      a.whatsapp && "Celular: " + a.whatsapp
    ].filter(Boolean).join(" | ");
    if (resumen) params.set("a1", resumen);
    const base = brand.calendly || "https://calendly.com/";
    const url = base + (base.includes("?") ? "&" : "?") + params.toString();

    const link = $("[data-calendly]");
    if (link) link.href = url;

    guardar(a);
    // Misma pestaña: una ventana nueva la bloquearía el navegador de Instagram
    setTimeout(() => {
      if (currentStep().dataset.step === "final") location.assign(url);
    }, 1800);
  }

  function initSteps() {
    const funnel = $("[data-funnel]");
    if (!funnel) return;
    steps = $$(".fstep", funnel);
    progressBar = $("[data-progress]");
    counter = $("[data-counter]");
    backBtn = $("[data-back]");

    // Next buttons
    $$("[data-next]").forEach(btn => btn.addEventListener("click", next));

    // Option cards: store the answer, mark it, advance after a beat
    steps.forEach(step => {
      $$(".foption", step).forEach(opt => {
        opt.addEventListener("click", () => {
          $$(".foption", step).forEach(o => o.classList.remove("is-selected"));
          opt.classList.add("is-selected");
          state.answers[step.dataset.step] = opt.dataset.value || opt.textContent.trim();

          setTimeout(() => {
            if (currentStep() !== step) return;
            goTo(state.idx + 1);
          }, 320);
        });
      });
    });

    // Back
    const goBack = () => {
      const prev = state.history.length ? state.history.pop() : state.idx - 1;
      goTo(prev, true);
    };
    if (backBtn) backBtn.addEventListener("click", goBack);
    $$("[data-back-inline]").forEach(b => b.addEventListener("click", goBack));

    // Enter avanza (menos en el paso final, donde el botón es un enlace)
    document.addEventListener("keydown", e => {
      if (e.key !== "Enter") return;
      const step = currentStep();
      if (step.dataset.step === "final") return;
      // Enter sobre una opción = elegirla (antes saltaba la pregunta sin guardar respuesta)
      const opt = e.target.closest && e.target.closest(".foption");
      if (opt) { e.preventDefault(); opt.click(); return; }
      // En pasos con opciones, Enter solo avanza desde un campo de texto
      if ($$(".foption", step).length && !(e.target.closest && e.target.closest(".finput"))) return;
      e.preventDefault();
      next();
    });

    updateChrome();
  }

  function boot() {
    safe(initSteps, "initSteps");
    document.documentElement.classList.add("is-ready");
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();

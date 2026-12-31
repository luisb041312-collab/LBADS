(function () {
  "use strict";
  window.__BRAND__ = {
    name: "Luis Barrios",
    tagline: "Especialista en adquisición de clientes",
    email: "luis@lbads.co",

    // Enlace real del evento de Calendly (llamada de 30 min).
    calendly: "https://calendly.com/luis-lbads/30min",

    // Dirección del Apps Script que guarda los contactos en la hoja de Google.
    // Vacío = no se guarda nada. Hoja: «Contactos formulario LB Ads».
    registro: "https://script.google.com/macros/s/AKfycbzWa_gWj_oTl-i21ONVkaceBHyGbWY9W5GBKf0WiUAV6JAMEpf1gHvkcxqTFPfgiTJh/exec",

    // Preguntas del funnel en orden (ids de los data-step de aplicar.html)
    funnelSteps: ["negocio", "problema", "presupuesto", "contacto", "final"]
  };
})();

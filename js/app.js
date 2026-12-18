(function () {
  "use strict";
  var DATA = window.QUOTEBOOK_DATA;
  var STORAGE_KEY = "quotebook.bookings.v1";

  var state = {
    trade: DATA.trades[0].id,
    service: null,
    sizeIndex: 1,
    extras: {},
    frequency: "once",
    dateISO: null,
    slot: null,
    bookings: loadBookings()
  };

  var el = {};
  ["tradeTabs","serviceGrid","sizeSelect","sizeLabel","extrasList","frequencySelect",
   "dateStrip","slotGrid","slotHint","summaryService","summaryWhen","priceLines",
   "totalPrice","totalNote","depositLine","durationLine","confirmBtn","confirmHint",
   "customerName","customerPhone","customerEmail","customerPostcode","customerNotes",
   "confirmation","confRef","confDetails","copyMessageBtn","bookAnotherBtn","copyFeedback",
   "bookingsList","bookingsEmpty","bookingCount"].forEach(function (id) {
    el[id] = document.getElementById(id);
  });

  function loadBookings() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (e) { return []; }
  }
  function saveBookings() {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(state.bookings)); } catch (e) {}
  }
  function money(n) { return "£" + Math.round(n).toLocaleString("en-GB"); }
  function esc(s) {
    return String(s == null ? "" : s).replace(/[&<>"']/g, function (c) {
      return { "&":"&amp;", "<":"&lt;", ">":"&gt;", '"':"&quot;", "'":"&#39;" }[c];
    });
  }
  function serviceById(id) {
    for (var i = 0; i < DATA.services.length; i++) {
      if (DATA.services[i].id === id) return DATA.services[i];
    }
    return null;
  }
  function fmtDate(iso) {
    var d = new Date(iso + "T12:00:00");
    return d.toLocaleDateString("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
  }
  function fmtDuration(mins) {
    if (mins < 60) return mins + " minutes";
    var h = Math.floor(mins / 60), m = mins % 60;
    return h + (h === 1 ? " hour" : " hours") + (m ? " " + m + " mins" : "");
  }

  /* Deterministic "already booked" diary: same service+date+slot always
     gives the same answer, so availability feels real without a server. */
  function hashCode(str) {
    var h = 0;
    for (var i = 0; i < str.length; i++) { h = ((h << 5) - h + str.charCodeAt(i)) | 0; }
    return Math.abs(h);
  }
  function slotTaken(serviceId, dateISO, slot) {
    var mine = state.bookings.some(function (b) {
      return b.serviceId === serviceId && b.dateISO === dateISO && b.slot === slot;
    });
    if (mine) return true;
    return hashCode(serviceId + "|" + dateISO + "|" + slot) % 10 < 3; /* ~30% pre-booked */
  }

  function quote() {
    var svc = state.service;
    if (!svc) return null;
    var size = svc.sizes[Math.min(state.sizeIndex, svc.sizes.length - 1)];
    var baseLine = Math.round(svc.base * size[1]);
    var extrasTotal = 0, chosenExtras = [];
    svc.extras.forEach(function (extra, i) {
      if (state.extras[i]) { extrasTotal += extra[1]; chosenExtras.push(extra); }
    });
    var subtotal = baseLine + extrasTotal;
    var rate = DATA.frequencyDiscounts[state.frequency] || 0;
    var discount = Math.round(subtotal * rate);
    return {
      sizeLabel: size[0], baseLine: baseLine, extras: chosenExtras,
      extrasTotal: extrasTotal, subtotal: subtotal, rate: rate,
      discount: discount, total: subtotal - discount,
      deposit: Math.round((subtotal - discount) * 0.2)
    };
  }

  function renderTrades() {
    el.tradeTabs.innerHTML = DATA.trades.map(function (t) {
      return '<button type="button" role="tab" class="trade-tab" data-trade="' + t.id +
        '" aria-selected="' + (t.id === state.trade) + '">' + t.icon + " " + esc(t.label) + "</button>";
    }).join("");
    Array.prototype.forEach.call(el.tradeTabs.querySelectorAll("[data-trade]"), function (btn) {
      btn.addEventListener("click", function () {
        state.trade = btn.getAttribute("data-trade");
        renderTrades(); renderServices();
      });
    });
  }

  function renderServices() {
    var list = DATA.services.filter(function (s) { return s.trade === state.trade; });
    el.serviceGrid.innerHTML = list.map(function (s) {
      var selected = state.service && state.service.id === s.id;
      return '<button type="button" class="service-card' + (selected ? " is-selected" : "") +
        '" data-service="' + s.id + '" aria-pressed="' + !!selected + '">' +
        "<h3>" + esc(s.name) + "</h3><p>" + esc(s.blurb) + "</p>" +
        '<span class="service-meta"><span class="from">' +
        (s.base === 0 ? "Free visit" : "from " + money(s.base)) +
        '</span><span class="mins">≈ ' + fmtDuration(s.minutes) + "</span></span></button>";
    }).join("");
    Array.prototype.forEach.call(el.serviceGrid.querySelectorAll("[data-service]"), function (btn) {
      btn.addEventListener("click", function () { selectService(btn.getAttribute("data-service")); });
    });
  }

  function selectService(id) {
    state.service = serviceById(id);
    state.extras = {};
    state.sizeIndex = Math.min(1, state.service.sizes.length - 1);
    state.slot = null;
    renderServices(); renderSizes(); renderExtras(); renderSlots(); update();
  }

  function renderSizes() {
    var svc = state.service;
    el.sizeLabel.textContent = svc ? svc.sizeLabel : "Size";
    el.sizeSelect.innerHTML = svc ? svc.sizes.map(function (size, i) {
      var price = svc.base === 0 ? "free" : money(svc.base * size[1]);
      return '<option value="' + i + '"' + (i === state.sizeIndex ? " selected" : "") + ">" +
        esc(size[0]) + " — " + price + "</option>";
    }).join("") : '<option value="">Choose a service first</option>';
    el.sizeSelect.disabled = !svc;
  }

  function renderExtras() {
    var svc = state.service;
    el.extrasList.innerHTML = svc ? svc.extras.map(function (extra, i) {
      return '<label class="extra"><input type="checkbox" data-extra="' + i + '"' +
        (state.extras[i] ? " checked" : "") + "><span>" + esc(extra[0]) +
        "<small>+" + money(extra[1]) + "</small></span></label>";
    }).join("") : '<p class="hint">Extras appear once you choose a service.</p>';
    Array.prototype.forEach.call(el.extrasList.querySelectorAll("[data-extra]"), function (box) {
      box.addEventListener("change", function () {
        state.extras[box.getAttribute("data-extra")] = box.checked;
        update();
      });
    });
  }

  function renderDates() {
    var html = "";
    for (var i = 1; i <= 14; i++) {
      var d = new Date(); d.setDate(d.getDate() + i);
      var iso = d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
        "-" + String(d.getDate()).padStart(2, "0");
      html += '<button type="button" class="date-btn' + (iso === state.dateISO ? " is-selected" : "") +
        '" data-date="' + iso + '"><small>' +
        d.toLocaleDateString("en-GB", { weekday: "short" }) + "</small><strong>" + d.getDate() +
        "</strong><small>" + d.toLocaleDateString("en-GB", { month: "short" }) + "</small></button>";
    }
    el.dateStrip.innerHTML = html;
    Array.prototype.forEach.call(el.dateStrip.querySelectorAll("[data-date]"), function (btn) {
      btn.addEventListener("click", function () {
        state.dateISO = btn.getAttribute("data-date");
        state.slot = null;
        renderDates(); renderSlots(); update();
      });
    });
  }

  function renderSlots() {
    if (!state.service || !state.dateISO) {
      el.slotGrid.innerHTML = '<p class="hint">Choose a service and a date to see available times.</p>';
      return;
    }
    el.slotGrid.innerHTML = DATA.slots.map(function (slot) {
      var taken = slotTaken(state.service.id, state.dateISO, slot);
      return '<button type="button" class="slot-btn' + (slot === state.slot ? " is-selected" : "") +
        '" data-slot="' + slot + '"' + (taken ? " disabled" : "") + ">" + slot +
        (taken ? " · booked" : "") + "</button>";
    }).join("");
    Array.prototype.forEach.call(el.slotGrid.querySelectorAll("[data-slot]"), function (btn) {
      btn.addEventListener("click", function () {
        state.slot = btn.getAttribute("data-slot");
        renderSlots(); update();
      });
    });
  }

  function detailsValid(showErrors) {
    var checks = [
      ["customerName", el.customerName.value.trim().length >= 2],
      ["customerPhone", el.customerPhone.value.replace(/\D/g, "").length >= 7],
      ["customerEmail", el.customerEmail.value.trim() === "" ||
        /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(el.customerEmail.value.trim())],
      ["customerPostcode", el.customerPostcode.value.trim().length >= 3]
    ];
    var ok = true;
    checks.forEach(function (pair) {
      if (!pair[1]) ok = false;
      if (showErrors) {
        var err = document.querySelector('[data-error-for="' + pair[0] + '"]');
        if (err) err.hidden = pair[1];
      }
    });
    return ok;
  }

  function update() {
    var svc = state.service, q = quote();
    el.summaryService.textContent = svc ? svc.name + " · " + q.sizeLabel : "Choose a service to begin";
    el.summaryWhen.textContent = (state.dateISO && state.slot)
      ? fmtDate(state.dateISO) + " at " + state.slot
      : "No date or time selected yet";

    if (!q) {
      el.priceLines.innerHTML = "";
      el.totalPrice.textContent = "£0";
      el.durationLine.textContent = "";
    } else {
      var lines = "<div><dt>" + esc(svc.name) + " (" + esc(q.sizeLabel) + ")</dt><dd>" +
        (q.baseLine === 0 ? "Free" : money(q.baseLine)) + "</dd></div>";
      q.extras.forEach(function (extra) {
        lines += "<div><dt>+ " + esc(extra[0]) + "</dt><dd>" + money(extra[1]) + "</dd></div>";
      });
      if (q.discount > 0) {
        lines += '<div class="discount"><dt>Recurring discount (' +
          Math.round(q.rate * 100) + "%)</dt><dd>−" + money(q.discount) + "</dd></div>";
      }
      el.priceLines.innerHTML = lines;
      el.totalPrice.textContent = q.total === 0 ? "Free" : money(q.total);
      el.durationLine.textContent = "Estimated visit length: " + fmtDuration(svc.minutes) + ".";
      el.depositLine.textContent = q.total === 0
        ? "This visit is free — nothing to pay."
        : "Pay nothing today — a 20% deposit (" + money(q.deposit) + ") secures the slot once confirmed.";
    }
    el.totalNote.textContent = state.frequency === "once" ? "one-off" : "per visit";

    var ready = !!(svc && state.dateISO && state.slot && detailsValid(false));
    el.confirmBtn.disabled = !ready;
    el.confirmHint.textContent = ready
      ? "Everything looks good — confirm to get your booking reference."
      : "Pick a service, a date and a time, then add your name, phone and postcode.";

    var done = [!!svc, !!svc, !!(state.dateISO && state.slot), detailsValid(false)];
    Array.prototype.forEach.call(document.querySelectorAll("[data-step-dot]"), function (dot, i) {
      dot.classList.toggle("is-done", done[i]);
      dot.classList.toggle("is-active", !done[i] && (i === 0 || done[i - 1]));
    });
    renderBookings();
  }

  function makeReference() {
    var chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789", tail = "";
    for (var i = 0; i < 5; i++) tail += chars[Math.floor(Math.random() * chars.length)];
    var d = new Date();
    return "QB-" + d.getFullYear() + String(d.getMonth() + 1).padStart(2, "0") +
      String(d.getDate()).padStart(2, "0") + "-" + tail;
  }

  var lastBooking = null;
  function confirmBooking() {
    if (!detailsValid(true)) return;
    var svc = state.service, q = quote();
    if (!svc || !state.dateISO || !state.slot) return;
    if (slotTaken(svc.id, state.dateISO, state.slot)) {
      el.confirmHint.textContent = "Sorry — that slot has just been taken. Please pick another time.";
      state.slot = null; renderSlots(); update(); return;
    }
    var booking = {
      ref: makeReference(),
      serviceId: svc.id, serviceName: svc.name, sizeLabel: q.sizeLabel,
      extras: q.extras.map(function (e) { return e[0]; }),
      frequency: state.frequency, total: q.total, deposit: q.deposit,
      dateISO: state.dateISO, slot: state.slot, minutes: svc.minutes,
      name: el.customerName.value.trim(), phone: el.customerPhone.value.trim(),
      email: el.customerEmail.value.trim(), postcode: el.customerPostcode.value.trim(),
      notes: el.customerNotes.value.trim(), createdAt: new Date().toISOString()
    };
    state.bookings.unshift(booking);
    saveBookings();
    lastBooking = booking;
    el.confRef.textContent = booking.ref;
    el.confDetails.innerHTML =
      "<p><strong>" + esc(booking.serviceName) + "</strong> (" + esc(booking.sizeLabel) + ")</p>" +
      (booking.extras.length ? "<p>Extras: " + esc(booking.extras.join(", ")) + "</p>" : "") +
      "<p>When: <strong>" + esc(fmtDate(booking.dateISO)) + " at " + esc(booking.slot) +
      "</strong> (≈ " + fmtDuration(booking.minutes) + ")</p>" +
      "<p>Total: <strong>" + (booking.total === 0 ? "Free" : money(booking.total)) + "</strong>" +
      (booking.total ? " · deposit on confirmation " + money(booking.deposit) : "") + "</p>" +
      "<p>For: " + esc(booking.name) + " · " + esc(booking.phone) + " · " + esc(booking.postcode) + "</p>";
    el.confirmation.hidden = false;
    el.copyFeedback.textContent = "";
    el.confirmation.scrollIntoView({ behavior: "smooth", block: "start" });
    state.slot = null;
    renderSlots(); update();
  }

  function bookingMessage(b) {
    return "Hello, I have just booked with QuoteBook.\n" +
      "Reference: " + b.ref + "\n" +
      "Service: " + b.serviceName + " (" + b.sizeLabel + ")\n" +
      (b.extras.length ? "Extras: " + b.extras.join(", ") + "\n" : "") +
      "When: " + fmtDate(b.dateISO) + " at " + b.slot + "\n" +
      "Total: " + (b.total === 0 ? "Free" : money(b.total)) +
      (b.frequency !== "once" ? " per visit (" + b.frequency + ")" : "") + "\n" +
      "Name: " + b.name + "\nPhone: " + b.phone + "\nPostcode: " + b.postcode +
      (b.notes ? "\nNotes: " + b.notes : "");
  }

  function renderBookings() {
    el.bookingCount.hidden = state.bookings.length === 0;
    el.bookingCount.textContent = state.bookings.length;
    el.bookingsEmpty.hidden = state.bookings.length > 0;
    el.bookingsList.innerHTML = state.bookings.map(function (b) {
      return '<article class="booking-card"><div><h3>' + esc(b.serviceName) + "</h3>" +
        "<p>" + esc(fmtDate(b.dateISO)) + " at " + esc(b.slot) + " · " + esc(b.sizeLabel) + "</p>" +
        "<p>Ref " + esc(b.ref) + " · " + esc(b.name) + " · " + esc(b.postcode) + "</p>" +
        '<p class="price">' + (b.total === 0 ? "Free" : money(b.total)) +
        (b.frequency !== "once" ? " per visit" : "") + "</p></div>" +
        '<button type="button" class="cancel-btn" data-cancel="' + esc(b.ref) + '">Cancel booking</button></article>';
    }).join("");
    Array.prototype.forEach.call(el.bookingsList.querySelectorAll("[data-cancel]"), function (btn) {
      btn.addEventListener("click", function () {
        var ref = btn.getAttribute("data-cancel");
        if (!window.confirm("Cancel booking " + ref + "? The slot will become available again.")) return;
        state.bookings = state.bookings.filter(function (b) { return b.ref !== ref; });
        saveBookings(); renderSlots(); update();
      });
    });
  }

  el.sizeSelect.addEventListener("change", function () {
    state.sizeIndex = parseInt(el.sizeSelect.value, 10) || 0; update();
  });
  el.frequencySelect.addEventListener("change", function () {
    state.frequency = el.frequencySelect.value; update();
  });
  ["customerName","customerPhone","customerEmail","customerPostcode"].forEach(function (id) {
    el[id].addEventListener("input", function () { detailsValid(false); update(); });
    el[id].addEventListener("blur", function () { detailsValid(true); });
  });
  el.confirmBtn.addEventListener("click", confirmBooking);
  el.copyMessageBtn.addEventListener("click", function () {
    if (!lastBooking) return;
    var text = bookingMessage(lastBooking);
    function done() { el.copyFeedback.textContent = "Copied — paste it into WhatsApp or any message app."; }
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  });
  function fallbackCopy(text) {
    var ta = document.createElement("textarea");
    ta.value = text; ta.style.position = "fixed"; ta.style.opacity = "0";
    document.body.appendChild(ta); ta.select();
    try { document.execCommand("copy"); } catch (e) {}
    document.body.removeChild(ta);
  }
  el.bookAnotherBtn.addEventListener("click", function () {
    el.confirmation.hidden = true;
    document.getElementById("book").scrollIntoView({ behavior: "smooth" });
  });

  renderTrades();
  renderServices();
  renderSizes();
  renderExtras();
  renderDates();
  renderSlots();
  update();
})();

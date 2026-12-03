/* ============================================================
   TERRA ROAST - логика страницы
   Без библиотек. Прогрессивное улучшение: без JS работает каталог,
   а корзина и оформление просто недоступны.
   ============================================================ */
(function () {
  "use strict";

  document.documentElement.classList.add("js");

  var CART_KEY = "tr-cart-v1";
  var COOKIE_KEY = "tr-cookie-v1";
  var SHIPPING_COST = 350;
  var FREE_FROM = 2500;

  var $ = function (sel, ctx) { return (ctx || document).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); };

  var money = new Intl.NumberFormat("ru-RU", { maximumFractionDigits: 0 });

  function formatMoney(value) {
    return money.format(value) + " ₽";
  }

  function plural(n, one, few, many) {
    var mod10 = n % 10;
    var mod100 = n % 100;
    if (mod10 === 1 && mod100 !== 11) return one;
    if (mod10 >= 2 && mod10 <= 4 && (mod100 < 12 || mod100 > 14)) return few;
    return many;
  }

  /* ---------------- Товары из разметки ---------------- */
  var cards = $$(".card[data-id]");
  var PRODUCTS = {};
  cards.forEach(function (card) {
    PRODUCTS[card.dataset.id] = {
      id: card.dataset.id,
      name: card.dataset.name,
      price: Number(card.dataset.price),
      img: card.dataset.img || "",
      href: null
    };
    var img = $(".card__media img", card);
    if (img) PRODUCTS[card.dataset.id].img = img.getAttribute("src");
  });

  /* ---------------- Корзина ---------------- */
  var cart = loadCart();

  function loadCart() {
    try {
      var raw = localStorage.getItem(CART_KEY);
      if (!raw) return {};
      var parsed = JSON.parse(raw);
      var clean = {};
      Object.keys(parsed).forEach(function (id) {
        var qty = parseInt(parsed[id], 10);
        if (PRODUCTS[id] && qty > 0 && qty < 100) clean[id] = qty;
      });
      return clean;
    } catch (e) {
      return {};
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_KEY, JSON.stringify(cart));
    } catch (e) { /* приватный режим - молча продолжаем без сохранения */ }
  }

  function cartCount() {
    return Object.keys(cart).reduce(function (sum, id) { return sum + cart[id]; }, 0);
  }

  function cartSubtotal() {
    return Object.keys(cart).reduce(function (sum, id) {
      return sum + PRODUCTS[id].price * cart[id];
    }, 0);
  }

  function shippingFor(subtotal) {
    if (subtotal === 0) return 0;
    return subtotal >= FREE_FROM ? 0 : SHIPPING_COST;
  }

  /* ---------------- Отрисовка корзины ---------------- */
  var cartItemsEl = $("#cartItems");
  var cartEmptyEl = $("#cartEmpty");
  var cartFootEl = $("#cartFoot");
  var cartCountEl = $("#cartCount");
  var checkoutForm = $("#checkoutForm");
  var orderSuccess = $("#orderSuccess");

  function renderCart() {
    var count = cartCount();
    cartCountEl.textContent = count;
    cartCountEl.dataset.empty = count === 0 ? "true" : "false";

    cartItemsEl.innerHTML = "";
    Object.keys(cart).forEach(function (id) {
      var product = PRODUCTS[id];
      var qty = cart[id];
      var li = document.createElement("li");
      li.className = "cart-item";
      li.innerHTML =
        '<div class="cart-item__media"><img src="' + product.img + '" alt="" width="64" height="80" loading="lazy"></div>' +
        '<div class="cart-item__body">' +
          '<p class="cart-item__name"></p>' +
          '<p class="cart-item__meta">250 г · обжарка 26.11</p>' +
          '<div class="cart-item__row">' +
            '<div class="qty">' +
              '<button type="button" data-dec="' + id + '" aria-label="Уменьшить количество">−</button>' +
              '<span>' + qty + '</span>' +
              '<button type="button" data-inc="' + id + '" aria-label="Увеличить количество">+</button>' +
            '</div>' +
            '<span class="cart-item__price">' + formatMoney(product.price * qty) + '</span>' +
          '</div>' +
          '<button class="link-btn" type="button" data-remove="' + id + '">Удалить</button>' +
        '</div>';
      $(".cart-item__name", li).textContent = product.name;
      cartItemsEl.appendChild(li);
    });

    var subtotal = cartSubtotal();
    var shipping = shippingFor(subtotal);
    $("#sumItems").textContent = formatMoney(subtotal);
    $("#sumShipping").textContent = subtotal === 0 ? "-" : (shipping === 0 ? "Бесплатно" : formatMoney(shipping));
    $("#sumTotal").textContent = formatMoney(subtotal + shipping);

    if (count === 0) {
      cartEmptyEl.hidden = false;
      cartItemsEl.hidden = true;
      cartFootEl.hidden = true;
      if (orderSuccess.hidden) checkoutForm.hidden = true;
    } else {
      cartEmptyEl.hidden = true;
      cartItemsEl.hidden = false;
      cartFootEl.hidden = false;
    }
  }

  function addToCart(id) {
    if (!PRODUCTS[id]) return;
    cart[id] = (cart[id] || 0) + 1;
    if (cart[id] > 99) cart[id] = 99;
    saveCart();
    renderCart();
    toast("Добавили: " + PRODUCTS[id].name);
  }

  function changeQty(id, delta) {
    if (!cart[id]) return;
    cart[id] += delta;
    if (cart[id] <= 0) delete cart[id];
    saveCart();
    renderCart();
    if (cartCount() === 0) showCartList();
  }

  /* ---------------- Шторка ---------------- */
  var drawer = $("#cartDrawer");
  var overlay = $("#overlay");
  var cartToggle = $("#cartToggle");
  var lastFocus = null;

  function openDrawer() {
    lastFocus = document.activeElement;
    overlay.hidden = false;
    // следующий кадр - чтобы переход сработал из скрытого состояния
    requestAnimationFrame(function () {
      overlay.classList.add("is-open");
      drawer.classList.add("is-open");
    });
    drawer.setAttribute("aria-hidden", "false");
    cartToggle.setAttribute("aria-expanded", "true");
    document.body.style.overflow = "hidden";
    document.body.classList.add("drawer-open");
    $("#cartClose").focus();
  }

  function closeDrawer() {
    overlay.classList.remove("is-open");
    drawer.classList.remove("is-open");
    drawer.setAttribute("aria-hidden", "true");
    cartToggle.setAttribute("aria-expanded", "false");
    document.body.style.overflow = "";
    document.body.classList.remove("drawer-open");
    window.setTimeout(function () { overlay.hidden = true; }, 240);
    if (lastFocus && document.contains(lastFocus)) lastFocus.focus();
  }

  function trapFocus(event) {
    if (event.key !== "Tab") return;
    var focusable = $$('a[href], button:not([disabled]), input, select, textarea, [tabindex]:not([tabindex="-1"])', drawer)
      .filter(function (el) { return el.offsetParent !== null; });
    if (!focusable.length) return;
    var first = focusable[0];
    var last = focusable[focusable.length - 1];
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }

  drawer.addEventListener("keydown", trapFocus);

  cartToggle.addEventListener("click", openDrawer);
  $("#cartClose").addEventListener("click", closeDrawer);
  overlay.addEventListener("click", closeDrawer);
  $("#cartGoShop").addEventListener("click", function () {
    closeDrawer();
    var lots = $("#lots");
    if (lots) lots.scrollIntoView({ behavior: "smooth", block: "start" });
  });

  /* ---------------- Клики по корзине ---------------- */
  cartItemsEl.addEventListener("click", function (event) {
    var inc = event.target.closest("[data-inc]");
    var dec = event.target.closest("[data-dec]");
    var rem = event.target.closest("[data-remove]");
    if (inc) changeQty(inc.dataset.inc, 1);
    else if (dec) changeQty(dec.dataset.dec, -1);
    else if (rem) { delete cart[rem.dataset.remove]; saveCart(); renderCart(); }
  });

  $$("[data-add]").forEach(function (btn) {
    btn.addEventListener("click", function () { addToCart(btn.dataset.add); });
  });

  /* ---------------- Оформление ---------------- */
  function showCheckout() {
    checkoutForm.hidden = false;
    cartItemsEl.hidden = true;
    cartEmptyEl.hidden = true;
    cartFootEl.hidden = true;
    $("#ckName").focus();
  }

  function showCartList() {
    checkoutForm.hidden = true;
    orderSuccess.hidden = true;
    renderCart();
  }

  $("#checkoutBtn").addEventListener("click", showCheckout);
  $("#checkoutBack").addEventListener("click", showCartList);
  $("#successDone").addEventListener("click", function () {
    closeDrawer();
    window.setTimeout(showCartList, 350);
  });

  function setError(key, message) {
    var el = checkoutForm.querySelector('[data-err="' + key + '"]');
    if (el) el.textContent = message || "";
  }

  function clearErrors() {
    $$("[data-err]", checkoutForm).forEach(function (el) { el.textContent = ""; });
  }

  function validPhone(value) {
    var digits = value.replace(/\D/g, "");
    return digits.length >= 10 && digits.length <= 12;
  }

  function validEmail(value) {
    return /^[^\s@]+@[^\s@]+\.[a-zA-Zа-яА-Я]{2,}$/.test(value.trim());
  }

  checkoutForm.addEventListener("submit", function (event) {
    event.preventDefault();
    clearErrors();

    var name = $("#ckName").value.trim();
    var phone = $("#ckPhone").value.trim();
    var email = $("#ckEmail").value.trim();
    var address = $("#ckAddress").value.trim();
    var consent = $("#ckConsent").checked;
    var ok = true;

    if (name.length < 2) { setError("name", "Напишите имя"); ok = false; }
    if (!validPhone(phone)) { setError("phone", "Нужен телефон из 10-11 цифр"); ok = false; }
    if (!validEmail(email)) { setError("email", "Проверьте адрес почты"); ok = false; }
    if (address.length < 5) { setError("address", "Город и адрес полностью"); ok = false; }
    if (!consent) { setError("consent", "Без согласия на обработку данных заказ оформить нельзя"); ok = false; }

    if (!ok) {
      var firstError = checkoutForm.querySelector(".err:not(:empty)");
      if (firstError) firstError.scrollIntoView({ block: "center", behavior: "smooth" });
      return;
    }

    var number = "TR-" + String(Math.floor(1000 + Math.random() * 9000));
    $("#orderNumber").textContent = number;
    checkoutForm.hidden = true;
    orderSuccess.hidden = false;
    cart = {};
    saveCart();
    renderCart();
    orderSuccess.scrollIntoView({ block: "center", behavior: "smooth" });
  });

  /* ---------------- Подписка ---------------- */
  var subscribeForm = $("#subscribeForm");
  subscribeForm.addEventListener("submit", function (event) {
    event.preventDefault();
    var email = $("#subEmail").value.trim();
    var consent = $("#subConsent").checked;
    var marketing = $("#subMarketing").checked;
    var status = $("#subStatus");
    var err = $("#subEmailErr");
    err.textContent = "";
    status.textContent = "";
    status.dataset.error = "false";

    if (!validEmail(email)) {
      err.textContent = "Проверьте адрес почты";
      $("#subEmail").focus();
      return;
    }
    if (!consent) {
      status.textContent = "Поставьте галочку согласия на обработку данных";
      status.dataset.error = "true";
      $("#subConsent").focus();
      return;
    }
    if (!marketing) {
      status.textContent = "Поставьте галочку, что хотите получать письма";
      status.dataset.error = "true";
      $("#subMarketing").focus();
      return;
    }

    status.textContent = "Готово. В демо-режиме письмо не отправляется.";
    subscribeForm.reset();
  });

  /* ---------------- Поиск, фильтры, сортировка ---------------- */
  var searchInput = $("#searchInput");
  var searchClear = $("#searchClear");
  var filtersEl = $("#filters");
  var sortSelect = $("#sortSelect");
  var resultsMeta = $("#resultsMeta");
  var emptyState = $("#emptyState");
  var grid = $("#grid");
  var activeFilter = "all";
  var originalOrder = cards.slice();

  function applyFilters() {
    var query = searchInput.value.trim().toLowerCase();
    var visible = 0;

    cards.forEach(function (card) {
      var matchesCategory = activeFilter === "all" || card.dataset.category === activeFilter;
      var matchesQuery = !query || card.textContent.toLowerCase().indexOf(query) !== -1;
      var show = matchesCategory && matchesQuery;
      card.hidden = !show;
      if (show) visible += 1;
    });

    resultsMeta.innerHTML = "Показано <strong>" + visible + "</strong> " +
      plural(visible, "позиция", "позиции", "позиций");
    emptyState.hidden = visible !== 0;
    searchClear.hidden = searchInput.value.length === 0;
  }

  searchInput.addEventListener("input", applyFilters);
  searchClear.addEventListener("click", function () {
    searchInput.value = "";
    applyFilters();
    searchInput.focus();
  });

  filtersEl.addEventListener("click", function (event) {
    var chip = event.target.closest("[data-filter]");
    if (!chip) return;
    activeFilter = chip.dataset.filter;
    $$(".chip", filtersEl).forEach(function (el) {
      var on = el === chip;
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-pressed", on ? "true" : "false");
    });
    applyFilters();
  });

  sortSelect.addEventListener("change", function () {
    var mode = sortSelect.value;
    var sorted = cards.slice();
    if (mode === "price-asc") sorted.sort(function (a, b) { return Number(a.dataset.price) - Number(b.dataset.price); });
    else if (mode === "price-desc") sorted.sort(function (a, b) { return Number(b.dataset.price) - Number(a.dataset.price); });
    else if (mode === "name") sorted.sort(function (a, b) { return a.dataset.name.localeCompare(b.dataset.name, "ru"); });
    else sorted = originalOrder.slice();
    sorted.forEach(function (card) { grid.appendChild(card); });
  });

  $("#resetAll").addEventListener("click", function () {
    searchInput.value = "";
    activeFilter = "all";
    sortSelect.value = "default";
    $$(".chip", filtersEl).forEach(function (el) {
      var on = el.dataset.filter === "all";
      el.classList.toggle("is-active", on);
      el.setAttribute("aria-pressed", on ? "true" : "false");
    });
    originalOrder.forEach(function (card) { grid.appendChild(card); });
    applyFilters();
  });

  /* ---------------- Уведомление ---------------- */
  var toastEl = $("#toast");
  var toastTimer = null;
  function toast(message) {
    toastEl.textContent = message;
    toastEl.classList.add("is-visible");
    window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () { toastEl.classList.remove("is-visible"); }, 2600);
  }

  /* ---------------- Мобильное меню ---------------- */
  var burger = $("#burger");
  var mobileNav = $("#mobileNav");

  function setMenu(open) {
    burger.setAttribute("aria-expanded", open ? "true" : "false");
    burger.setAttribute("aria-label", open ? "Закрыть меню" : "Открыть меню");
    mobileNav.classList.toggle("is-open", open);
  }

  burger.addEventListener("click", function () {
    setMenu(burger.getAttribute("aria-expanded") !== "true");
  });
  $$("a", mobileNav).forEach(function (link) {
    link.addEventListener("click", function () { setMenu(false); });
  });

  /* ---------------- Плашка демо ---------------- */
  var demoBar = $("#demoBar");
  $("#demoClose").addEventListener("click", function () {
    demoBar.style.display = "none";
  });

  /* ---------------- Cookie ---------------- */
  var cookieEl = $("#cookie");

  function setCookieChoice(choice) {
    try { localStorage.setItem(COOKIE_KEY, choice); } catch (e) {}
    cookieEl.classList.remove("is-visible");
    window.setTimeout(function () { cookieEl.hidden = true; }, 320);
  }

  function initCookies() {
    var saved = null;
    try { saved = localStorage.getItem(COOKIE_KEY); } catch (e) {}
    if (saved) return;
    window.setTimeout(function () {
      cookieEl.hidden = false;
      requestAnimationFrame(function () { cookieEl.classList.add("is-visible"); });
    }, 900);
  }

  $("#cookieAll").addEventListener("click", function () { setCookieChoice("all"); });
  $("#cookieNecessary").addEventListener("click", function () { setCookieChoice("necessary"); });

  /* ---------------- Появление блоков ---------------- */
  function initReveal() {
    var items = $$(".reveal");
    if (!("IntersectionObserver" in window)) {
      items.forEach(function (el) { el.classList.add("is-in"); });
      return;
    }
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        var el = entry.target;
        var siblings = el.parentElement ? $$(".reveal", el.parentElement) : [];
        var index = siblings.indexOf(el);
        el.style.setProperty("--reveal-delay", Math.min(index, 5) * 60 + "ms");
        el.classList.add("is-in");
        observer.unobserve(el);
      });
    }, { rootMargin: "0px 0px -8% 0px", threshold: 0.08 });
    items.forEach(function (el) { observer.observe(el); });
  }

  /* ---------------- Клавиатура ---------------- */
  document.addEventListener("keydown", function (event) {
    if (event.key !== "Escape") return;
    if (drawer.classList.contains("is-open")) closeDrawer();
    if (mobileNav.classList.contains("is-open")) setMenu(false);
  });

  /* ---------------- Инициализация ---------------- */
  $("#year").textContent = new Date().getFullYear();
  renderCart();
  initReveal();
  initCookies();
})();




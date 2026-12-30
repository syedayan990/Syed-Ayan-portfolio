/*
 * Portfolio behaviour (plain JavaScript, no build step).
 *
 *  1. Scroll reveal        – fades sections in as they enter the screen
 *  2. Active navigation    – highlights the section you are reading
 *  3. Mobile menu          – open / close, Escape key, scroll lock
 *  4. Request simulator    – FluxGateShield gateway demo (data in data.js)
 *  5. Background particles – floating dots on the canvas
 *  6. Copy email           – copies the address to the clipboard
 *
 * This file is loaded in <head>. The first thing it does is add the
 * "js" class to <html>; the CSS only hides content before its reveal
 * animation when that class is present. If this file fails to load,
 * every section is simply visible.
 */

(function () {
  "use strict";

  var root = document.documentElement;
  root.classList.add("js");

  var SECTION_IDS = ["home", "about", "projects", "skills", "experience", "education", "achievements", "contact"];
  var STEP_INTERVAL_MS = 150;
  var COPIED_MESSAGE_MS = 2000;

  /* ---------------------------------------------------------------
     Helpers
     --------------------------------------------------------------- */

  function prefersReducedMotion() {
    return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /** Runs one feature; an error in it is logged and does not stop the others. */
  function runSafely(name, init, onError) {
    try {
      init();
    } catch (error) {
      console.error("[portfolio] " + name + " failed:", error);
      if (onError) onError();
    }
  }

  /** Shows everything immediately (used when reveal animations cannot run). */
  function showAllContent() {
    root.classList.remove("js");
  }

  /* ---------------------------------------------------------------
     1. Scroll reveal
     --------------------------------------------------------------- */

  function revealElement(element) {
    var delay = element.getAttribute("data-reveal-delay");
    if (delay) element.style.transitionDelay = delay + "s";
    element.classList.add("is-revealed");
  }

  function observeOnce(elements, options, onVisible) {
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) return;
        onVisible(entry.target);
        observer.unobserve(entry.target);
      });
    }, options);

    elements.forEach(function (element) {
      observer.observe(element);
    });
  }

  function initScrollReveal() {
    if (!("IntersectionObserver" in window)) {
      showAllContent();
      return;
    }

    var revealItems = document.querySelectorAll("[data-reveal]");
    observeOnce(revealItems, { rootMargin: "0px 0px -8% 0px" }, revealElement);

    var growingBars = document.querySelectorAll(".bar-chart__bar");
    observeOnce(growingBars, {}, function (bar) {
      bar.classList.add("is-grown");
    });
  }

  /* ---------------------------------------------------------------
     2. Active navigation link
     --------------------------------------------------------------- */

  function setCurrentSection(id) {
    var links = document.querySelectorAll(".nav__link, .mobile-menu__link");
    links.forEach(function (link) {
      if (link.getAttribute("href") === "#" + id) {
        link.setAttribute("aria-current", "true");
      } else {
        link.removeAttribute("aria-current");
      }
    });
  }

  function initActiveNavigation() {
    if (!("IntersectionObserver" in window)) return;

    // A section counts as "current" when it crosses the middle of the screen.
    var observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) setCurrentSection(entry.target.id);
      });
    }, { rootMargin: "-45% 0px -50% 0px" });

    SECTION_IDS.forEach(function (id) {
      var section = document.getElementById(id);
      if (section) observer.observe(section);
    });
  }

  /* ---------------------------------------------------------------
     3. Mobile menu
     --------------------------------------------------------------- */

  function initMobileMenu() {
    var toggle = document.querySelector(".menu-toggle");
    var menu = document.getElementById("mobile-menu");
    if (!toggle || !menu) return;

    function isOpen() {
      return toggle.getAttribute("aria-expanded") === "true";
    }

    function onKeydown(event) {
      if (event.key === "Escape") closeMenu();
    }

    function openMenu() {
      menu.hidden = false;
      toggle.setAttribute("aria-expanded", "true");
      toggle.setAttribute("aria-label", "Close menu");
      document.body.style.overflow = "hidden";
      document.addEventListener("keydown", onKeydown);
    }

    function closeMenu() {
      if (!isOpen()) return;
      menu.hidden = true;
      toggle.setAttribute("aria-expanded", "false");
      toggle.setAttribute("aria-label", "Open menu");
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKeydown);
    }

    toggle.addEventListener("click", function () {
      if (isOpen()) closeMenu();
      else openMenu();
    });

    // Following a link (or the name in the top left) closes the menu.
    var closingLinks = document.querySelectorAll(".mobile-menu__link, .nav__brand");
    closingLinks.forEach(function (link) {
      link.addEventListener("click", closeMenu);
    });

    // The menu is not used on large screens; don't leave the page scroll-locked.
    var largeScreen = window.matchMedia("(min-width: 64rem)");
    largeScreen.addEventListener("change", function (event) {
      if (event.matches) closeMenu();
    });
  }

  /* ---------------------------------------------------------------
     4. Request simulator
     --------------------------------------------------------------- */

  var ICON_CHECK =
    '<svg class="icon-check" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6 9 17l-5-5"/></svg>';
  var ICON_CROSS =
    '<svg class="icon-cross" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 6 6 18"/><path d="m6 6 12 12"/></svg>';
  var ICON_DOT = '<span class="icon-dot"></span>';

  function createParagraph(className, text) {
    var paragraph = document.createElement("p");
    paragraph.className = className;
    paragraph.textContent = text;
    return paragraph;
  }

  /** Works out how one check in the pipeline should look right now. */
  function getStepState(index, scenario, progress) {
    var finished = progress >= scenario.stop;
    var answersHere = finished && index === scenario.stop;

    if (answersHere) return scenario.ok ? "answer" : "blocked";
    if (index <= progress) return "passed";
    if (finished && index > scenario.stop) return "not-reached";
    return "waiting";
  }

  function renderStep(stepElement, label, state) {
    var icon = ICON_DOT;
    if (state === "blocked") icon = ICON_CROSS;
    else if (state === "answer" || state === "passed") icon = ICON_CHECK;

    var note = "";
    if (state === "answer" || state === "blocked") {
      note = '<span class="pipeline__note pipeline__note--answer">answers here</span>';
    } else if (state === "not-reached") {
      note = '<span class="pipeline__note">not reached</span>';
    }

    stepElement.className = "pipeline__step";
    if (state === "answer") stepElement.classList.add("is-answer");
    if (state === "blocked") stepElement.classList.add("is-blocked");
    if (state === "passed") stepElement.classList.add("is-passed");

    stepElement.innerHTML =
      '<span class="pipeline__icon" aria-hidden="true">' + icon + "</span>" +
      '<span class="pipeline__label"></span>' +
      note;
    stepElement.querySelector(".pipeline__label").textContent = label;
  }

  function renderResult(resultElement, scenario, finished) {
    resultElement.replaceChildren();

    if (!finished) {
      resultElement.append(createParagraph("console__status is-pending", "Checking…"));
      return;
    }

    var statusClass = scenario.ok ? "console__status" : "console__status is-error";
    resultElement.append(
      createParagraph(statusClass, scenario.status),
      createParagraph("console__note", scenario.note)
    );
  }

  function initSimulator() {
    var simulator = document.querySelector(".simulator");
    var checks = window.GATEWAY_CHECKS;
    var scenarios = window.SIMULATOR_SCENARIOS;
    if (!simulator || !checks || !scenarios) return;

    var buttons = simulator.querySelectorAll(".scenario-btn");
    var requestElement = simulator.querySelector(".console__request");
    var resultElement = simulator.querySelector(".console__result");
    var replayButton = simulator.querySelector(".console__replay");
    var stepElements = simulator.querySelectorAll(".pipeline__step");

    var activeIndex = 0;
    var progress = scenarios[0].stop; // index of the last check that has run
    var timer = null;
    var lastResultKey = "";

    function render() {
      var scenario = scenarios[activeIndex];
      var finished = progress >= scenario.stop;

      buttons.forEach(function (button, index) {
        button.setAttribute("aria-pressed", String(index === activeIndex));
      });

      requestElement.textContent = scenario.request;

      // Only rebuild the result when it changes, so screen readers hear it once.
      var resultKey = activeIndex + ":" + finished;
      if (resultKey !== lastResultKey) {
        renderResult(resultElement, scenario, finished);
        lastResultKey = resultKey;
      }

      stepElements.forEach(function (stepElement, index) {
        renderStep(stepElement, checks[index], getStepState(index, scenario, progress));
      });
    }

    function stopTimer() {
      if (timer !== null) {
        clearInterval(timer);
        timer = null;
      }
    }

    function advanceOneStep() {
      var stop = scenarios[activeIndex].stop;
      progress = Math.min(progress + 1, stop);
      if (progress >= stop) stopTimer();
      render();
    }

    function sendRequest(index) {
      stopTimer();
      activeIndex = index;
      lastResultKey = "";

      if (prefersReducedMotion()) {
        progress = scenarios[index].stop;
        render();
        return;
      }

      progress = -1;
      render();
      timer = setInterval(advanceOneStep, STEP_INTERVAL_MS);
    }

    buttons.forEach(function (button) {
      button.addEventListener("click", function () {
        sendRequest(Number(button.getAttribute("data-scenario")));
      });
    });

    replayButton.addEventListener("click", function () {
      sendRequest(activeIndex);
    });

    render();
  }

  /* ---------------------------------------------------------------
     5. Background particles
     --------------------------------------------------------------- */

  function createParticles(width, height) {
    var count = window.innerWidth < 768 ? 18 : 42;
    var particles = [];

    for (var i = 0; i < count; i++) {
      particles.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vx: (Math.random() - 0.5) * 0.12,
        vy: -0.05 - Math.random() * 0.12,
        r: 0.6 + Math.random() * 1.1,
        color: i % 3 ? "#9fb0ff" : "#48d7f2"
      });
    }
    return particles;
  }

  function initBackgroundParticles() {
    var canvas = document.querySelector(".backdrop__canvas");
    var context = canvas && canvas.getContext("2d");
    if (!canvas || !context || prefersReducedMotion()) return;

    var width = 0;
    var height = 0;
    var frame = 0;

    function resizeCanvas() {
      var ratio = Math.min(window.devicePixelRatio, 2);
      width = window.innerWidth;
      height = window.innerHeight;
      canvas.width = width * ratio;
      canvas.height = height * ratio;
      context.setTransform(ratio, 0, 0, ratio, 0, 0);
    }

    resizeCanvas();
    var particles = createParticles(width, height);

    function drawFrame() {
      context.clearRect(0, 0, width, height);

      particles.forEach(function (p) {
        p.x = (p.x + p.vx + width) % width;
        p.y = (p.y + p.vy + height) % height;
        context.globalAlpha = 0.25 + p.r * 0.2;
        context.fillStyle = p.color;
        context.beginPath();
        context.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        context.fill();
      });

      frame = requestAnimationFrame(drawFrame);
    }

    // Pause while the tab is in the background.
    function handleVisibilityChange() {
      cancelAnimationFrame(frame);
      if (!document.hidden) frame = requestAnimationFrame(drawFrame);
    }

    frame = requestAnimationFrame(drawFrame);
    window.addEventListener("resize", resizeCanvas);
    document.addEventListener("visibilitychange", handleVisibilityChange);
  }

  /* ---------------------------------------------------------------
     6. Copy email
     --------------------------------------------------------------- */

  function initCopyEmail() {
    var button = document.querySelector(".copy-email");
    if (!button) return;

    var label = button.querySelector(".copy-email__label");
    var resetTimer = null;

    function showCopied() {
      button.classList.add("is-copied");
      label.textContent = "Copied";
      clearTimeout(resetTimer);
      resetTimer = setTimeout(function () {
        button.classList.remove("is-copied");
        label.textContent = "Copy email";
      }, COPIED_MESSAGE_MS);
    }

    button.addEventListener("click", function () {
      if (!navigator.clipboard) return;
      navigator.clipboard
        .writeText(button.getAttribute("data-email"))
        .then(showCopied)
        .catch(function () {
          /* Clipboard blocked: leave the button as it is. */
        });
    });
  }

  /* ---------------------------------------------------------------
     Start
     --------------------------------------------------------------- */

  function init() {
    runSafely("scroll reveal", initScrollReveal, showAllContent);
    runSafely("active navigation", initActiveNavigation);
    runSafely("mobile menu", initMobileMenu);
    runSafely("request simulator", initSimulator);
    runSafely("background particles", initBackgroundParticles);
    runSafely("copy email", initCopyEmail);
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }
})();

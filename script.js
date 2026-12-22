(() => {
  const $ = (sel) => document.querySelector(sel);
  const $$ = (sel) => [...document.querySelectorAll(sel)];
  const clamp = (n) => Math.min(1, Math.max(0, n));
  const calm = matchMedia("(prefers-reduced-motion: reduce)").matches;

  const text = document.documentElement.lang === "en"
    ? { open: "Open menu", close: "Close menu", copied: "Copied!", pause: "Pause animations", play: "Resume animations" }
    : { open: "Abrir menú", close: "Cerrar menú", copied: "¡Copiado!", pause: "Pausar animaciones", play: "Reanudar animaciones" };

  const set = (el, name, value) => el.style.setProperty(name, value);

  /* ---------- Motor: un solo loop, que duerme cuando no hay nada en movimiento ----------
     Cada tarea recibe los segundos transcurridos y devuelve true mientras siga activa. */
  const tasks = new Set();
  let frame = 0, last = 0;
  const loop = (now) => {
    const dt = Math.min(0.05, (now - last) / 1000 || 0.016);
    last = now;
    tasks.forEach((task) => { if (!task(dt)) tasks.delete(task); });
    frame = tasks.size ? requestAnimationFrame(loop) : 0;
  };
  const wake = (task) => {
    tasks.add(task);
    if (!frame) { last = performance.now(); frame = requestAnimationFrame(loop); }
  };
  const ease = (dt, speed) => 1 - Math.exp(-dt * speed);

  /* ---------- Texto partido en letras (nombre y títulos) ---------- */
  const splitChars = (el, start = 0) => {
    let i = start;
    const words = el.textContent.trim().split(/\s+/);
    el.textContent = "";
    words.forEach((word, w) => {
      const box = document.createElement("span");
      box.className = "word";
      [...word].forEach((ch) => {
        const c = document.createElement("span");
        c.className = "char";
        c.textContent = ch;
        c.style.setProperty("--i", i++);
        box.appendChild(c);
      });
      el.append(box, w < words.length - 1 ? " " : "");
    });
    return i;
  };
  let count = 0;
  $$(".split").forEach((el) => (count = splitChars(el, count)));
  if (!calm) {
    $$("h2").forEach((h) => {
      h.setAttribute("aria-label", h.textContent);
      const lines = h.querySelectorAll(".l");
      let n = 0;
      (lines.length ? lines : [h]).forEach((line) => (n = splitChars(line, n)));
    });
  }
  setTimeout(() => document.body.classList.add("is-loaded"), 60);

  /* ---------- Aparición al bajar, escalonada entre hermanos ---------- */
  const countUp = (el) => {
    const end = +el.dataset.count;
    el.style.minWidth = `${el.offsetWidth}px`; // que el texto de al lado no se corra
    const t0 = performance.now();
    const step = (t) => {
      const p = clamp((t - t0) / 1200);
      el.textContent = Math.round(end * (1 - (1 - p) ** 3));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };
  const seen = new IntersectionObserver((entries) => {
    entries.filter((e) => e.isIntersecting).forEach((e, n) => {
      e.target.style.setProperty("--d", n);
      e.target.classList.add("is-visible");
      if (!calm) e.target.querySelectorAll("[data-count]").forEach(countUp);
      seen.unobserve(e.target);
    });
  }, { rootMargin: "0px 0px -10% 0px" });
  $$(".reveal, h2").forEach((el) => seen.observe(el));

  /* ---------- Pausa ----------
     Un mismo estado frena todo lo que se mueve solo: el rol, el carrusel y el recorrido de Pinar. */
  let still = false;
  const onStill = [];
  if (!calm) $$("[data-motion]").forEach((btn, _, all) => {
    btn.hidden = false;
    btn.addEventListener("click", () => {
      still = !still;
      document.documentElement.classList.toggle("is-still", still);
      all.forEach((b) => b.setAttribute("aria-label", still ? text.play : text.pause));
      onStill.forEach((fn) => fn());
    });
  });

  /* ---------- Rol que se escribe solo ---------- */
  const typed = $("#typed");
  if (!calm) {
    const roles = typed.dataset.roles.split("|");
    const line = typed.parentElement;
    let r = 0, n = roles[0].length, dir = -1, timer = 0;
    const tick = () => {
      line.classList.add("is-typing");
      n += dir;
      typed.textContent = roles[r].slice(0, n);
      // Ritmo irregular al escribir, como una persona; borrar es parejo y rápido
      let wait = dir > 0 ? 45 + Math.random() * 70 : 24;
      if (dir > 0 && roles[r][n - 1] === " ") wait += 60;
      if (dir > 0 && n === roles[r].length) { dir = -1; wait = 2800; line.classList.remove("is-typing"); }
      else if (n === 0) { dir = 1; r = (r + 1) % roles.length; wait = 380; }
      timer = setTimeout(tick, wait);
    };
    timer = setTimeout(tick, 3200);
    onStill.push(() => {
      clearTimeout(timer);
      if (!still) { timer = setTimeout(tick, 1200); return; }
      typed.textContent = roles[r]; // queda el rol completo, no a medio escribir
      n = roles[r].length;
      dir = -1;
      line.classList.remove("is-typing");
    });
  }

  /* ---------- Frase que se enciende palabra por palabra ---------- */
  const statement = $("#statement");
  const words = [];
  const walk = document.createTreeWalker(statement, NodeFilter.SHOW_TEXT);
  const texts = [];
  while (walk.nextNode()) texts.push(walk.currentNode);
  texts.forEach((node) => {
    node.replaceWith(...node.textContent.split(/(\s+)/).map((part) => {
      if (!part.trim()) return part;
      const w = document.createElement("span");
      w.className = "w";
      w.textContent = part;
      words.push(w);
      return w;
    }));
  });

  /* ---------- Todo lo que depende del scroll ----------
     El scroll solo fija el destino; cada valor llega con inercia. */
  const scrubs = new Map();
  let settled = false; // la primera medición se aplica sin animar
  const glideAll = (dt) => {
    const k = ease(dt, 9);
    let active = false;
    scrubs.forEach((v) => {
      if (v.now === v.to) return;
      v.now += (v.to - v.now) * k;
      if (Math.abs(v.to - v.now) < v.snap) v.now = v.to; else active = true;
      v.apply(v.now);
    });
    return active;
  };
  const scrub = (key, to, apply, snap = 0.0008) => {
    let v = scrubs.get(key);
    if (!v) scrubs.set(key, (v = { now: NaN, to, apply, snap }));
    v.to = to;
    if (settled && !Number.isNaN(v.now)) return;
    v.now = to;
    apply(to);
  };

  const nav = $("#nav");
  const progress = $("#progress");
  const photo = $("#photo");
  const track = $("#xpTrack");
  const jobs = $$(".job");
  const edu = $("#edu");
  const method = $("#method");
  const steps = [...method.children];
  const contact = $("#contacto");
  const panels = $$(".panel").map((el) => ({ el, card: el.firstElementChild }));
  const lightWords = (lit) => words.forEach((w, i) => set(w, "--o", (0.2 + 0.8 * clamp((lit - i) / 5)).toFixed(3)));

  const update = () => {
    const vh = innerHeight;
    const y = scrollY;
    nav.classList.toggle("is-scrolled", y > 30);
    if (calm) return;
    const top = (el) => el.getBoundingClientRect().top;
    scrub("progress", y / Math.max(1, document.documentElement.scrollHeight - vh), (v) => (progress.style.transform = `scaleX(${v})`));
    scrub("photo", Math.min(y, vh) * 0.05, (v) => set(photo, "--sy", `${v.toFixed(2)}px`), 0.1);

    const st = statement.getBoundingClientRect();
    scrub("words", clamp((vh * 0.88 - st.top) / (vh * 0.42 + st.height * 0.5)) * (words.length + 5), lightWords, 0.02);

    const tr = track.getBoundingClientRect();
    scrub("track", clamp((vh * 0.62 - tr.top) / tr.height), (v) => {
      set(track, "--p", v.toFixed(4));
      // Cada punto se enciende cuando la línea lo toca, no antes
      jobs.forEach((j) => j.classList.toggle("is-on", v > 0 && v * track.offsetHeight >= j.offsetTop));
    });

    const tops = panels.map((p) => top(p.el));
    panels.forEach((p, i) => {
      scrub(`v${i}`, clamp((vh - tops[i]) / (vh * 0.85)), (v) => set(p.card, "--v", v.toFixed(4)));
      const next = tops[i + 1];
      if (next !== undefined) scrub(`c${i}`, clamp((vh - next) / (vh - 92)), (v) => set(p.card, "--c", v.toFixed(4)));
    });

    // La línea recorre los tres pasos y enciende cada uno al llegar
    scrub("method", clamp((vh * 0.82 - top(method)) / (vh * 0.5)) * steps.length, (v) =>
      steps.forEach((li, i) => { set(li, "--p", clamp(v - i).toFixed(4)); li.classList.toggle("is-on", v > i + 0.04); }), 0.003);
    scrub("edu", clamp((vh * 0.9 - top(edu)) / (vh * 0.45)), (v) => set(edu, "--p", v.toFixed(4)));
    scrub("contact", clamp((vh - top(contact)) / (vh * 0.6)), (v) => set(contact, "--p", v.toFixed(4)));
    if (settled) wake(glideAll);
    settled = true;
  };

  /* ---------- Carrusel de tecnologías ----------
     Dos filas en sentidos opuestos. Acompañan al scroll, se frenan bajo el mouse
     y se pueden arrastrar; la palabra más cercana al mouse se enciende. */
  const ribbon = $("#ribbon");
  const mouse = { x: 0, over: false, row: null };
  let spinRibbon = null;
  let push = 0; // impulso que deja el scroll, en px/s
  if (!calm) {
    const rows = $$(".ribbon__row").map((el) => ({ el, dir: +el.dataset.dir, set: el.firstElementChild, x: 0, v: 0, drag: false, words: [] }));
    const measure = () => rows.forEach((r) => {
      while (r.el.children.length > 1) r.el.lastElementChild.remove();
      r.width = r.set.getBoundingClientRect().width;
      const copies = Math.ceil(innerWidth / r.width) + 1;
      for (let c = 1; c < copies; c++) r.el.append(r.set.cloneNode(true));
      r.words = [...r.el.querySelectorAll("span")].map((el) => ({ el, mid: el.offsetLeft + el.offsetWidth * 0.42, k: 0 }));
    });
    const wrap = (r) => { r.x = ((r.x % r.width) - r.width) % r.width; };
    let visible = false, heading = 1;
    spinRibbon = (dt) => {
      push = still ? 0 : push * Math.exp(-dt * 3.2);
      if (Math.abs(push) > 40) heading = Math.sign(push);
      rows.forEach((r) => {
        if (!r.drag) {
          const cruise = still ? 0 : r.dir * heading * (mouse.over ? 9 : 42);
          r.v += (cruise + r.dir * push - r.v) * ease(dt, r.free ? 1.8 : 4);
          if (Math.abs(r.v) < 60) r.free = false;
          r.x += r.v * dt;
        }
        wrap(r);
        r.el.style.transform = `translate3d(${r.x.toFixed(2)}px, 0, 0)`;
        const lit = mouse.over && mouse.row === r;
        r.words.forEach((w) => {
          const to = lit ? clamp(1.15 - Math.abs(w.mid + r.x - mouse.x) / 230) : 0;
          if (Math.abs(to - w.k) < 0.004) return;
          w.k += (to - w.k) * ease(dt, 8);
          set(w.el, "--k", w.k.toFixed(3));
        });
      });
      return visible;
    };
    measure();
    document.fonts?.ready.then(measure);
    addEventListener("resize", measure);
    new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) wake(spinRibbon); }).observe(ribbon);

    ribbon.addEventListener("pointermove", (e) => {
      if (e.pointerType !== "mouse") return;
      mouse.over = true;
      mouse.x = e.clientX;
      const mid = rows[1].el.getBoundingClientRect().top;
      mouse.row = rows[e.clientY < mid ? 0 : 1];
    });
    ribbon.addEventListener("pointerleave", () => (mouse.over = false));

    let grab = null;
    ribbon.addEventListener("pointerdown", (e) => {
      const r = rows[e.clientY < rows[1].el.getBoundingClientRect().top ? 0 : 1];
      grab = { r, x: e.clientX, t: e.timeStamp };
      r.drag = true;
      r.v = 0;
      ribbon.setPointerCapture(e.pointerId);
      ribbon.classList.add("is-dragging");
    });
    ribbon.addEventListener("pointermove", (e) => {
      if (!grab) return;
      const dx = e.clientX - grab.x;
      const ms = Math.max(8, e.timeStamp - grab.t);
      grab.r.x += dx;
      grab.r.v = grab.r.v * 0.6 + (dx / ms) * 1000 * 0.4;
      grab.x = e.clientX;
      grab.t = e.timeStamp;
    });
    const drop = (e) => {
      if (!grab) return;
      if (e.timeStamp - grab.t > 90) grab.r.v = 0; // lo soltó quieto
      grab.r.v = Math.max(-2600, Math.min(2600, grab.r.v));
      grab.r.free = true;
      grab.r.drag = false;
      grab = null;
      ribbon.classList.remove("is-dragging");
    };
    ribbon.addEventListener("pointerup", drop);
    ribbon.addEventListener("pointercancel", drop);
  }

  /* ---------- Recorrido de Pinar: una pasada cada vez que entra en pantalla ---------- */
  if (!calm) new IntersectionObserver(([e]) => {
    if (e.intersectionRatio >= 0.6) e.target.classList.add("is-playing");
    else if (!e.isIntersecting) e.target.classList.remove("is-playing");
  }, { threshold: [0, 0.6] }).observe($(".flow"));

  /* ---------- Foco en las tarjetas apiladas ----------
     Una tarjeta pegada arriba ya cuenta como visible para el navegador aunque otra la tape:
     al llegar con el teclado hay que volver a donde se la ve entera. */
  const stack = $("#stack");
  stack.addEventListener("focusin", (e) => {
    if (!e.target.matches(":focus-visible")) return;
    requestAnimationFrame(() => {
      const i = panels.findIndex((p) => p.el.contains(e.target));
      const next = panels[i + 1]?.el;
      const style = getComputedStyle(panels[i].el);
      if (!next || style.position !== "sticky") return;
      if (next.getBoundingClientRect().top >= e.target.getBoundingClientRect().bottom + 8) return;
      const gap = parseFloat(getComputedStyle(stack).rowGap) || 0;
      const before = panels.slice(0, i).reduce((sum, p) => sum + p.el.offsetHeight + gap, 0);
      scrollTo({ top: scrollY + stack.getBoundingClientRect().top + before - parseFloat(style.top), behavior: "instant" });
    });
  });

  let queued = false, lastY = scrollY;
  addEventListener("scroll", () => {
    push = Math.max(-700, Math.min(700, push + (scrollY - lastY) * 1.6));
    lastY = scrollY;
    if (queued) return;
    queued = true;
    requestAnimationFrame(() => { queued = false; update(); });
  }, { passive: true });
  addEventListener("resize", update);
  addEventListener("load", update);
  update();

  /* ---------- Mouse ---------- */
  if (!calm && matchMedia("(hover: hover) and (pointer: fine)").matches) {
    /* Brillo verde: un foco que sigue al mouse y un halo más grande que llega después */
    const glow = $("#glow");
    const [halo, spot] = glow.children;
    const hero = $(".hero");
    const to = { x: 0, y: 0 }, a = { x: 0, y: 0 }, b = { x: 0, y: 0 }, h = { x: 0, y: 0 };
    let awake = false;
    const follow = (p, q, k) => { p.x += (q.x - p.x) * k; p.y += (q.y - p.y) * k; };
    const place = (el, p) => (el.style.transform = `translate3d(${p.x.toFixed(1)}px, ${p.y.toFixed(1)}px, 0)`);
    const moveGlow = (dt) => {
      follow(a, to, ease(dt, 7));
      follow(b, a, ease(dt, 3));
      place(spot, a);
      place(halo, b);
      const aim = { x: (to.x / innerWidth) * 2 - 1, y: (to.y / innerHeight) * 2 - 1 };
      follow(h, aim, ease(dt, 4));
      if (scrollY < innerHeight) {
        set(hero, "--px", h.x.toFixed(3));
        set(hero, "--py", h.y.toFixed(3));
      }
      return Math.hypot(to.x - b.x, to.y - b.y) > 0.4 || Math.hypot(aim.x - h.x, aim.y - h.y) > 0.002;
    };
    addEventListener("pointermove", (e) => {
      to.x = e.clientX;
      to.y = e.clientY;
      if (!awake) { // aparece donde está el mouse, no viene desde una esquina
        awake = true;
        Object.assign(a, to);
        Object.assign(b, to);
        glow.classList.add("is-on");
      }
      wake(moveGlow);
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", () => { awake = false; glow.classList.remove("is-on"); });

    $$(".panel__card").forEach((card) => {
      card.addEventListener("pointermove", (e) => {
        const r = card.getBoundingClientRect();
        const scale = r.width / card.offsetWidth;
        set(card, "--mx", `${(e.clientX - r.left) / scale}px`);
        set(card, "--my", `${(e.clientY - r.top) / scale}px`);
      });
    });

    $$(".magnetic").forEach((el) => {
      const reach = el.offsetWidth > 260 ? 8 : 14;
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        const x = clamp((e.clientX - r.left) / r.width) - 0.5;
        const y = clamp((e.clientY - r.top) / r.height) - 0.5;
        el.style.transform = `translate(${x * reach}px, ${y * reach * 0.7}px)`;
      });
      el.addEventListener("pointerleave", () => (el.style.transform = ""));
    });

    $$(".tilt").forEach((el) => {
      const lean = (x, y) => { set(el, "--ry", `${x * 6}deg`); set(el, "--rx", `${y * -5}deg`); };
      el.addEventListener("pointermove", (e) => {
        const r = el.getBoundingClientRect();
        lean((e.clientX - r.left) / r.width - 0.5, (e.clientY - r.top) / r.height - 0.5);
      });
      el.addEventListener("pointerleave", () => lean(0, 0));
    });
  }

  /* ---------- Sección activa ---------- */
  const links = $$(".nav__links a");
  const langLink = $("#langLink");
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const link = links.find((a) => a.getAttribute("href") === `#${e.target.id}`);
      link.classList.toggle("is-active", e.isIntersecting);
    });
    // Al cambiar de idioma se sigue en la misma sección
    langLink.hash = links.find((a) => a.classList.contains("is-active"))?.hash ?? "";
  }, { rootMargin: "-45% 0px -54% 0px" });
  links.forEach((a) => navIO.observe($(a.getAttribute("href"))));

  /* ---------- Menú del celular ---------- */
  const toggle = $("#navToggle");
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
    toggle.setAttribute("aria-label", open ? text.close : text.open);
  };
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  links.forEach((a) => a.addEventListener("click", () => setMenu(false)));
  addEventListener("keydown", (e) => {
    if (e.key !== "Escape" || !nav.classList.contains("is-open")) return;
    setMenu(false);
    toggle.focus();
  });
  document.addEventListener("click", (e) => { if (!nav.contains(e.target)) setMenu(false); });

  /* ---------- Copiar email ---------- */
  const emailBtn = $("#emailCopy");
  const hint = $("#emailHint");
  const hintLabel = hint.textContent;
  emailBtn.addEventListener("click", async () => {
    const email = emailBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      hint.textContent = text.copied;
    } catch {
      location.href = `mailto:${email}`;
    }
    setTimeout(() => (hint.textContent = hintLabel), 2000);
  });

  $("#year").textContent = new Date().getFullYear();
})();

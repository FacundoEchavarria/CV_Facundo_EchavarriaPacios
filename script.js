(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const finePointer = window.matchMedia("(pointer: fine)").matches;

  /* ---------- Split hero title into animated chars ---------- */
  let i = 0;
  document.querySelectorAll(".split").forEach((el) => {
    const words = el.textContent.trim().split(" ");
    el.textContent = "";
    words.forEach((word, w) => {
      const wordSpan = document.createElement("span");
      wordSpan.className = "word";
      [...word].forEach((ch) => {
        const c = document.createElement("span");
        c.className = "char";
        c.textContent = ch;
        c.style.setProperty("--i", i++);
        wordSpan.appendChild(c);
      });
      el.appendChild(wordSpan);
      if (w < words.length - 1) el.appendChild(document.createTextNode(" "));
    });
  });
  setTimeout(() => document.body.classList.add("is-loaded"), 60);

  /* ---------- Typing effect ---------- */
  const typed = document.getElementById("typed");
  const roles = typed.dataset.roles.split("|");
  if (reduceMotion) {
    typed.textContent = roles[0];
  } else {
    // Solo escribe mientras el hero está en pantalla.
    let r = 0, pos = 0, deleting = false, timer = 0, heroVisible = true;
    const tick = () => {
      timer = 0;
      if (!heroVisible) return;
      const word = roles[r];
      pos += deleting ? -1 : 1;
      typed.textContent = word.slice(0, pos);
      let delay = deleting ? 35 : 70;
      if (!deleting && pos === word.length) { deleting = true; delay = 1800; }
      else if (deleting && pos === 0) { deleting = false; r = (r + 1) % roles.length; delay = 350; }
      timer = setTimeout(tick, delay);
    };
    new IntersectionObserver(([e]) => {
      heroVisible = e.isIntersecting;
      if (heroVisible && !timer) timer = setTimeout(tick, 350);
    }).observe(document.querySelector(".hero"));
    timer = setTimeout(tick, 900);
  }

  /* ---------- Reveal on scroll (with sibling stagger) ---------- */
  const reveals = document.querySelectorAll(".reveal");
  reveals.forEach((el) => {
    const siblings = [...el.parentElement.children].filter((c) => c.classList.contains("reveal"));
    el.style.setProperty("--d", `${siblings.indexOf(el) * 90}ms`);
  });
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("is-visible");
      io.unobserve(e.target);
    });
  }, { threshold: 0.12, rootMargin: "0px 0px -40px 0px" });
  reveals.forEach((el) => io.observe(el));

  /* ---------- Count-up stats ---------- */
  const counters = document.querySelectorAll("[data-count]");
  const countIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      const el = e.target;
      const target = +el.dataset.count;
      countIO.unobserve(el);
      if (reduceMotion) { el.textContent = target; return; }
      const start = performance.now(), dur = 1600;
      const step = (now) => {
        const p = Math.min((now - start) / dur, 1);
        el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
        if (p < 1) requestAnimationFrame(step);
      };
      requestAnimationFrame(step);
    });
  }, { threshold: 0.6 });
  counters.forEach((c) => countIO.observe(c));

  /* ---------- Nav: scrolled state, progress bar, active link ---------- */
  const nav = document.getElementById("nav");
  const progress = document.querySelector(".progress");
  // El alto scrolleable se mide solo cuando cambia el tamaño, no en cada scroll.
  let maxScroll = 0;
  const measure = () => { maxScroll = document.documentElement.scrollHeight - innerHeight; };
  const onScroll = () => {
    const y = window.scrollY;
    nav.classList.toggle("is-scrolled", y > 30);
    progress.style.transform = `scaleX(${maxScroll > 0 ? y / maxScroll : 0})`;
  };
  new ResizeObserver(() => { measure(); onScroll(); }).observe(document.body);
  addEventListener("resize", () => { measure(); onScroll(); }, { passive: true });
  addEventListener("scroll", onScroll, { passive: true });
  measure();
  onScroll();

  const links = [...document.querySelectorAll(".nav__links a")];
  const sections = links.map((a) => document.querySelector(a.getAttribute("href")));
  const navIO = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((a) => a.classList.toggle("is-active", a.getAttribute("href") === `#${e.target.id}`));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  sections.forEach((s) => s && navIO.observe(s));

  /* ---------- Mobile menu ---------- */
  const toggle = document.getElementById("navToggle");
  const setMenu = (open) => {
    nav.classList.toggle("is-open", open);
    toggle.setAttribute("aria-expanded", String(open));
  };
  toggle.addEventListener("click", () => setMenu(!nav.classList.contains("is-open")));
  links.forEach((a) => a.addEventListener("click", () => setMenu(false)));

  /* ---------- Copy email ---------- */
  const emailBtn = document.getElementById("emailCopy");
  const hint = document.getElementById("emailHint");
  const hintLabel = hint.textContent;
  emailBtn.addEventListener("click", async () => {
    const email = emailBtn.dataset.email;
    try {
      await navigator.clipboard.writeText(email);
      hint.textContent = "¡Copiado! ✓";
    } catch {
      location.href = `mailto:${email}`;
    }
    setTimeout(() => (hint.textContent = hintLabel), 2000);
  });

  /* ---------- Year ---------- */
  document.getElementById("year").textContent = new Date().getFullYear();

  if (reduceMotion || !finePointer) return;

  /* ---------- Cursor glow ---------- */
  const glow = document.querySelector(".cursor-glow");
  // El loop se detiene cuando el brillo alcanza al cursor y se reanuda al moverlo.
  let gx = innerWidth / 2, gy = innerHeight / 3, tx = gx, ty = gy, glowFrame = 0;
  const glowLoop = () => {
    gx += (tx - gx) * 0.12;
    gy += (ty - gy) * 0.12;
    glow.style.transform = `translate(${gx}px, ${gy}px)`;
    glowFrame = Math.abs(tx - gx) + Math.abs(ty - gy) > 0.2 ? requestAnimationFrame(glowLoop) : 0;
  };
  addEventListener("pointermove", (e) => {
    tx = e.clientX; ty = e.clientY;
    if (!glowFrame) glowFrame = requestAnimationFrame(glowLoop);
  }, { passive: true });
  glowLoop();

  const resetTransform = (e) => (e.currentTarget.style.transform = "");

  /* ---------- Magnetic buttons ---------- */
  document.querySelectorAll(".magnetic").forEach((btn) => {
    btn.addEventListener("pointermove", (e) => {
      const r = btn.getBoundingClientRect();
      const x = e.clientX - (r.left + r.width / 2);
      const y = e.clientY - (r.top + r.height / 2);
      btn.style.transform = `translate(${x * 0.18}px, ${y * 0.3}px)`;
    });
    btn.addEventListener("pointerleave", resetTransform);
  });

  /* ---------- Tilt cards + spotlight ---------- */
  document.querySelectorAll(".tilt").forEach((card) => {
    card.addEventListener("pointermove", (e) => {
      const r = card.getBoundingClientRect();
      const px = (e.clientX - r.left) / r.width;
      const py = (e.clientY - r.top) / r.height;
      card.style.setProperty("--mx", `${px * 100}%`);
      card.style.setProperty("--my", `${py * 100}%`);
      card.style.transform = `perspective(900px) rotateX(${(0.5 - py) * 6}deg) rotateY(${(px - 0.5) * 8}deg) translateY(-4px)`;
    });
    card.addEventListener("pointerleave", resetTransform);
  });

  /* ---------- Avatar parallax ---------- */
  const avatar = document.getElementById("avatar");
  const hero = document.querySelector(".hero");
  hero.addEventListener("pointermove", (e) => {
    const x = e.clientX / innerWidth - 0.5;
    const y = e.clientY / innerHeight - 0.5;
    avatar.style.transform = `perspective(1000px) rotateY(${x * 10}deg) rotateX(${-y * 10}deg)`;
  });
  hero.addEventListener("pointerleave", () => (avatar.style.transform = ""));
})();

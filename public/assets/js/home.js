/* Otaki Seafoods homepage interactivity:
 * - Live NZ open/closed status (Pacific/Auckland)
 * - 3D mouse-tilt + scroll parallax on the hero visual
 * - Gentle scroll reveal for sections
 * - Web3Forms contact form submission
 */
(function () {
  var reducedMotion = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* 1. Live Open / Closed Status in New Zealand time */
  (function initHoursStatus() {
    var pill = document.getElementById('open-status');
    var p = {};
    try {
      new Intl.DateTimeFormat('en-NZ', {
        timeZone: 'Pacific/Auckland',
        weekday: 'short',
        hour: 'numeric',
        minute: 'numeric',
        hourCycle: 'h23'
      }).formatToParts(new Date()).forEach(function (part) {
        p[part.type] = part.value;
      });
    } catch (e) {
      return;
    }

    var day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].indexOf(p.weekday);
    if (day < 0) return;
    var now = Number(p.hour) * 60 + Number(p.minute);

    // Matches contact-us.html opening hours:
    // Mon: 4pm - 9pm | Tue-Thu: 11am - 2pm, 4:30pm - 9pm | Fri-Sun: 11am - 9pm
    var SCHEDULE = {
      0: [[11 * 60, 21 * 60]],
      1: [[16 * 60, 21 * 60]],
      2: [[11 * 60, 14 * 60], [16 * 60 + 30, 21 * 60]],
      3: [[11 * 60, 14 * 60], [16 * 60 + 30, 21 * 60]],
      4: [[11 * 60, 14 * 60], [16 * 60 + 30, 21 * 60]],
      5: [[11 * 60, 21 * 60]],
      6: [[11 * 60, 21 * 60]]
    };

    function fmt(m) {
      var h = Math.floor(m / 60);
      var mm = m % 60;
      var ap = h >= 12 ? 'pm' : 'am';
      return ((h + 11) % 12 + 1) + (mm ? ':' + String(mm).padStart(2, '0') : '') + ap;
    }

    var ranges = SCHEDULE[day] || [];
    var isOpen = false;
    var text = '';

    for (var i = 0; i < ranges.length; i++) {
      if (now >= ranges[i][0] && now < ranges[i][1]) {
        isOpen = true;
        text = 'Open now until ' + fmt(ranges[i][1]);
        break;
      }
      if (now < ranges[i][0]) {
        text = 'Closed now, opens today at ' + fmt(ranges[i][0]);
        break;
      }
    }

    if (!text) {
      var nextRanges = SCHEDULE[(day + 1) % 7];
      text = 'Closed now, opens tomorrow at ' + fmt(nextRanges[0][0]);
    }

    if (pill) {
      pill.textContent = text;
      pill.classList.add(isOpen ? 'is-open' : 'is-closed');
    }

    // Highlight today's row (NZ weekday 0=Sun..6=Sat)
    var row = document.querySelector('.hours-list li[data-day="' + day + '"]');
    if (row) row.classList.add('is-today');
  })();

  /* 2. 3D mouse-tilt + scroll parallax on the hero fish & chips card */
  (function initHeroMotion() {
    if (reducedMotion) return;
    var stage = document.getElementById('hero-stage');
    var card = document.getElementById('hero-card-3d');
    if (!stage || !card) return;

    var rx = 0, ry = 0, targetRx = 0, targetRy = 0;
    var scrollY = 0;
    var active = false;
    var raf = null;

    function apply() {
      raf = null;
      rx += (targetRx - rx) * 0.14;
      ry += (targetRy - ry) * 0.14;
      var py = Math.min(scrollY * 0.12, 48);

      if (active || Math.abs(rx) > 0.05 || Math.abs(ry) > 0.05) {
        card.style.animation = 'none';
        card.style.transform = 'translate3d(0,' + py.toFixed(1) + 'px,0) rotateX(' + rx.toFixed(2) + 'deg) rotateY(' + ry.toFixed(2) + 'deg)';
        raf = requestAnimationFrame(apply);
      } else {
        card.style.transform = py > 0.5 ? 'translate3d(0,' + py.toFixed(1) + 'px,0)' : '';
        card.style.animation = py > 0.5 ? 'none' : '';
      }
    }

    function schedule() {
      if (!raf) raf = requestAnimationFrame(apply);
    }

    stage.addEventListener('pointermove', function (e) {
      if (e.pointerType !== 'mouse') return;
      var rect = stage.getBoundingClientRect();
      var x = (e.clientX - rect.left) / rect.width;
      var y = (e.clientY - rect.top) / rect.height;
      active = true;
      targetRy = (x - 0.5) * 11;
      targetRx = (0.5 - y) * 9;
      schedule();
    });

    stage.addEventListener('pointerleave', function () {
      active = false;
      targetRx = 0;
      targetRy = 0;
      schedule();
    });

    window.addEventListener('scroll', function () {
      scrollY = window.scrollY || window.pageYOffset || 0;
      schedule();
    }, { passive: true });
  })();

  /* 3. Scroll reveal for lower sections */
  (function initReveal() {
    var nodes = document.querySelectorAll('.reveal');
    if (!nodes.length || reducedMotion || typeof IntersectionObserver === 'undefined') return;
    document.documentElement.classList.add('js-reveal');
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('in-view');
          io.unobserve(entry.target);
        }
      });
    }, { threshold: 0.12 });
    nodes.forEach(function (node) { io.observe(node); });
  })();

  /* 4. Contact form: Web3Forms endpoint */
  (function initContactForm() {
    var form = document.getElementById('contact-form');
    if (!form) return;
    var msg = document.getElementById('form-msg');
    var btn = form.querySelector('button[type="submit"]');

    function show(ok, text) {
      if (!msg) return;
      msg.hidden = false;
      msg.className = 'form-alert ' + (ok ? 'form-alert-success' : 'form-alert-danger');
      msg.textContent = text;
    }

    form.addEventListener('submit', function (e) {
      e.preventDefault();
      if (msg) msg.hidden = true;
      if (btn) btn.disabled = true;

      var ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 12000) : null;

      var payload = {
        access_key: form.dataset.key,
        subject: 'Otaki Seafoods website enquiry',
        from_name: 'Otaki Seafoods Website',
        replyto: form.elements.email.value,
        name: form.elements.name.value,
        phone: form.elements.phone.value,
        email: form.elements.email.value,
        message: form.elements.message.value,
        botcheck: form.elements.botcheck ? form.elements.botcheck.checked : false
      };

      fetch('https://api.web3forms.com/submit', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        signal: ctrl ? ctrl.signal : undefined,
        body: JSON.stringify(payload)
      }).then(function (r) {
        return r.json().then(function (j) { return { ok: r.ok, data: j }; });
      }).then(function (res) {
        if (!res.ok || !res.data.success) throw new Error((res.data && res.data.message) || 'failed');
        form.reset();
        show(true, "Thanks, we've got your message and will get back to you soon.");
      }).catch(function () {
        show(false, "Your message didn't send. Check your connection and try again, or call 06-3640984.");
      }).then(function () {
        if (timer) clearTimeout(timer);
        if (btn) btn.disabled = false;
      });
    });
  })();
})();

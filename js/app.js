(() => {
  "use strict";

  // ============================================================ settings
  const C = { APP_NAME: "TodaHub", ZONE: "Mamburao", COMMISSION: 1, ...(window.CONFIG || {}) };
  C.COMMISSION = Number(C.COMMISSION) || 1;
  const POLICE = "0998 598 5841";
  const FARES = [
    ["Poblacion", "CATV", 20],
    ["Poblacion", "Dike", 20],
    ["Barangay 1", "Airport", 25],
    ["Poblacion", "Capitol", 20],
    ["Market", "San Luis", 30],
    ["OMSC Campus", "Main Road", 20],
    ["Payompon", "Capitol", 20]
  ];
  const STATIONS = [
    { name: "Petron Mamburao", loc: "National Road, Mamburao", status: "OPEN", dist: "450m away" },
    { name: "Shell Station", loc: "Poblacion, Mamburao", status: "OPEN", dist: "800m away" },
    { name: "Caltex Payompon", loc: "Payompon Highway, Mamburao", status: "OPEN", dist: "1.4km away" }
  ];
  const DB_KEY = "todahub_db_v3";
  const SESSION_KEY = "todahub_session";

  // ============================================================ data (localStorage)
  function hash(s) {
    let h = 5381;
    for (const ch of s) h = ((h << 5) + h + ch.charCodeAt(0)) >>> 0;
    return String(h);
  }
  function save() { localStorage.setItem(DB_KEY, JSON.stringify(db)); }

  function seedDb() {
    const mk = (name, role, plate, ridesCount = 0) => ({
      name, role, plate: plate || null, ridesCount, terminal: "Mamburao Public Market", pass: hash("demo1234")
    });
    const now = new Date().toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });
    const d = {
      users: {
        "carla@example.com": mk("Carla Ramos", "commuter"),
        "arjay@example.com": mk("Arjay Facalarin", "driver", "115", 842),
        "jacob@example.com": mk("Jacob Reyes", "driver", "111", 723),
        "peter@example.com": mk("Peter Santos", "driver", "098", 209)
      },
      rides: [
        {
          id: 1, email: "carla@example.com", origin: "OMSC Campus", dest: "Main Road", fare: 20,
          driverEmail: "arjay@example.com", driverName: "Arjay Facalarin", plate: "115",
          status: "completed", when: null, note: "", pay: "Cash", rating: 5, created: "Yesterday · 4:30 PM"
        },
        {
          id: 2, email: "carla@example.com", origin: "Payompon", dest: "Capitol", fare: 20,
          driverEmail: "arjay@example.com", driverName: "Arjay Facalarin", plate: "115",
          status: "completed", when: null, note: "", pay: "Cash", rating: 5, created: "2 days ago · 6:02 PM"
        }
      ],
      contacts: {},
      wallets: {},
      reports: [],
      notifications: {
        "carla@example.com": [
          { id: 1, title: "Welcome to TodaHub!", body: "Verified TODA dispatch is active across Mamburao.", time: now, read: false },
          { id: 2, title: "Fare Milestones", body: "New Fixed Fare Matrix active for Mamburao Zone.", time: now, read: true }
        ],
        "arjay@example.com": [
          { id: 1, title: "Verified TODA Member", body: "You are #3 in the School Gate Queue.", time: now, read: false }
        ]
      },
      fuelLogs: {
        "arjay@example.com": [
          { id: 1, station: "Petron Mamburao", amount: 180, liters: 3.2, date: "May 09, 2026" },
          { id: 2, station: "Shell Station", amount: 250, liters: 4.5, date: "May 07, 2026" }
        ]
      },
      maintenance: {
        "arjay@example.com": {
          oil: 80,
          tires: 45,
          parts: [
            { id: 1, name: "Spark Plug", price: 150, logged: false },
            { id: 2, name: "Drive Chain", price: 450, logged: false }
          ]
        }
      },
      nextId: 20
    };
    localStorage.setItem(DB_KEY, JSON.stringify(d));
    return d;
  }

  function load() {
    try {
      const d = JSON.parse(localStorage.getItem(DB_KEY));
      if (d && d.users) {
        d.notifications ||= {};
        d.fuelLogs ||= {};
        d.maintenance ||= {};
        return d;
      }
    } catch (e) { /* fall through */ }
    return seedDb();
  }
  let db = load();

  // ============================================================ helpers
  const $ = s => document.querySelector(s);
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c =>
    ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
  const money = n => "₱" + Number(n).toFixed(2);
  const homeFor = u => (u.role === "commuter" ? "home" : "drive");
  const stamp = () => new Date().toLocaleString("en-PH", { dateStyle: "medium", timeStyle: "short" });

  const me = () => {
    const email = localStorage.getItem(SESSION_KEY);
    return email && db.users[email] ? { email, ...db.users[email] } : null;
  };
  const wallet = email => (db.wallets[email] ||= { balance: 20, online: true, earnings: 600, trips: 30, tx: [
    "-₱1.00 (Transaction Fee) · 10:30 AM",
    "-₱1.00 (Transaction Fee) · 9:00 AM"
  ] });
  const contactsFor = u => (db.contacts[u.email] ||= u.role === "driver"
    ? [["Terminal Officer", "0965 763 9840"]]
    : [["Dad", "0965 763 9840"], ["Mom", "0965 725 1234"]]);
  const notifsFor = email => (db.notifications[email] ||= []);
  const fuelFor = email => (db.fuelLogs[email] ||= []);
  const maintFor = email => (db.maintenance[email] ||= {
    oil: 80, tires: 45,
    parts: [
      { id: 1, name: "Spark Plug", price: 150, logged: false },
      { id: 2, name: "Drive Chain", price: 450, logged: false }
    ]
  });

  function pushNotif(email, title, body) {
    if (!email || !db.users[email]) return;
    notifsFor(email).unshift({ id: db.nextId++, title, body, time: stamp(), read: false });
  }

  const onlineDrivers = () => Object.entries(db.users)
    .filter(([e, u]) => u.role === "driver" && wallet(e).online);
  const activeRide = email => db.rides.find(r => r.email === email && ["active", "pending"].includes(r.status));

  function driverRating(driverEmail) {
    const rated = db.rides.filter(r => r.driverEmail === driverEmail && r.rating);
    if (!rated.length) return "4.9";
    return (rated.reduce((s, r) => s + r.rating, 0) / rated.length).toFixed(1);
  }

  function newRide(email, fare, driverEmail, status, when, note = "", pay = "Cash") {
    const d = db.users[driverEmail];
    const ride = {
      id: db.nextId++, email, origin: fare[0], dest: fare[1], fare: fare[2],
      driverEmail: driverEmail || null,
      driverName: d ? d.name : "Any available driver",
      plate: d ? d.plate : "-",
      status, when: when || null, note: note.trim(), pay, rating: null, created: stamp()
    };
    db.rides.push(ride);
    return ride;
  }

  function miniMapHtml(isDriver = false, active = null) {
    return `
      <div class="map-card">
        <svg viewBox="0 0 360 155" class="map-svg" aria-label="Mamburao Route Map">
          <rect width="360" height="155" fill="#F4F1EA"/>
          <path d="M0 40 L360 65 M0 115 L360 95 M90 0 L115 155 M245 0 L225 155" stroke="#FFFFFF" stroke-width="10"/>
          <path d="M0 40 L360 65 M0 115 L360 95 M90 0 L115 155 M245 0 L225 155" stroke="#E2DDD2" stroke-width="1.5"/>
          <path d="M110 50 Q 175 80 235 102" stroke="#E6B800" stroke-width="4" stroke-dasharray="6 4" fill="none"/>
          <circle cx="110" cy="50" r="8" fill="#1A1A1A"/>
          <circle cx="110" cy="50" r="3.5" fill="#FFD60A"/>
          <rect x="64" y="22" width="92" height="20" rx="10" fill="#1A1A1A"/>
          <text x="110" y="35" text-anchor="middle" fill="#FFD60A" font-size="9.5" font-weight="700">
            ${isDriver ? "Your Tricycle" : "Your Location"}
          </text>
          <text x="48" y="88" fill="#6B6B6B" font-size="8.5" font-weight="600">Mindoro High School</text>
          <text x="185" y="46" fill="#6B6B6B" font-size="8.5" font-weight="600">7-Eleven Mamburao</text>
          <circle cx="235" cy="102" r="9" fill="#FFD60A" stroke="#1A1A1A" stroke-width="2"/>
          <rect x="172" y="115" width="128" height="28" rx="8" fill="#FFFFFF" stroke="#E6B800"/>
          <text x="236" y="127" text-anchor="middle" fill="#1A1A1A" font-size="8.5" font-weight="800">
            ${isDriver ? (active ? "Passenger Pickup Pin" : "School Gate Terminal") : (active ? `${active.driverName} (#${active.plate})` : "Kuya Arjay (#115)")}
          </text>
          <text x="236" y="138" text-anchor="middle" fill="#2E7D32" font-size="8" font-weight="700">
            ${isDriver ? "● GPS Active · Mamburao" : "● 2 min away · VERIFIED"}
          </text>
        </svg>
        <a href="#/sos" class="map-sos">SOS</a>
      </div>`;
  }

  let pending = null;
  const setFlash = (m, t = "success") => { pending = { m, t }; };
  function flashHtml() {
    const f = pending; pending = null;
    return f ? `<div class="flash ${f.t}">${esc(f.m)}</div>` : "";
  }
  function notify(m, t = "error") {
    const c = $(".content");
    if (!c) return;
    c.querySelector(".flash")?.remove();
    c.insertAdjacentHTML("afterbegin", `<div class="flash ${t}">${esc(m)}</div>`);
    scrollTo(0, 0);
  }

  // ============================================================ layout
  let current = "";
  function shell(u, body) {
    const items = !u ? [] : u.role === "commuter"
      ? [
          ["home", "⌂", "Home"],
          ["dashboard", "⊞", "Dashboard"],
          ["emergency", "✆", "Emergency"],
          ["fare", "≣", "Fare Matrix"],
          ["history", "◷", "History"]
        ]
      : [
          ["drive", "➤", "Drive"],
          ["wallet", "▭", "Wallet"],
          ["emergency", "✆", "Emergency"],
          ["logs", "≣", "Trip Logs"],
          ["tools", "⚒", "Tools"]
        ];

    const unread = u ? notifsFor(u.email).filter(n => !n.read).length : 0;
    const incomingCount = u && u.role === "driver"
      ? db.rides.filter(r => ["pending", "scheduled"].includes(r.status) && (!r.driverEmail || r.driverEmail === u.email)).length
      : 0;

    return `
      <header class="topbar">
        <a href="#/" class="logo">TODA<span>HUB</span></a>
        ${u ? `
          <div class="top-actions">
            ${u.role === "driver" ? `
              <a class="icon-btn ${current === "requests" ? "active-icon" : ""}" href="#/requests" title="Passenger Handshake Requests">
                🤝${incomingCount ? `<span class="badge">${incomingCount}</span>` : ""}
              </a>` : ""}
            <a class="icon-btn ${current === "notifications" ? "active-icon" : ""}" href="#/notifications" title="Notifications">
              🔔${unread ? `<span class="badge">${unread > 9 ? "9+" : unread}</span>` : ""}
            </a>
            <a class="icon-btn ${current === "account" ? "active-icon" : ""}" href="#/account" title="Account Settings">⚙</a>
          </div>` : ""}
      </header>
      <main class="content">${flashHtml()}${body}</main>
      ${u ? `<nav class="bottom-nav">${items.map(([p, i, l]) =>
        `<a href="#/${p}" class="${current === p ? "active" : ""}"><span>${i}</span>${l}</a>`).join("")}</nav>` : ""}`;
  }

  // ============================================================ pages
  const PAGES = {
    login() {
      return `
      <section class="auth">
        <div class="brand-hero">Mamburao Smart Tricycle Dispatch</div>
        <h1>Welcome back</h1>
        <p class="muted">Log in to continue to ${esc(C.APP_NAME)}</p>
        <form data-form="login" class="stack">
          <input name="email" type="email" placeholder="Email Address" required>
          <input name="password" type="password" placeholder="Password" required>
          <button class="btn">Log In</button>
        </form>
        <p class="switch">New here? <a href="#/signup">Create an account</a></p>
        <div class="notice"><b>Demo accounts</b> (password: <code>demo1234</code>)<br>
          • Commuter: <code>carla@example.com</code><br>
          • Driver: <code>arjay@example.com</code></div>
      </section>`;
    },

    signup() {
      return `
      <section class="auth">
        <h1>Create Account</h1>
        <p class="muted">Join the ${esc(C.APP_NAME)} community today</p>
        <form data-form="signup" class="stack">
          <div class="segmented">
            <label><input type="radio" name="role" value="commuter" checked><span>Commuter</span></label>
            <label><input type="radio" name="role" value="driver"><span>Driver</span></label>
          </div>
          <input name="name" placeholder="Full Name" required>
          <input name="email" type="email" placeholder="Email Address" required>
          <input name="password" type="password" placeholder="Password (min. 4 chars)" required>
          <input name="plate" id="plate" placeholder="TODA Plate Number (e.g. 115)" hidden>
          <button class="btn">Sign Up</button>
        </form>
        <p class="switch">Already have an account? <a href="#/login">Log in</a></p>
      </section>`;
    },

    // ---------------- notifications (both roles)
    notifications(u) {
      const list = notifsFor(u.email);
      const unread = list.filter(n => !n.read).length;
      return `
      <div class="row" style="margin-bottom:12px">
        <div>
          <h2>Notifications</h2>
          <small class="muted">${unread ? `${unread} unread alert${unread > 1 ? "s" : ""}` : "All caught up"}</small>
        </div>
        ${unread ? `<button class="btn small outline" data-act="markAllRead">Mark all as read</button>` : ""}
      </div>
      ${list.length ? list.map(n => `
        <div class="card ${n.read ? "" : "yellow unread-card"}" data-act="readNotif" data-id="${n.id}" style="cursor:pointer">
          <div class="row">
            <b>${!n.read ? `<span class="dot">●</span> ` : ""}${esc(n.title)}</b>
            <small class="muted">${esc(n.time)}</small>
          </div>
          <p class="muted" style="margin:6px 0 0">${esc(n.body)}</p>
        </div>`).join("") : `
        <div class="card center muted" style="padding:28px 14px">No notifications yet.</div>`}`;
    },

    // ---------------- COMMUTER PAGES
    home(u) {
      const mine = db.rides.filter(r => r.email === u.email);
      const active = mine.find(r => r.status === "active");
      const pendingReq = mine.find(r => r.status === "pending");

      return `
      <div class="profile">
        <div class="avatar">${esc(u.name[0])}</div>
        <div>
          <h2>${esc(u.name)}</h2>
          <span class="pill">Current Zone: ${esc(C.ZONE)}</span>
        </div>
      </div>
      ${active ? `
        <div class="banner active">
          <b>RIDE CONFIRMED</b>
          <p>${esc(active.driverName)} (#${esc(active.plate)}) is on the way.<br>
             ${esc(active.origin)} → ${esc(active.dest)} · ${money(active.fare)}</p>
          <button class="btn small dark" data-act="endRide" data-id="${active.id}"
                  data-confirm="Complete and end this ride?">End Ride</button>
        </div>` : pendingReq ? `
        <div class="banner active">
          <b>⏳ WAITING FOR DRIVER HANDSHAKE</b>
          <p>Sent request to <b>${esc(pendingReq.driverName)}</b> (#${esc(pendingReq.plate)})<br>
             ${esc(pendingReq.origin)} → ${esc(pendingReq.dest)} · ${money(pendingReq.fare)}</p>
          <button class="link-btn" data-act="cancelRide" data-id="${pendingReq.id}">Cancel Request</button>
        </div>` : `
        <div class="banner"><b>NO ACTIVE RIDE</b><p>Select Book Now, Schedule, or Scan Driver QR below.</p></div>`}

      <div class="tiles">
        <a class="tile" href="#/book"><span>🛺</span><b>BOOK NOW</b><small>Ride Immediately!</small></a>
        <a class="tile" href="#/schedule"><span>▦</span><b>SCHEDULE FOR LATER</b><small>Pre-book a Trip!</small></a>
        <a class="tile" href="#/scan"><span>⊞</span><b>SCAN DRIVER QR</b><small>Instant Boarding</small></a>
      </div>
      ${miniMapHtml(false, active || pendingReq)}`;
    },

    dashboard(u) {
      const mine = db.rides.filter(r => r.email === u.email);
      const active = mine.find(r => r.status === "active");
      const recent = mine.slice().reverse().slice(0, 2);
      const done = mine.filter(r => r.status === "completed");
      const saved = done.length * 15;
      const favDriver = db.users["arjay@example.com"];

      return `
      <div class="profile">
        <div class="avatar">${esc(u.name[0])}</div>
        <div><h2>${esc(u.name)}</h2><span class="pill">Current Zone: ${esc(C.ZONE)}</span></div>
      </div>
      <div class="banner ${active ? "active" : ""}">
        <b>${active ? `ACTIVE: ${esc(active.origin)} → ${esc(active.dest)}` : "NO ACTIVE RIDE"}</b>
      </div>
      <h3>Recent Travel Log</h3>
      <div class="two-col">
        ${recent.length ? recent.map(r => `
          <div class="card yellow">
            <b style="font-size:12px">${esc(r.origin)} → ${esc(r.dest)}</b><br>
            <small class="muted">${money(r.fare)}</small>
            <button class="btn small" style="width:100%;margin-top:8px" data-act="rebook" data-id="${r.id}">Re-Book</button>
          </div>`).join("") : `<div class="card muted" style="grid-column:span 2">No recent trips yet.</div>`}
      </div>
      <div class="card yellow">
        <b>SAFETY &amp; EMERGENCY</b>
        <p class="muted" style="margin:2px 0 8px">Emergency Contact Sync</p>
        <a class="btn small" style="width:100%" href="#/emergency">ADD / EDIT CONTACT</a>
      </div>
      <div class="two-col">
        <div class="card yellow">
          <small class="muted">Favorite Driver</small><br>
          <b>${esc(favDriver.name)}</b><br>
          <small style="color:var(--yellow-d)">★★★★★</small>
          <a class="btn small" style="width:100%;margin-top:8px" href="#/book">REQUEST</a>
        </div>
        <div class="card yellow center">
          <small class="muted">TOTAL SAVED</small>
          <div class="big" style="font-size:24px;margin:8px 0">₱${saved || 135}</div>
          <div class="mini-bars"><span></span><span></span><span></span><span></span><span></span></div>
        </div>
      </div>`;
    },

    scan(u) {
      if (activeRide(u.email)) {
        setFlash("You already have an active ride.", "error");
        return go("home");
      }
      const drivers = onlineDrivers();
      return `
      <h2>Scan Driver QR</h2>
      <p class="muted">Instant boarding at TODA terminals</p>
      <div class="qr-box">
        <div class="qr-frame">
          <div class="qr-line"></div>
          <span>⊞</span>
        </div>
        <small class="muted">Align TODA Plate QR inside frame or enter plate manually</small>
      </div>
      <form data-form="qrBoard" class="stack">
        <label class="label">Select Route</label>
        <select name="route">
          ${FARES.map((f, i) => `<option value="${i}">${esc(f[0])} → ${esc(f[1])} (${money(f[2])})</option>`).join("")}
        </select>
        <label class="label">Driver Plate Number</label>
        <input name="plate" placeholder="e.g. 115, 111, or 098" required>
        <button class="btn">Instant Board Now</button>
      </form>
      <p class="muted center" style="margin-top:10px">Online Plates: ${drivers.map(([, d]) => `#${d.plate}`).join(", ") || "None"}</p>`;
    },

    book(u) {
      if (activeRide(u.email)) {
        setFlash("You already have an active ride. End it first.", "error");
        return go("home");
      }
      const drivers = onlineDrivers();
      return `
      <h2>Verify &amp; Board</h2>
      <form data-form="book" class="stack">
        <label class="label">Pick-Up &amp; Drop-Off Route</label>
        <select name="route" id="route">
          ${FARES.map((f, i) => `<option value="${i}">${esc(f[0])} → ${esc(f[1])}</option>`).join("")}
        </select>
        <div class="fare-box">
          <div><span>Total Fare</span><br><small>FIXED PRICE • CASH ONLY</small></div>
          <b id="fare">${money(FARES[0][2])}</b>
        </div>
        <label class="label">Select TODA-Verified Driver</label>
        ${drivers.length ? `
          <div class="driver-grid">
            ${drivers.map(([email, d], i) => `
              <label class="driver">
                <input type="radio" name="driver" value="${esc(email)}" ${i === 0 ? "checked" : ""}>
                <div class="card-in">
                  <div class="avatar sm">${esc(d.name[0])}</div>
                  <b>${esc(d.name.split(" ")[0])} #${esc(d.plate)}</b>
                  <span class="pill" style="font-size:9px;padding:2px 6px">★ ${driverRating(email)}</span>
                  <small>${d.ridesCount || 200} Rides</small>
                </div>
              </label>`).join("")}
          </div>
          <button class="btn">🤝 Handshake &amp; Board</button>` : `
          <div class="notice">No drivers are online right now. Try again soon or schedule a ride.</div>`}
      </form>`;
    },

    booked(u, id) {
      const r = db.rides.find(x => x.id === Number(id) && x.email === u.email);
      if (!r) return go("home");
      return `
      <section class="hero">
        <div class="check">🤝</div>
        <h1>${r.status === "pending" ? "Handshake Sent!" : "Booking Confirmed!"}</h1>
        <p class="muted">${r.status === "pending"
          ? "Waiting for the driver to accept your handshake request."
          : "You and the driver have a deal. Please wait for your ride."}</p>
      </section>
      <div class="card" style="margin-top:24px">
        <small class="muted">TRANSACTION DETAILS</small>
        <p><b>Driver:</b> ${esc(r.driverName)} (#${esc(r.plate)})</p>
        <p><b>Route:</b> ${esc(r.origin)} → ${esc(r.dest)}</p>
        <p><b>Fare:</b> ${money(r.fare)} (cash)</p>
        <span class="pill green">Status: Verified TODA Member</span>
      </div>
      <a class="btn" href="#/home">BACK TO HOME</a>`;
    },

    schedule() {
      const today = new Date().toISOString().slice(0, 10);
      const drivers = Object.entries(db.users).filter(([, u]) => u.role === "driver");
      return `
      <h2>Plan Your Ride</h2>
      <p class="muted">Schedule for Later</p>
      <form data-form="schedule" class="stack">
        <div class="fare-box" style="flex-direction:column;align-items:stretch;gap:8px">
          <small style="align-self:flex-start">DATE &amp; TIME SLOT</small>
          <div class="two-col">
            <input type="date" name="date" min="${today}" required>
            <input type="time" name="time" required>
          </div>
        </div>
        <label class="label">Route Lock</label>
        <select name="route" id="route">
          ${FARES.map((f, i) => `<option value="${i}">${esc(f[0])} → ${esc(f[1])}</option>`).join("")}
        </select>
        <div class="fare-box"><span>Fixed Fare</span><b id="fare">${money(FARES[0][2])}</b></div>
        <label class="label">Driver Preference (Optional)</label>
        <select name="driver">
          <option value="">Any available driver</option>
          ${drivers.map(([e, d]) => `<option value="${esc(e)}">${esc(d.name)} #${esc(d.plate)} · TODA Verified</option>`).join("")}
        </select>
        <button class="btn">Confirm Schedule</button>
      </form>`;
    },

    fare() {
      return `
      <h2 style="margin-bottom:12px">Fare Matrix</h2>
      <table>
        <thead><tr><th>Origin</th><th>Destination</th><th>Fare</th></tr></thead>
        <tbody>
          ${FARES.map(f => `<tr><td>${esc(f[0])}</td><td>${esc(f[1])}</td><td><b>${money(f[2])}</b></td></tr>`).join("")}
        </tbody>
      </table>
      <p class="muted center" style="margin-top:12px">[Pricing is TODA certified. Commuter pays Fare in cash.]</p>`;
    },

    history(u) {
      const mine = db.rides.filter(r => r.email === u.email).reverse();
      const done = mine.filter(r => r.status === "completed");
      const spent = done.reduce((s, r) => s + r.fare, 0);
      return `
      <h3 style="margin-top:6px">Reliability &amp; Savings Summary</h3>
      <div class="stats">
        <div><b>${done.length}</b><small>Total Rides</small></div>
        <div><b>5.0</b><small>Rating Average</small></div>
        <div><b>₱${spent}</b><small>Total Spent</small></div>
      </div>
      <h3>Travel History</h3>
      ${mine.length ? mine.map(r => `
        <div class="card yellow">
          <div class="row">
            <div>
              <b>${esc(r.driverName)} (#${esc(r.plate)})</b><br>
              <small class="muted">${esc(r.origin)} → ${esc(r.dest)} · ${money(r.fare)}</small>
            </div>
            ${["completed", "cancelled"].includes(r.status) ? `
              <button class="btn small" data-act="rebook" data-id="${r.id}">Re-Book</button>` : `
              <span class="pill">${esc(r.status)}</span>`}
          </div>
          ${r.status === "completed" && r.driverEmail ? `
            <div class="row" style="margin-top:8px;padding-top:8px;border-top:1px solid #EEE">
              <small class="muted">${r.rating ? `Rated: <b>${"★".repeat(r.rating)}</b>` : "Rate Driver:"}</small>
              <div class="star-row">
                ${[1, 2, 3, 4, 5].map(s => `
                  <button class="star-btn ${(r.rating || 0) >= s ? "lit" : ""}" data-act="rateRide" data-id="${r.id}:${s}">★</button>`).join("")}
              </div>
            </div>` : ""}
        </div>`).join("") : `<div class="card center muted">No rides yet.</div>`}`;
    },

    // ---------------- EMERGENCY (both roles)
    emergency(u) {
      const contacts = contactsFor(u);
      return `
      <h2 style="margin-bottom:12px">Safety &amp; Emergency</h2>
      <div class="card red">
        <b style="color:var(--red)">PANIC ACCESSIBILITY SHORTCUT</b>
        <p class="muted">If you don't have internet access or can't type, press below.</p>
        <a class="btn red" href="tel:${POLICE}">✆ CALL MAMBURAO POLICE NOW · ${POLICE}</a>
      </div>
      <a class="btn red" href="#/sos" style="margin-bottom:12px">✆ SOS (5-second alert)</a>
      <details>
        <summary>▣ Report to Police (Digital Report)</summary>
        <form data-form="report" class="stack">
          <select name="category" required>
            <option value="">Select Incident Category</option>
            <option>Threat / Physical Harassment</option>
            <option>Robbery / Theft (Pagnanakaw)</option>
            <option>Scam / Extortion (Pangingikil)</option>
            <option>Reckless Driving Endangering Safety</option>
            <option>Suspicious / Deviant Activity</option>
          </select>
          <input name="unit" placeholder="Tricycle Unit / Body Number (e.g. L-234)">
          <input name="where" placeholder="Where are you? (e.g. Tayamaan)" required>
          <textarea name="details" placeholder="Describe the situation or the suspect..."></textarea>
          <button class="btn dark">TRANSMIT DIGITAL REPORT</button>
        </form>
      </details>
      <details>
        <summary>✚ Call Medical Services</summary>
        <div class="list-item"><b>Local MDRRMO Rescue Team</b> <small class="muted">(24/7)</small><br>
          <a href="tel:09773379723">GLOBE: 0977-337-9723</a><br>
          <a href="tel:09606918466">SMART: 0960-691-8466</a></div>
        <div class="list-item"><b>Provincial District Hospital (OMPH)</b><br><small class="muted">Payompon, Mamburao</small></div>
        <div class="notice">Critical Guidelines While Waiting: Stay calm, ensure environmental safety, apply direct pressure to bleeding.</div>
      </details>
      <h3>Emergency Contacts</h3>
      ${contacts.map(([n, num], i) => `
        <div class="card yellow row">
          <div><b>${esc(n)}</b><br><small class="muted">${esc(num)}</small></div>
          <div class="row">
            <a class="btn small" href="tel:${esc(num)}">✆</a>
            <button class="link-btn" data-act="removeContact" data-id="${i}">Remove</button>
          </div>
        </div>`).join("")}
      <details>
        <summary>+ Add New Contact</summary>
        <form data-form="contact" class="stack">
          <input name="name" placeholder="Name" required>
          <input name="number" placeholder="Phone number" required>
          <button class="btn">Save Contact</button>
        </form>
      </details>`;
    },

    sos() {
      return `
      <section class="sos-screen">
        <h2>EMERGENCY SOS</h2>
        <p id="sos-status">Broadcasting Distress Signal...</p>
        <div class="sos-circle"><div id="sos-count">5</div><small id="sos-cap">Seconds Remaining</small></div>
        <ul><li>⚑ Current Status: Sending Location Data...</li><li>▣ Notifying Registered Guardian Contacts</li></ul>
        <a class="btn light" href="#/">CANCEL ALERT</a>
      </section>`;
    },

    // ---------------- DRIVER PAGES (Distinct Driver Interface!)
    drive(u) {
      const w = wallet(u.email);
      const current = db.rides.find(r => r.driverEmail === u.email && r.status === "active");
      const passenger = current && db.users[current.email];
      const incoming = db.rides.filter(r => ["pending", "scheduled"].includes(r.status) && (!r.driverEmail || r.driverEmail === u.email));

      return `
      <div class="center" style="margin:4px 0 12px">
        <div class="status-pill-wrap">
          <button class="status-toggle ${w.online ? "is-on" : "is-off"}" data-act="toggleOnline">
            <span class="${w.online ? "active-lbl" : ""}">ONLINE</span>
            <span class="knob"></span>
            <span class="${!w.online ? "active-lbl" : ""}">OFFLINE</span>
          </button>
        </div>
        <p class="muted" style="margin:6px 0 0">Current Zone: ${esc(C.ZONE)}</p>
      </div>

      <div class="card yellow">
        <div class="row">
          <div class="profile" style="margin:0">
            <div class="avatar">${esc(u.name[0])}</div>
            <div><h2>${esc(u.name)}</h2><span class="muted">Plate # : ${esc(u.plate)}</span></div>
          </div>
          <span style="color:var(--yellow-d);font-weight:700;font-size:12px">★★★★★ (${driverRating(u.email)})</span>
        </div>
      </div>

      ${miniMapHtml(true, current)}

      ${current ? `
        <div class="banner active">
          <b>● PASSENGER ON BOARD</b>
          <p><b>${esc(passenger ? passenger.name : "Passenger")}</b><br>
             ${esc(current.origin)} → ${esc(current.dest)} · ${money(current.fare)} cash</p>
          <button class="btn small dark" data-act="endRide" data-id="${current.id}"
                  data-confirm="Complete trip and collect ₱${current.fare}?">Complete Trip</button>
        </div>` : `
        <div class="banner">
          <b>● ${w.online ? "You are #3 in the School Gate Queue" : "You are currently OFFLINE"}</b>
          ${incoming.length && w.online ? `<p><a href="#/requests" class="btn small" style="margin-top:6px">🤝 View ${incoming.length} Incoming Handshake Request${incoming.length > 1 ? "s" : ""}</a></p>` : ""}
        </div>`}

      <div class="card yellow">
        <div class="row">
          <div><div class="big" style="color:var(--yellow-d)">${money(w.balance)}</div>
            <small class="muted">WALLET BALANCE</small></div>
          <a class="btn small" href="#/wallet">▣ RE-LOAD</a>
        </div>
        <hr style="border:0;border-top:1px solid #EEE">
        <b style="font-size:13px">Today's Earnings: ₱${w.earnings} &nbsp;|&nbsp; Trips Completed: ${w.trips}</b>
      </div>

      <div class="card yellow">
        <b>◀ Community Announcement Hub</b>
        <p class="muted" style="margin:4px 0 0">Please be advised of ongoing road repairs near the public market.</p>
      </div>`;
    },

    requests(u) {
      const w = wallet(u.email);
      const list = db.rides.filter(r => ["pending", "scheduled"].includes(r.status) && (!r.driverEmail || r.driverEmail === u.email));
      return `
      <div class="row" style="margin-bottom:12px">
        <div>
          <h2>Handshake Requests</h2>
          <small class="muted">Accept or decline incoming commuter requests</small>
        </div>
        <span class="pill ${w.online ? "green" : "grey"}">${w.online ? "Online" : "Offline"}</span>
      </div>
      ${list.length ? list.map(r => {
        const p = db.users[r.email];
        return `
        <div class="card yellow">
          <div class="row">
            <div>
              <span class="pill">${r.status === "scheduled" ? `Scheduled: ${esc(r.when)}` : "Immediate Handshake"}</span>
              <h3 style="margin:6px 0 2px">${esc(p ? p.name : "Commuter")}</h3>
              <p class="muted" style="margin:0">${esc(r.origin)} → ${esc(r.dest)}</p>
            </div>
            <div class="big" style="font-size:24px;color:var(--yellow-d)">${money(r.fare)}</div>
          </div>
          <div class="two-col" style="margin-top:12px">
            <button class="btn" data-act="acceptRide" data-id="${r.id}">🤝 Accept Deal</button>
            <button class="btn outline" style="color:var(--red)" data-act="declineRide" data-id="${r.id}">Decline</button>
          </div>
        </div>`;
      }).join("") : `
      <div class="card center muted" style="padding:32px 14px">
        No pending commuter handshakes right now.<br><small>Stay online in your zone to receive requests.</small>
      </div>`}`;
    },

    wallet(u) {
      const w = wallet(u.email);
      const left = Math.floor(w.balance / C.COMMISSION);
      const commDue = w.trips * C.COMMISSION;
      return `
      <div class="card yellow center">
        <small class="muted">Prepaid Balance</small>
        <div class="big">${money(w.balance)}</div>
        ${left <= 20 ? `<div class="notice">LOW BALANCE CAUTION: Please plan to Reload soon. ${left} trips remaining.</div>` : ""}
      </div>
      <div class="card">
        <h3 style="margin-top:0">Daily Transaction Summary</h3>
        <div class="stats light">
          <div><b>${w.trips}</b><small>Daily Rides</small></div>
          <div><b>₱${w.earnings}.00</b><small>Daily Earning</small></div>
        </div>
        <hr style="border:0;border-top:1px solid #EEE">
        <div class="row"><span class="muted">Commission Due:</span><b>${money(commDue)}</b></div>
        <div class="row" style="margin-top:4px"><span class="muted">Net Daily Cash:</span><b style="color:var(--yellow-d)">₱${w.earnings}.00</b></div>
      </div>
      <div class="card">
        <small class="muted">RECENT TRANSACTIONS</small>
        ${w.tx.length ? w.tx.slice(0, 8).map(t => `<div class="list-item">${esc(t)}</div>`).join("") : `<p class="muted">No transactions yet.</p>`}
      </div>
      <form data-form="reload" class="card yellow stack">
        <div class="row">
          <div><b>RE-LOAD AT TERMINAL</b><br><small class="muted">Scan QR code at the booth or enter voucher</small></div>
          <span style="font-size:28px">⊞</span>
        </div>
        <input name="amount" type="number" step="1" min="1" max="1000" placeholder="Enter top-up amount (₱)" required>
        <button class="btn">Reload Prepaid Wallet</button>
      </form>`;
    },

    logs(u) {
      const mine = db.rides.filter(r => r.driverEmail === u.email).reverse();
      return `
      <h2 style="margin-bottom:12px">Trip History</h2>
      ${mine.length ? mine.map(r => {
        const p = db.users[r.email];
        return `
        <div class="card yellow">
          <div class="row">
            <div>
              <small class="muted">Commuter: <b>${esc(p ? p.name : "Passenger")}</b></small><br>
              <b>${esc(r.origin)} → ${esc(r.dest)}</b><br>
              <small class="muted">${esc(r.when || r.created)}</small>
            </div>
            <span class="pill green">${r.status === "completed" ? "VERIFIED Arrival" : esc(r.status)}</span>
          </div>
          <hr style="border:0;border-top:1px solid #EEE">
          <small class="muted">Fare: ₱${r.fare} | Fee: -${money(C.COMMISSION)}</small>
        </div>`;
      }).join("") : `<div class="card center muted">No trips yet.</div>`}`;
    },

    tools(u) {
      return `
      <div class="card yellow">
        <div class="profile" style="margin:0">
          <div class="avatar">${esc(u.name[0])}</div>
          <div>
            <h2>${esc(u.name)}</h2>
            <span class="muted">Plate # : ${esc(u.plate)}</span><br>
            <span class="pill">Current Zone: ${esc(C.ZONE)}</span>
          </div>
        </div>
      </div>
      <h3>Operational Toolbox</h3>
      <div class="two-col">
        <a class="tile" href="#/maintenance"><span>🛠</span><b>VEHICLE MAINTENANCE</b><small>Track parts replacement &amp; health status.</small></a>
        <a class="tile" href="#/account"><span>⚙</span><b>ACCOUNT SETTINGS</b><small>Manage profile &amp; vehicle security.</small></a>
        <a class="tile" href="#/stations"><span>⛽</span><b>GAS STATION LOCATOR</b><small>Find &amp; navigate to fuel stations.</small></a>
        <a class="tile" href="#/fuel"><span>📊</span><b>FUEL EXPENSE TRACKER</b><small>Log fuel purchases &amp; efficiency.</small></a>
      </div>`;
    },

    maintenance(u) {
      const m = maintFor(u.email);
      return `
      <div class="row" style="margin-bottom:12px">
        <h2>Vehicle Health Status</h2>
        <a href="#/tools" class="link-btn" style="color:var(--dark)">← Back</a>
      </div>
      <div class="card">
        <small class="muted">MAINTENANCE ALERTS</small>
        <div style="margin:10px 0">
          <div class="row"><b>Engine Oil</b><b style="color:var(--green)">${m.oil}%</b></div>
          <div class="meter"><div class="meter-fill green" style="width:${m.oil}%"></div></div>
          <small class="muted">Next change in: 150 km</small>
        </div>
        <div style="margin:12px 0 0">
          <div class="row"><b>Tire Condition</b><b style="color:var(--yellow-d)">Needs Check</b></div>
          <div class="meter"><div class="meter-fill yellow" style="width:${m.tires}%"></div></div>
        </div>
      </div>
      <h3>Parts for Replacement</h3>
      ${m.parts.map(p => `
        <div class="card yellow row">
          <div>
            <b>${esc(p.name)}</b><br>
            <small class="muted">Est. Price: ${money(p.price)} ${p.logged ? "· ✓ Logged" : ""}</small>
          </div>
          <button class="btn small" data-act="logPart" data-id="${p.id}">${p.logged ? "DONE" : "LOG"}</button>
        </div>`).join("")}`;
    },

    stations() {
      return `
      <div class="row" style="margin-bottom:12px">
        <h2>Gas Station Locator</h2>
        <a href="#/tools" class="link-btn" style="color:var(--dark)">← Back</a>
      </div>
      <input id="station-search" placeholder="Search station in Mamburao..." style="margin-bottom:12px">
      <div id="station-list">
        ${STATIONS.map(s => `
          <div class="card yellow station-item">
            <div class="row">
              <div><b>⛽ ${esc(s.name)}</b><br><small class="muted">${esc(s.loc)} · ${esc(s.dist)}</small></div>
              <span class="pill green">${esc(s.status)}</span>
            </div>
            <button class="btn" style="margin-top:10px" data-act="navStation" data-id="${esc(s.name)}">NAVIGATE</button>
          </div>`).join("")}
      </div>`;
    },

    fuel(u) {
      const logs = fuelFor(u.email);
      const bars = [45, 70, 58, 88, 66, 80, 42];
      return `
      <div class="row" style="margin-bottom:12px">
        <h2>Fuel Expense Tracker</h2>
        <a href="#/tools" class="link-btn" style="color:var(--dark)">← Back</a>
      </div>
      <div class="card">
        <small class="muted">WEEKLY FUEL CONSUMPTION</small>
        <div class="fuel-chart">
          ${bars.map(h => `<div class="fuel-bar" style="height:${h}%"></div>`).join("")}
        </div>
      </div>
      <form data-form="addFuel" class="card yellow stack">
        <b>Log New Purchase</b>
        <input name="station" placeholder="Station (e.g. Petron Mamburao)" value="Petron Mamburao" required>
        <div class="two-col">
          <input name="amount" type="number" step="1" min="1" placeholder="Amount (₱)" required>
          <input name="liters" type="number" step="0.1" min="0.1" placeholder="Liters (e.g. 3.5)" required>
        </div>
        <button class="btn">SAVE LOG</button>
      </form>
      <h3>Recent History</h3>
      ${logs.map(l => `
        <div class="card yellow row">
          <div><b>${esc(l.station)}</b><br><small class="muted">${esc(l.date)} | ${esc(l.liters)}L</small></div>
          <b style="color:var(--yellow-d)">-${money(l.amount)}</b>
        </div>`).join("")}`;
    },

    // ---------------- ACCOUNT SETTINGS (both roles)
    account(u) {
      return `
      <div class="card yellow center">
        <div class="avatar" style="margin:0 auto 8px;width:70px;height:70px;font-size:28px">${esc(u.name[0])}</div>
        <h2>${esc(u.name)}</h2>
        <span class="pill green">${u.role === "commuter" ? "Verified Commuter" : "Verified TODA Member"}</span>
        <p class="muted">${esc(u.email)}</p>
      </div>
      <div class="card">
        <small class="muted">PERSONAL INFORMATION</small>
        <div class="list-item row"><span class="muted">Full Name</span><b>${esc(u.name)}</b></div>
        ${u.role === "driver" ? `
          <div class="list-item row"><span class="muted">TODA Terminal</span><b>${esc(u.terminal || "Mamburao Public Market")}</b></div>
          <div class="list-item row"><span class="muted">Plate Number</span><b>${esc(u.plate)}</b></div>` : ""}
      </div>
      <details>
        <summary>Edit Profile Name</summary>
        <form data-form="profile" class="stack">
          <input name="name" value="${esc(u.name)}" required>
          <button class="btn">Save Name</button>
        </form>
      </details>
      <details>
        <summary>Password &amp; Security</summary>
        <form data-form="password" class="stack">
          <input name="current" type="password" placeholder="Current password" required>
          <input name="new" type="password" placeholder="New password" required>
          <input name="confirm" type="password" placeholder="Confirm new password" required>
          <button class="btn">Update Password</button>
        </form>
      </details>
      <button class="btn outline" style="color:var(--red)" data-act="logout">Log Out</button>
      <button class="btn outline" style="margin-top:10px;font-size:12px;color:var(--grey)"
              data-act="resetDemo" data-confirm="Reset all demo rides, fuel logs, and accounts?">Reset Demo Data</button>`;
    }
  };

  // ============================================================ router
  const COMMUTER_ONLY = new Set(["home", "dashboard", "scan", "book", "booked", "schedule", "fare", "history"]);
  const DRIVER_ONLY = new Set(["drive", "requests", "wallet", "logs", "tools", "maintenance", "stations", "fuel"]);
  let sosTimer = null;

  function go(page) {
    if (location.hash === "#/" + page) route();
    else location.hash = "#/" + page;
  }

  function route() {
    clearInterval(sosTimer);
    sosTimer = null;
    db = load();
    const [name = "", arg] = location.hash.replace(/^#\/?/, "").split("/");
    const u = me();
    const auth = ["login", "signup"];

    if (!u && !auth.includes(name)) return go("login");
    if (u) {
      if (name === "" || auth.includes(name)) return go(homeFor(u));
      if ((COMMUTER_ONLY.has(name) && u.role !== "commuter") ||
          (DRIVER_ONLY.has(name) && u.role !== "driver")) {
        setFlash(`That page is for ${u.role === "commuter" ? "drivers" : "commuters"} only.`, "error");
        return go(homeFor(u));
      }
    }
    if (!PAGES[name]) return go(u ? homeFor(u) : "login");

    current = name;
    const html = PAGES[name](u, arg);
    if (html == null) return;
    document.title = `${name.charAt(0).toUpperCase() + name.slice(1)} · ${C.APP_NAME}`;
    $("#app").innerHTML = shell(u, html);
    if (name === "sos") startSos(u);
    scrollTo(0, 0);
  }

  function startSos(u) {
    let n = 5;
    sosTimer = setInterval(() => {
      n--;
      $("#sos-count").textContent = n;
      if (n <= 0) {
        clearInterval(sosTimer);
        sosTimer = null;
        $("#sos-cap").textContent = "Alert Sent";
        $("#sos-status").textContent = "Emergency alert delivered to contacts & Mamburao dispatch.";
        db.reports.push({ email: u.email, category: "SOS", time: new Date().toISOString() });
        pushNotif(u.email, "SAFETY ALERT", "Emergency contact has been notified of your location.");
        save();
      }
    }, 1000);
  }

  // ============================================================ form handlers
  const forms = {
    signup(f) {
      const name = f.name.trim();
      const email = f.email.trim().toLowerCase();
      const role = f.role === "driver" ? "driver" : "commuter";
      const plate = (f.plate || "").trim();
      if (!name || !email || !f.password) return notify("Please fill in all fields.");
      if (f.password.length < 4) return notify("Password must be at least 4 characters.");
      if (db.users[email]) return notify("That email is already registered.");
      if (role === "driver" && !plate) return notify("Enter your TODA plate number.");
      db.users[email] = { name, role, plate: role === "driver" ? plate : null, ridesCount: 0, terminal: "Mamburao Public Market", pass: hash(f.password) };
      pushNotif(email, `Welcome to ${C.APP_NAME}!`, `Your ${role} account is verified in ${C.ZONE}.`);
      save();
      localStorage.setItem(SESSION_KEY, email);
      go(homeFor(db.users[email]));
    },

    login(f) {
      const email = f.email.trim().toLowerCase();
      const user = db.users[email];
      if (!user || user.pass !== hash(f.password)) return notify("Wrong email or password.");
      localStorage.setItem(SESSION_KEY, email);
      go(homeFor(user));
    },

    book(f) {
      const u = me();
      const fare = FARES[Number(f.route)];
      const d = db.users[f.driver];
      if (!fare || !d || d.role !== "driver") return notify("Please choose a route and a driver.");
      if (activeRide(u.email)) return notify("You already have an active ride.");
      const ride = newRide(u.email, fare, f.driver, "pending");
      pushNotif(u.email, "Handshake Sent", `Waiting for ${d.name} (#${d.plate}) to accept.`);
      pushNotif(f.driver, "New Commuter Handshake!", `${u.name} wants to ride ${fare[0]} → ${fare[1]} (${money(fare[2])}).`);
      save();
      go("booked/" + ride.id);
    },

    qrBoard(f) {
      const u = me();
      const fare = FARES[Number(f.route)];
      const plate = f.plate.trim().replace(/^#/, "");
      const found = Object.entries(db.users).find(([, d]) => d.role === "driver" && String(d.plate).toLowerCase() === plate.toLowerCase());
      if (!found) return notify(`No verified TODA driver found with Plate #${plate}.`);
      const ride = newRide(u.email, fare, found[0], "active");
      pushNotif(u.email, "QR Boarding Confirmed", `Boarded ${found[1].name} (#${found[1].plate}).`);
      save();
      go("booked/" + ride.id);
    },

    schedule(f) {
      const u = me();
      const fare = FARES[Number(f.route)];
      if (!fare || !f.date || !f.time) return notify("Please choose a route, date and time.");
      const driver = db.users[f.driver] && db.users[f.driver].role === "driver" ? f.driver : null;
      const when = `${f.date} · ${f.time}`;
      newRide(u.email, fare, driver, "scheduled", when);
      pushNotif(u.email, "Ride Scheduled!", `Slot locked for ${when} (${fare[0]} → ${fare[1]}).`);
      save();
      setFlash("Ride scheduled! Check your notifications.");
      go("home");
    },

    addFuel(f) {
      const u = me();
      const amount = Number(f.amount);
      const liters = Number(f.liters);
      if (!(amount > 0 && liters > 0)) return notify("Enter valid amount and liters.");
      fuelFor(u.email).unshift({
        id: db.nextId++,
        station: f.station.trim() || "Mamburao Fuel Station",
        amount,
        liters,
        date: new Date().toLocaleDateString("en-PH", { month: "short", day: "2-digit", year: "numeric" })
      });
      save();
      setFlash("Fuel purchase logged!");
      route();
    },

    contact(f) {
      const u = me();
      contactsFor(u).push([f.name.trim(), f.number.trim()]);
      save();
      setFlash("Emergency contact added.");
      route();
    },

    report(f) {
      const u = me();
      db.reports.push({ email: u.email, category: f.category, unit: f.unit || "", where: f.where.trim(), details: f.details, time: new Date().toISOString() });
      pushNotif(u.email, "Digital Police Report Sent", `${f.category} reported at ${f.where.trim()}.`);
      save();
      setFlash("Digital report transmitted to Mamburao PNP.");
      route();
    },

    reload(f) {
      const u = me();
      const amount = Number(f.amount);
      const w = wallet(u.email);
      w.balance += amount;
      w.tx.unshift(`+${money(amount)} (Terminal Reload) · Just now`);
      save();
      setFlash(`Prepaid balance reloaded with ${money(amount)}.`);
      route();
    },

    profile(f) {
      const u = me();
      db.users[u.email].name = f.name.trim();
      save();
      setFlash("Profile updated.");
      route();
    },

    password(f) {
      const u = me();
      if (db.users[u.email].pass !== hash(f.current)) return notify("Current password is incorrect.");
      if (f.new !== f.confirm) return notify("New passwords do not match.");
      db.users[u.email].pass = hash(f.new);
      save();
      setFlash("Password updated.");
      route();
    }
  };

  // ============================================================ actions
  const acts = {
    acceptRide(id) {
      const u = me();
      const r = db.rides.find(x => x.id === Number(id) && ["pending", "scheduled"].includes(x.status));
      if (!r) return;
      r.status = "active";
      r.driverEmail = u.email;
      r.driverName = u.name;
      r.plate = u.plate;
      pushNotif(r.email, "Ride Accepted", `${u.name} (#${u.plate}) accepted your handshake and is on the way!`);
      save();
      setFlash("Handshake accepted! Passenger is now active on your Drive screen.");
      go("drive");
    },

    declineRide(id) {
      const r = db.rides.find(x => x.id === Number(id));
      if (!r) return;
      r.status = "cancelled";
      pushNotif(r.email, "Request Declined", "The driver declined the request. Please select another online driver.");
      save();
      setFlash("Request declined.");
      route();
    },

    endRide(id) {
      const u = me();
      const r = db.rides.find(x => x.id === Number(id) && r.status === "active");
      if (!r) return;
      r.status = "completed";
      if (r.driverEmail) {
        const w = wallet(r.driverEmail);
        w.balance = Math.max(0, w.balance - C.COMMISSION);
        w.earnings += r.fare;
        w.trips += 1;
        w.tx.unshift(`-${money(C.COMMISSION)} (Transaction Fee) · Just now`);
      }
      pushNotif(r.email, "Trip Completed", `Arrived at ${r.dest}. Rate your trip in Travel History!`);
      save();
      setFlash("Trip completed!");
      route();
    },

    cancelRide(id) {
      const r = db.rides.find(x => x.id === Number(id));
      if (!r) return;
      r.status = "cancelled";
      save();
      setFlash("Ride request cancelled.");
      route();
    },

    rateRide(arg) {
      const [id, stars] = arg.split(":").map(Number);
      const r = db.rides.find(x => x.id === id);
      if (!r) return;
      r.rating = stars;
      save();
      setFlash(`Rated ${stars} ★!`);
      route();
    },

    rebook(id) {
      const u = me();
      const old = db.rides.find(x => x.id === Number(id));
      if (!old) return;
      if (activeRide(u.email)) return notify("You already have an active ride.");
      const ride = newRide(u.email, [old.origin, old.dest, old.fare], old.driverEmail || "arjay@example.com", "pending");
      save();
      go("booked/" + ride.id);
    },

    toggleOnline() {
      const w = wallet(me().email);
      w.online = !w.online;
      save();
      route();
    },

    logPart(id) {
      const m = maintFor(me().email);
      const p = m.parts.find(x => x.id === Number(id));
      if (p) {
        p.logged = !p.logged;
        save();
        setFlash(`${p.name} status updated.`);
        route();
      }
    },

    navStation(name) {
      setFlash(`Navigation route started to ${name} (Mamburao).`);
      route();
    },

    readNotif(id) {
      const n = notifsFor(me().email).find(x => x.id === Number(id));
      if (n && !n.read) { n.read = true; save(); route(); }
    },

    markAllRead() {
      notifsFor(me().email).forEach(n => { n.read = true; });
      save();
      route();
    },

    removeContact(i) {
      contactsFor(me()).splice(Number(i), 1);
      save();
      route();
    },

    logout() {
      localStorage.removeItem(SESSION_KEY);
      go("login");
    },

    resetDemo() {
      localStorage.removeItem(DB_KEY);
      localStorage.removeItem(SESSION_KEY);
      db = seedDb();
      go("login");
    }
  };

  // ============================================================ events
  document.addEventListener("submit", e => {
    const form = e.target.closest("[data-form]");
    if (!form) return;
    e.preventDefault();
    const handler = forms[form.dataset.form];
    if (handler) handler(Object.fromEntries(new FormData(form)));
  });

  document.addEventListener("click", e => {
    const el = e.target.closest("[data-act]");
    if (!el) return;
    if (el.dataset.confirm && !confirm(el.dataset.confirm)) return;
    const action = acts[el.dataset.act];
    if (action) action(el.dataset.id);
  });

  document.addEventListener("change", e => {
    if (e.target.id === "route") $("#fare").textContent = money(FARES[e.target.value][2]);
    if (e.target.name === "role") {
      const plate = $("#plate");
      plate.hidden = e.target.value !== "driver";
      plate.required = !plate.hidden;
    }
  });

  document.addEventListener("input", e => {
    if (e.target.id === "station-search") {
      const q = e.target.value.toLowerCase();
      document.querySelectorAll(".station-item").forEach(el => {
        el.hidden = !el.textContent.toLowerCase().includes(q);
      });
    }
  });

  window.addEventListener("hashchange", route);
  route();
})();
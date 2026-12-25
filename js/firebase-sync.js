// Firebase login and sync. Only the admin can change; all team logins view only
(() => {
    const DOMAIN = "@sanga.example";
    const ADMIN = "svgshoshalli@gmail.com";
    const SELECTED = "vinayaka_selected_financial_year";
    // Remembered on this device, so the app opens at once next time
    const SESSION = "svgs_session";
    const session = () => JSON.parse(localStorage.getItem(SESSION) || "null");

    firebase.initializeApp(window.firebaseConfig);
    const auth = firebase.auth();
    const db = firebase.firestore();

    const rawSet = Storage.prototype.setItem;
    const rawRemove = Storage.prototype.removeItem;
    const local = (k, v) => v === null
        ? rawRemove.call(localStorage, k) : rawSet.call(localStorage, k, v);
    const json = (k, d) => JSON.parse(localStorage.getItem(k) || "null") ?? d;
    const synced = k => k.startsWith("vinayaka_") && k !== SELECTED;
    const toEmail = name => {
        const value = name.trim().toLowerCase();
        return value.includes("@")
            ? value
            : value.replace(/\s+/g, ".") + DOMAIN;
    };
    // "Team A" logs in as teama
    const teamEmail = name => name.toLowerCase().replace(/\s+/g, "") + DOMAIN;

    let ready = false, fresh = false, access = {}, screen, chain = Promise.resolve();
    const isAdmin = () => auth.currentUser?.email === ADMIN;
    const allowed = () => isAdmin() || access.current === auth.currentUser?.email;

    // A year is closed once it has been handed over to the next year
    const isClosed = year =>
        localStorage.getItem(`vinayaka_${year + 1}_handover`) !== null;
    const yearOf = key => Number(key.split("_")[1]) || 2027;
    const selectedYear = () => Number(localStorage.getItem(SELECTED)) || 2027;

    // Same rule as firestore.rules: only the admin, and only in open years
    const canWrite = key => isAdmin() && !isClosed(yearOf(key));

    // Save which team login may use the app
    async function saveAccess(year) {
        const teamId = json(`vinayaka_${year}_year_team`, {}).teamId;
        const team = json(`vinayaka_${year}_membership`, { teams: [] })
            .teams.find(t => t.id === teamId);
        if (!team) return;

        const leader = teamEmail(team.name);
        await db.collection("access").doc(year).set({ leader });

        const later = Object.keys(access).some(k => Number(k) > Number(year));
        if (!later) await db.collection("access").doc("current").set({ leader });
    }

    // Changes wait in a queue, so a page change cannot lose them
    async function push(key) {
        const value = localStorage.getItem(key);
        const doc = db.collection("data").doc(key);
        await (value === null ? doc.delete() : doc.set({ value }));

        const m = key.match(/^vinayaka_(\d+)_(year_team|membership)$/);
        if (m && value !== null && isAdmin()) await saveAccess(m[1]);
    }

    function flush() {
        chain = chain.then(async () => {
            let queue;
            while ((queue = json("sync_pending", [])).length) {
                try {
                    await push(queue[0]);
                } catch (e) {
                    sessionStorage.removeItem("sync_sig");
                    alert("Not saved online: " + e.message);
                }
                queue = json("sync_pending", []);
                queue.shift();
                local("sync_pending", JSON.stringify(queue));
            }
        });
        return chain;
    }

    const enqueue = keys =>
        local("sync_pending", JSON.stringify([...json("sync_pending", []), ...keys]));

    ["setItem", "removeItem"].forEach(method => {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (key, ...rest) {
            if (this !== localStorage || !synced(key) || !ready ||
                (method === "removeItem" && this.getItem(key) === null)) {
                return original.call(this, key, ...rest);
            }
            // Nothing changed (Set team by admin is always sent again)
            if (method === "setItem" && !key.endsWith("_year_team") &&
                this.getItem(key) === String(rest[0])) return;

            // Saved data is shown first; wait for the latest before changing it
            if (!fresh) {
                alert("Still getting the latest data. Please try again.");
                location.reload();
                throw new Error("Not updated yet");
            }

            if (!canWrite(key)) {
                alert(isAdmin()
                    ? yearOf(key) + " is closed after handover. View only."
                    : "Read only: you cannot make this change.");
                location.reload();
                throw new Error("Read only");
            }
            original.call(this, key, ...rest);
            enqueue([key]);
            flush();
        };
    });

    function apply(docs) {
        const localKeys = Object.keys(localStorage).filter(synced);

        if (!docs.length) {
            if (isAdmin() && localKeys.length &&
                confirm("Online database is empty. Upload the data on this device?")) {
                localKeys.sort((a, b) => a.endsWith("_year_team") - b.endsWith("_year_team"));
                enqueue(localKeys);
                flush().then(() => alert("Upload finished."));
            }
            return;
        }

        const cloud = new Map(docs.map(d => [d.id, d.data().value]));
        let changed = false;
        json("sync_keys", []).filter(k => !cloud.has(k)).forEach(k => {
            if (localStorage.getItem(k) !== null) { local(k, null); changed = true; }
        });
        cloud.forEach((v, k) => {
            if (localStorage.getItem(k) !== v) { local(k, v); changed = true; }
        });
        local("sync_keys", JSON.stringify([...cloud.keys()]));

        // Reload once to show new data
        const sig = JSON.stringify([...cloud]);
        if (changed && sessionStorage.getItem("sync_sig") !== sig) {
            sessionStorage.setItem("sync_sig", sig);
            location.reload();
        }
    }

    function logout() {
        return auth.signOut().then(() => {
            sessionStorage.removeItem("sync_sig");
            localStorage.removeItem(SESSION);
            location.reload();
        });
    }

    function openApp() {
        ready = true;
        screen.remove();
        showLogout();
    }

    async function startSync() {
        const saved = session();
        const known = saved?.email === auth.currentUser.email;

        if (known) {
            access = saved.access;
            openApp();
        } else {
            screen.style.opacity = "1";
            screen.innerHTML = `${LOGO}<h2>${ORG}</h2>`;
        }
        await flush();
        const fail = e => {
            screen.innerHTML = "<h2></h2><p></p><button type='button'>Logout</button>";
            screen.querySelector("h2").textContent = e.message;
            screen.querySelector("p").textContent = "Logged in as: " + auth.currentUser.email
                + " | Project: " + auth.app.options.projectId;
            screen.querySelector("button").onclick = logout;
        };

        let listening = false;

        db.collection("access").onSnapshot(a => {
            access = Object.fromEntries(a.docs.map(d => [d.id, d.data().leader]));
            localStorage.setItem(SESSION,
                JSON.stringify({ email: auth.currentUser.email, access }));
            if (listening) return;
            listening = true;

            db.collection("data").onSnapshot(s => {
                if (s.metadata.hasPendingWrites || s.metadata.fromCache) return;
                apply(s.docs);
                fresh = true;
                if (ready) return;
                openApp();

                // Admin: refresh access from the saved team choices
                if (isAdmin()) {
                    enqueue(Object.keys(localStorage)
                        .filter(k => /^vinayaka_\d+_year_team$/.test(k) && !isClosed(yearOf(k))).sort());
                    flush();
                }
            }, fail);
        }, fail);
    }

    // ===== Login and welcome animations =====
    const ORG = "Sri Vidya Gnapathi";
    const SUB = "Yuvakara Sanga, Hosahalli";
    const root = location.pathname.split(/\/(?:assets|membership|handover)\//)[0];

    // Uses assets/logo.png when you add one, otherwise the Om symbol
    const LOGO = `<div class="sv-logo"><span>ॐ</span>
        <img src="${root}/assets/logo.png" alt="" onload="this.previousElementSibling.hidden=true"
             onerror="this.remove()"></div>`;

    function addStyles() {
        const style = document.createElement("style");
        style.textContent = `
.sv-view :is(#addMemberBtn,#addTeamBtn,#addDonationBtn,#pendingExcelFile,.sv-admin,
  .edit-btn,.delete-btn,.payment-btn:not(:disabled),#saveSettlementBtn,#transferBtn,
  .save-category-btn,.settings-row,p:has(>#nextTeam),
  [data-action=pay],[data-action=edit],[data-action=delete],
  [data-action=edit-team],[data-action=delete-team],
  button[onclick*=pendingExcelFile]){display:none!important}
.sv-view .sharing-panel :is(input,select),.sv-view .transfer-info~select{pointer-events:none;opacity:.6}
.sv-view .content-card:has(#expenseForm) form{display:none!important}
.sv-card{display:flex;flex-direction:column;align-items:center;gap:14px;width:min(380px,90vw);
  padding:34px 30px;border-radius:24px;background:#17171a;border:1px solid #2e2e35;
  box-shadow:0 30px 80px #000a,0 0 60px #ff7a0026;text-align:center;animation:sv-rise .8s cubic-bezier(.2,.9,.3,1.2) both}
.sv-logo{position:relative;width:104px;height:104px;display:grid;place-items:center;border-radius:50%;
  background:#ff7a00;color:#111;font-size:54px;animation:sv-pop .9s .2s cubic-bezier(.2,.9,.3,1.4) both}
.sv-logo::after{content:"";position:absolute;inset:-9px;border-radius:50%;border:3px solid transparent;
  border-top-color:#ff7a00;border-right-color:#ff9a3c;animation:sv-spin 2.4s linear infinite}
.sv-logo img{position:absolute;inset:0;width:100%;height:100%;border-radius:50%;object-fit:cover}
.sv-card h2,.sv-welcome h1{margin:0;color:#fff;animation:sv-up .7s .45s both}
.sv-card p,.sv-welcome p{margin:0;color:#ff9a3c!important;font-weight:600;animation:sv-up .7s .6s both}
.sv-card input,.sv-card button{width:100%;padding:13px 16px;font-size:16px;border-radius:30px;animation:sv-up .6s both}
.sv-card input{border:1px solid #2e2e35;background:#212126;color:#fff}
.sv-card input:nth-of-type(1){animation-delay:.75s}.sv-card input:nth-of-type(2){animation-delay:.87s}
.sv-card button{border:0;background:#ff7a00;color:#111;font-weight:700;cursor:pointer;animation-delay:1s}
.sv-welcome{position:fixed;inset:0;z-index:20000;display:flex;flex-direction:column;align-items:center;
  justify-content:center;gap:18px;padding:20px;text-align:center;
  background:radial-gradient(circle,#2a1503,#000 70%);animation:sv-fade .3s .6s forwards}
.sv-welcome .sv-logo{width:150px;height:150px;font-size:80px}
.sv-welcome h1{font-size:clamp(28px,6vw,52px)}
.sv-welcome p{font-size:clamp(17px,3vw,24px)}
@keyframes sv-rise{from{opacity:0;transform:translateY(60px) scale(.92)}}
@keyframes sv-pop{from{opacity:0;transform:scale(.2) rotate(-120deg)}}
@keyframes sv-up{from{opacity:0;transform:translateY(18px)}}
@keyframes sv-spin{to{transform:rotate(360deg)}}
@keyframes sv-fade{to{opacity:0}}
@media (prefers-reduced-motion:reduce){.sv-card,.sv-card *,.sv-welcome,.sv-welcome *,.sv-logo::after{animation:none!important}}`;
        document.head.appendChild(style);
    }

    function showWelcome(done) {
        const splash = document.createElement("div");
        splash.className = "sv-welcome";
        splash.innerHTML = `${LOGO}<h1>${ORG}</h1><p>${SUB}</p>`;
        document.body.appendChild(splash);
        setTimeout(() => { if (!done()) splash.remove(); }, 900);
    }

    function showLogin() {
        screen.innerHTML = `<div class="sv-card">${LOGO}
      <h2>${ORG}</h2><p>${SUB}</p>
      <input placeholder="Name" autocomplete="username">
      <input type="password" inputmode="numeric" placeholder="6-digit PIN">
      <button type="button">Login</button></div>`;
        const [name, pin] = screen.querySelectorAll("input");
        const button = screen.querySelector("button");


        const forgot = document.createElement("a");
        forgot.href = "#";
        forgot.textContent = "Forgot password?";
        forgot.style.color = "#ff9a3c";
        screen.querySelector(".sv-card").appendChild(forgot);

        forgot.onclick = event => {
            event.preventDefault();

            if (!name.value.trim()) return alert("Enter your name or email first.");

            const email = toEmail(name.value);

            if (email.endsWith(DOMAIN)) {
                return alert("Team PINs are reset by the admin. Please contact the admin.");
            }

            auth.sendPasswordResetEmail(email)
                .then(() => alert("If this email is registered, a reset link has been sent. Check Inbox and Spam."))
                .catch(() => alert("Could not send the link. Check the email and try again."));
        };

        button.onclick = () => {
            button.disabled = true;
            auth.signInWithEmailAndPassword(toEmail(name.value), pin.value)
                .then(() => showWelcome(() => {
                    // Dashboard: just remove the animation. Other pages: go there
                    if (document.getElementById("financialYear")) return false;
                    location.replace(root + "/assets/index.html");
                    return true;
                }))
                .catch(() => { button.disabled = false; alert("Wrong name or PIN."); });
        };

        screen.querySelector(".sv-card").onkeydown = e => {
            if (e.key === "Enter") button.click();
        };
    }





    // Sidebar on the dashboard; other pages have no sidebar, so use the header
    function showLogout(email = auth.currentUser.email, canEdit = email === ADMIN) {
        // Hides Add, Edit, Delete and Import for team logins
        const markView = () => document.documentElement.classList.toggle(
            "sv-view", !canEdit || isClosed(selectedYear()));
        markView();
        document.getElementById("financialYear")
            ?.addEventListener("change", () => setTimeout(markView));
        document.querySelector(".sv-actions")?.remove();
        const sidebar = document.querySelector(".sidebar-menu");
        const holder = sidebar || document.querySelector(".page-header");
        if (!holder) return;

        const box = document.createElement("div");
        box.className = "sv-actions";
        box.style.cssText = sidebar
            ? "display:flex;flex-direction:column;gap:7px;margin-top:18px;padding-top:14px;border-top:1px solid #2e2e35"
            : "display:flex;gap:10px;flex-wrap:wrap";

        const name = email.split("@")[0] + (canEdit ? "" : " (view only)");

        function item(icon, text, onClick) {
            const link = document.createElement("a");
            link.href = "#";
            link.innerHTML = `<span>${icon}</span> `;
            link.append(text);
            if (sidebar) link.className = "menu-item";
            else link.style.cssText = "color:#fff;text-decoration:none;padding:9px 16px;border:1px solid #ff7a00;border-radius:30px;font-weight:600";
            link.onclick = event => { event.preventDefault(); onClick(); };
            box.appendChild(link);
        }

        item("🔑", "Change PIN", showChangePin);
        item("←", "Logout (" + name + ")", logout);
        holder.appendChild(box);
    }

    // Same design as the login page
    function showChangePin() {
        const overlay = document.createElement("div");
        overlay.style.cssText = "position:fixed;inset:0;z-index:10000;background:#000e;display:flex;align-items:center;justify-content:center;overflow:auto";
        overlay.innerHTML = `<div class="sv-card">${LOGO}
            <h2>Change PIN</h2><p>${ORG}</p>
            <input type="password" inputmode="numeric" placeholder="Current PIN" autocomplete="current-password">
            <input type="password" inputmode="numeric" placeholder="New 6-digit PIN" autocomplete="new-password">
            <input type="password" inputmode="numeric" placeholder="Repeat new PIN" autocomplete="new-password">
            <button type="button">Save PIN</button>
            <button type="button">Cancel</button></div>`;
        document.body.appendChild(overlay);

        const [oldPin, newPin, repeat] = overlay.querySelectorAll("input");
        const [save, cancel] = overlay.querySelectorAll("button");
        cancel.onclick = () => overlay.remove();

        save.onclick = async () => {
            if (!/^\d{6}$/.test(newPin.value)) return alert("New PIN must be 6 digits.");
            if (newPin.value !== repeat.value) return alert("New PINs do not match.");

            save.disabled = true;
            try {
                const user = auth.currentUser;
                await user.reauthenticateWithCredential(
                    firebase.auth.EmailAuthProvider.credential(user.email, oldPin.value)
                );
                await user.updatePassword(newPin.value);
                alert("PIN changed.");
                overlay.remove();
            } catch (error) {
                save.disabled = false;
                alert("PIN not changed. Check your current PIN.");
            }
        };
    }

    function start() {
        addStyles();
        screen = document.createElement("div");
        screen.style.cssText = "position:fixed;inset:0;z-index:10000;background:#111;color:#fff;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:12px";
        screen.innerHTML = `${LOGO}<h2>${ORG}</h2>`;
        // Already logged in: stay invisible (still blocks clicks for a moment)
        if (session()) screen.style.opacity = "0";
        document.body.appendChild(screen);
        // The cover is in place, so the page can be shown (see the script in <head>)
        document.documentElement.classList.remove("sv-wait");
        // Show Change PIN and Logout at once, using the saved login
        const saved = session();
        if (saved) {
            showLogout(saved.email);
        }
        let started = false;
        auth.onAuthStateChanged(user => {
            if (!user) {
                localStorage.removeItem(SESSION);
                screen.style.opacity = "1";
                return showLogin();
            }
            if (!started) { started = true; startSync(); }
        });
    }

    document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", start) : start();
})();
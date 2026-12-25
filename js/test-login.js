// JavaScript source code
// TEMPORARY test login. Not secure. Remove before real use.
(() => {
    const ADMIN_PIN = "999999";
    const MEMBER_PIN = "111111";
    const user = sessionStorage.getItem("test_user");
    const read = key => JSON.parse(localStorage.getItem(key) || "null");
    const year = () => Number(localStorage.getItem("vinayaka_selected_financial_year")) || 2027;
    const clean = s => String(s).trim().replace(/\s+/g, " ").toLowerCase();

    function canEdit() {
        if (!user) return false;
        if (user === "admin") return true;
        const y = year();
        if (read(`vinayaka_${y + 1}_handover`)) return false; // year already handed over
        const teamId = read(`vinayaka_${y}_year_team`)?.teamId;
        return !!read(`vinayaka_${y}_membership`)?.members.some(
            m => m.teamId === teamId && m.isLeader && clean(m.name) === user
        );
    }

    ["setItem", "removeItem"].forEach(method => {
        const original = Storage.prototype[method];
        Storage.prototype[method] = function (key, ...rest) {
            if (this === localStorage && key.startsWith("vinayaka_") &&
                key !== "vinayaka_selected_financial_year" && !canEdit()) {
                alert("Read only: you cannot make changes for " + year() + ".");
                if (document.readyState === "complete") location.reload();
                throw new Error("Read only");
            }
            return original.call(this, key, ...rest);
        };
    });

    function showLogin() {
        const screen = document.createElement("div");
        screen.style.cssText = "position:fixed;inset:0;z-index:9999;background:#111;color:#fff;display:grid;place-content:center;gap:12px;text-align:center";
        screen.innerHTML = `<h2>Test Login</h2>
      <input id="tName" placeholder="Name">
      <input id="tPin" type="password" placeholder="6-digit PIN">
      <button type="button">Login</button>`;
        document.body.appendChild(screen);

        screen.querySelector("button").onclick = () => {
            const name = clean(screen.querySelector("#tName").value);
            const pin = screen.querySelector("#tPin").value;
            const members = read(`vinayaka_${year()}_membership`)?.members || [];
            const ok = name === "admin"
                ? pin === ADMIN_PIN
                : pin === MEMBER_PIN && members.some(m => clean(m.name) === name);
            if (!ok) return alert("Wrong name or PIN.");
            sessionStorage.setItem("test_user", name);
            location.reload();
        };
    }

    function showBar() {
        const bar = document.createElement("button");
        bar.type = "button";
        bar.textContent = `${user} (${canEdit() ? "can edit" : "read only"}) - Logout`;
        bar.style.cssText = "position:fixed;right:12px;bottom:12px;z-index:9999;padding:8px 14px";
        bar.onclick = () => { sessionStorage.removeItem("test_user"); location.reload(); };
        document.body.appendChild(bar);
    }

    const start = () => (user ? showBar() : showLogin());
    document.readyState === "loading"
        ? document.addEventListener("DOMContentLoaded", start)
        : start();
})();
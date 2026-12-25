// JavaScript source code
document.addEventListener("DOMContentLoaded", () => {
    const bodies = ["bigAmountTableBody", "villageAmountTableBody"]
        .map(id => document.getElementById(id))
        .filter(Boolean);
    if (!bodies.length) return;

    const bar = document.createElement("div");
    bar.style.cssText = "display:flex;flex-wrap:wrap;gap:10px;margin:16px 0";

    const search = document.createElement("input");
    search.type = "search";
    search.placeholder = "Search member name";

    const status = document.createElement("select");
    status.add(new Option("All Status", ""));

    [search, status].forEach(el => {
        el.style.cssText = "padding:10px 12px;font-size:16px;border-radius:8px;" +
            "border:1px solid #555;background:#1a1a1a;color:#fff";
    });
    search.style.flex = "1 1 200px";


    const clear = document.createElement("button");
    clear.type = "button";
    clear.textContent = "Clear";
    clear.style.cssText = "padding:10px 18px;font-size:16px;border:0;" +
        "border-radius:8px;background:#ff9a3c;color:#000;cursor:pointer";
    clear.onclick = () => {
        search.value = "";
        status.value = "";
        search.dispatchEvent(new Event("input"));
    };

    bar.append(search, status, clear);

    bodies[0].closest(".collection-card").before(bar);

    const apply = () => {
        const text = search.value.trim().toLowerCase();
        const rows = bodies.flatMap(body => [...body.rows])
            .filter(row => row.cells.length > 7);

        // Fill the list with the statuses found in the tables
        rows.forEach(row => {
            const value = row.cells[7].textContent.trim();
            if (value && ![...status.options].some(o => o.value === value)) {
                status.add(new Option(value, value));
            }
        });

        rows.forEach(row => {
            const nameOk = row.cells[1].textContent.toLowerCase().includes(text);
            const statusOk = !status.value ||
                row.cells[7].textContent.trim() === status.value;
            row.style.display = nameOk && statusOk ? "" : "none";
        });
    };

    search.addEventListener("input", apply);
    status.addEventListener("change", apply);

    // Apply again whenever the app redraws the tables
    bodies.forEach(body =>
        new MutationObserver(apply).observe(body, { childList: true }));
    apply();
});
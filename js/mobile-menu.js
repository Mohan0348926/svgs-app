// JavaScript source code
document.addEventListener("DOMContentLoaded", () => {

    const logo = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64">
    <rect width="64" height="64" rx="14" fill="#ff7f11"/>
    <text x="32" y="45" font-size="38" text-anchor="middle" fill="#111">ॐ</text>
</svg>`;
    const icon = document.createElement("link");
    icon.rel = "icon";
    icon.type = "image/svg+xml";
    icon.href = "data:image/svg+xml," + encodeURIComponent(logo);
    document.head.appendChild(icon);

    const style = document.createElement("style");
    style.textContent = `
        .sv-toggle, .sv-backdrop { display: none; }

        .main-content, .content-card, .collection-card { min-width: 0; }
        .sv-scroll {
            display: block; width: 100%; max-width: 100%;
            overflow-x: auto !important; -webkit-overflow-scrolling: touch;
        }

        @media (max-width: 900px) {
            .app-container { display: block !important; }

            .sidebar {
                display: flex !important; flex-direction: column !important;
                position: fixed !important; top: 0 !important; left: 0 !important;
                bottom: 0 !important; width: 260px !important; height: auto !important;
                overflow-y: auto; z-index: 950 !important;
                transform: translateX(-100%) !important;
                transition: transform .25s;
            }
            body.sv-open .sidebar { transform: translateX(0) !important; }

            .main-content {
                margin-left: 0 !important; width: 100% !important;
                padding-top: 56px !important; box-sizing: border-box;
            }

            .sv-toggle {
                display: block; position: fixed; top: 10px; left: 10px;
                width: 42px; height: 42px; border: 0; border-radius: 8px;
                background: #ff9a3c; color: #fff; font-size: 22px;
                z-index: 960; cursor: pointer;
            }
            body.sv-open .sv-toggle { left: 270px; }

            body.sv-open .sv-backdrop {
                display: block; position: fixed; inset: 0;
                background: rgba(0,0,0,.5); z-index: 940;
            }

            .sv-scroll table { min-width: 800px; }
            .sv-scroll th, .sv-scroll td { white-space: nowrap; }

            .sidebar .menu-item {
    display: flex !important; align-items: center; gap: 12px;
    justify-content: flex-start !important; font-size: 16px !important;
}
.sidebar .menu-item span { display: inline-block !important; font-size: 18px !important; }
.sidebar .brand div, .sidebar .brand h2, .sidebar .brand span,
.sidebar .menu-title, .sidebar-footer,
.sidebar-footer span, .sidebar-footer small { display: block !important; }
.sidebar .brand h2 { font-size: 17px !important; }
.sidebar .brand span, .sidebar .menu-title,
.sidebar-footer span, .sidebar-footer small { font-size: 12px !important; }

.sidebar .sv-logout {
    display: block !important; visibility: visible !important; opacity: 1 !important;
    width: 100% !important; box-sizing: border-box; flex-shrink: 0;
    margin: 12px 0 !important; padding: 12px !important;
    background: #d32f2f !important; color: #fff !important;
    font-size: 16px !important; border: 0; border-radius: 8px; text-align: center;
}
        }
    `;
    document.head.appendChild(style);

    // Make every table slide left and right
    document.querySelectorAll("table").forEach(table => {
        let box = table.parentElement;
        if (!box.classList.contains("modern-table-wrapper")) {
            box = document.createElement("div");
            table.before(box);
            box.appendChild(table);
        }
        box.classList.add("sv-scroll");
    });

    // Side menu button
    const sidebar = document.querySelector(".sidebar");
    if (!sidebar) return;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "sv-toggle";

    const backdrop = document.createElement("div");
    backdrop.className = "sv-backdrop";

    const setOpen = open => {
        document.body.classList.toggle("sv-open", open);
        button.textContent = open ? "×" : "☰";
        button.setAttribute("aria-label", open ? "Close menu" : "Open menu");
    };

    button.onclick = () => setOpen(!document.body.classList.contains("sv-open"));
    backdrop.onclick = () => setOpen(false);
    sidebar.addEventListener("click", e => {
        if (e.target.closest("a")) setOpen(false);
    });

    document.body.append(backdrop, button);
    setOpen(false);
});

// Phones: close the keyboard when finished typing
(() => {
    const isTextBox = el => el instanceof HTMLElement && el.matches(
        "textarea, input:not([type=button]):not([type=submit])" +
        ":not([type=checkbox]):not([type=radio]):not([type=file])"
    );

    const close = () => {
        if (isTextBox(document.activeElement)) document.activeElement.blur();
    };

    // Tap anywhere outside a box
    document.addEventListener("touchend", event => {
        if (!event.target.closest("input, textarea, select, label")) close();
    }, { passive: true });

    // Enter / Done key (a large text area keeps Enter for a new line)
    document.addEventListener("keyup", event => {
        if (event.key === "Enter" && event.target.tagName !== "TEXTAREA") close();
    });

    // After saving a form
    document.addEventListener("submit", () => setTimeout(close), true);
})();
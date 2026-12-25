// JavaScript source code
document.addEventListener("DOMContentLoaded", () => {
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
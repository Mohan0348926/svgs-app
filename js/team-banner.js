// Shows the responsible team and its leader inside the page header
(() => {
    function show() {
        const header = document.querySelector(".top-header, .page-header");
        if (!header) return;

        let banner = document.getElementById("teamBanner");
        if (!banner) {
            banner = document.createElement("div");
            banner.id = "teamBanner";
            banner.style.cssText = "display:inline-block;margin-top:10px;" +
                "padding:6px 14px;border-radius:20px;background:#ff7a00;" +
                "color:#111;font-size:14px;font-weight:700";
            // Inside the header, under the page title
            header.firstElementChild.appendChild(banner);
        }

        const year = getSelectedYear();
        const data = getYearData(year, "membership", null);
        const teamId = getYearData(year, "year_team", null)?.teamId;
        const team = data?.teams?.find(t => t.id == teamId);
        const leader = team && data.members.find(
            m => m.teamId === team.id && m.isLeader
        );

        banner.textContent = team
            ? `Responsible Team ${year}: ${team.name}  |  Team Leader: ${leader?.name || "Not assigned"}`
            : `Responsible Team ${year}: Not selected yet`;
    }

    document.addEventListener("DOMContentLoaded", () => {
        show();
        document.getElementById("financialYear")
            ?.addEventListener("change", () => setTimeout(show));
        window.addEventListener("pageshow", show);
        window.addEventListener("storage", show);
    });
})();
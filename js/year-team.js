// JavaScript source code
(() => {
    const cards = document.getElementById("teamCards");
    const box = document.createElement("div");
    box.innerHTML = `<h3>Responsible team for ${YEAR}</h3>
    <select></select>
    <button type="button" class="action-btn">Set team</button>
    <p></p>`;
    cards.before(box);

    const select = box.querySelector("select");
    const info = box.querySelector("p");

    function show() {
        const saved = getYearData(YEAR, "year_team");
        const current = select.value || saved?.teamId;
        select.replaceChildren(
            ...membershipData.teams.map(t => new Option(t.name, t.id))
        );
        if (membershipData.teams.some(t => t.id == current)) select.value = current;

        const team = getTeam(saved?.teamId);
        const leader = team && getTeamMembers(team.id).find(m => m.isLeader);
        info.textContent = team
            ? `Assigned: ${team.name} | Leader: ${leader?.name || "Not assigned"}`
            : "No team assigned yet.";
    }

    box.querySelector("button").onclick = () => {
        const teamId = Number(select.value);
        if (!getTeamMembers(teamId).some(m => m.isLeader)) {
            return alert("Add a team leader to this team first.");
        }
        setYearData(YEAR, "year_team", { teamId });
        show();
    };

    new MutationObserver(show).observe(cards, { childList: true });
    show();
})();
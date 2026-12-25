// JavaScript source code
(() => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx";
    input.hidden = true;

    const button = document.createElement("button");
    button.type = "button";
    button.className = "action-btn";
    button.textContent = "Upload Members Excel";
    button.onclick = () => input.click();
    document.getElementById("exportMembersBtn").after(button, input);

    input.onchange = async () => {
        const file = input.files[0];
        input.value = "";
        if (!file) return;

        const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
        const rows = XLSX.utils.sheet_to_json(book.Sheets[book.SheetNames[0]], { defval: "" });
        const text = v => String(v ?? "").trim();
        const data = rows.map(r => ({
            name: text(r["Member Name"]),
            team: text(r["Team"]),
            role: text(r["Role"]).toLowerCase(),
            phone: text(r["Phone"]),
            email: text(r["Email"]),
            address: text(r["Address"])
        })).filter(r => r.name || r.team);

        if (!data.length) return alert("No members found. Check the column headings.");
        if (data.some(r => !r.name || !r.team)) return alert("Every row needs Member Name and Team.");
        if (new Set(data.map(r => r.name.toLowerCase())).size !== data.length) {
            return alert("Member names must be different.");
        }
        if (data.some(r => r.phone && !/^\d{10}$/.test(r.phone))) {
            return alert("Phone must be 10 digits or blank.");
        }

        const teamNames = [...new Set(data.map(r => r.team))];
        const bad = teamNames.filter(t =>
            data.filter(r => r.team === t && r.role === "team leader").length !== 1);
        if (bad.length) return alert("Each team needs exactly one Team Leader: " + bad.join(", "));

        if (membershipData.members.some(m => m.payments.length)) {
            return alert("Upload blocked: payments already exist for " + YEAR + ".");
        }
        if (!confirm(`Replace the ${YEAR} member list with ${data.length} members?`)) return;

        const teams = teamNames.map((name, i) => ({
            id: membershipData.teams.find(t => t.name === name)?.id ?? Date.now() + i,
            name
        }));

        membershipData.teams = teams;
        membershipData.members = data.map((r, i) => ({
            id: Date.now() + 100 + i,
            name: r.name,
            teamId: teams.find(t => t.name === r.team).id,
            isLeader: r.role === "team leader",
            phone: r.phone,
            email: r.email,
            address: r.address,
            payments: []
        }));

        saveData();
        renderAll();
        alert("Members uploaded successfully.");
    };
})();
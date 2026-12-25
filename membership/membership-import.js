// JavaScript source code
// Import members from Excel. Load this AFTER membership.js
(() => {
    const addButton = document.getElementById("addMemberBtn");

    function makeButton(text, onClick) {
        const button = document.createElement("button");
        button.type = "button";
        button.className = "primary-btn sv-admin";
        button.textContent = text;
        button.style.margin = "0 8px 0 0";
        button.addEventListener("click", onClick);
        addButton.before(button);
    }

    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".xlsx,.xls";
    input.hidden = true;
    document.body.appendChild(input);

    makeButton("Excel Template", () => {
        const sheet = XLSX.utils.aoa_to_sheet([
            ["Name", "Phone", "Email", "Address", "Team", "Role"]
        ]);
        sheet["!cols"] = [24, 16, 28, 36, 14, 14].map(wch => ({ wch }));

        const book = XLSX.utils.book_new();
        XLSX.utils.book_append_sheet(book, sheet, "Members");
        XLSX.writeFile(book, "Members_Template.xlsx");
    });

    makeButton("Import Excel", () => input.click());

    input.addEventListener("change", async () => {
        const file = input.files[0];
        if (!file) return;

        try {
            const book = XLSX.read(await file.arrayBuffer(), { type: "array" });
            const rows = XLSX.utils.sheet_to_json(
                book.Sheets[book.SheetNames[0]], { defval: "" }
            );
            importRows(rows);
        } catch (error) {
            alert("Import failed: " + error.message);
        } finally {
            input.value = "";
        }
    });

    function importRows(rows) {
        const text = value => String(value ?? "").trim();
        const same = (a, b) => a.toLowerCase() === b.toLowerCase();

        // Work on a copy, so a bad file changes nothing
        const data = JSON.parse(JSON.stringify(membershipData));
        const problems = [];
        let added = 0;
        let skipped = 0;

        rows.forEach((row, index) => {
            const name = text(row.Name);
            const teamName = text(row.Team);
            const phone = text(row.Phone);

            if (!name || !teamName) {
                problems.push("Row " + (index + 2) + ": Name and Team are required");
                return;
            }

            if (phone && !/^[0-9]{10}$/.test(phone)) {
                problems.push("Row " + (index + 2) + ": Phone must be 10 digits");
                return;
            }

            let team = data.teams.find(item => same(item.name, teamName));

            if (!team) {
                team = { id: Math.max(0, ...data.teams.map(t => t.id)) + 1, name: teamName };
                data.teams.push(team);
            }

            const teamMembers = data.members.filter(m => m.teamId === team.id);

            if (teamMembers.some(m => same(m.name, name))) {
                skipped++;
                return;
            }

            const isLeader = /leader/i.test(text(row.Role));

            if (isLeader) teamMembers.forEach(m => { m.isLeader = false; });

            data.members.push({
                id: Date.now() + index,
                name,
                phone,
                email: text(row.Email),
                address: text(row.Address),
                teamId: team.id,
                isLeader,
                payments: []
            });
            added++;
        });

        if (problems.length) {
            alert("Nothing was imported. Please correct:\n\n" +
                problems.slice(0, 10).join("\n"));
            return;
        }

        if (!added) {
            alert("No new members found in the file.");
            return;
        }

        // Every team needs a leader
        data.teams.forEach(team => {
            const list = data.members.filter(m => m.teamId === team.id);
            if (list.length && !list.some(m => m.isLeader)) list[0].isLeader = true;
        });

        if (!confirm("Add " + added + " members? " +
            (skipped ? skipped + " already exist and will be skipped." : ""))) return;

        membershipData = data;
        saveData();
        renderAll();
        alert(added + " members added.");
    }
})();
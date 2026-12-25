(() => {
    const num = v => Number(v || 0);
    const sum = (list, fn) => list.reduce((t, x) => t + num(fn(x)), 0);
    const paid = x => x.payments?.length
        ? sum(x.payments, p => p.amount) : num(x.collectedAmount);

    // Table from any list, using whatever fields the records have
    function listSection(title, list) {
        const keys = [...new Set(list.flatMap(Object.keys))].filter(k => k !== "id");
        const rows = list.map((item, i) => [i + 1, ...keys.map(k =>
            k === "amount" ? num(item[k]) : String(item[k] ?? ""))]);
        const money = keys.includes("amount") ? [keys.indexOf("amount") + 1] : [];
        if (money.length) {
            const total = ["Total", ...keys.map(() => "")];
            total[money[0]] = sum(list, x => x.amount);
            rows.push(total);
        }
        return { title, head: ["S.No", ...keys.map(k => k[0].toUpperCase() + k.slice(1))], rows, money };
    }

    function buildReport(teamId) {
        const year = getSelectedYear();
        const data = getYearData(year, "membership", null) || { members: [], teams: [], fee: 0 };
        const donations = getYearData(year, "donations", []);
        const expenses = getYearData(year, "expenses", []);
        const pending = getPendingMembers(year);
        const shared = getYearData(year, "loans", []);
        const team = data.teams.find(t => t.id === teamId);
        const leader = data.members.find(m => m.teamId === teamId && m.isLeader);

        const membership = data.members.map((m, i) => {
            const got = sum(m.payments || [], p => p.amount);
            return [i + 1, m.name, num(data.fee), got, Math.max(0, num(data.fee) - got)];
        });
        const old = pending.map((p, i) => {
            const total = num(p.totalAmount ?? num(p.amountTaken) + num(p.interest));
            return [i + 1, p.name, total, paid(p), Math.max(0, total - paid(p))];
        });
        const totals = list => {
            const principal = sum(list, r => r.principal);
            const interest = sum(list, r => r.interest);
            return { principal, interest, total: principal + interest };
        };
        const members = shared.filter(r => r.category === "member");
        const village = shared.filter(r => r.category === "village");
        const all = totals(shared), mem = totals(members), vil = totals(village);

        const sharingSection = (title, list, t) => ({
            title,
            head: ["S.No", "Name", "Nominee", "Date", "Principal", "Interest", "Total"],
            money: [4, 5, 6],
            rows: [
                ...list.map((r, i) => [i + 1, r.name, r.nominee || "-", r.date || "-",
                num(r.principal), num(r.interest), num(r.principal) + num(r.interest)]),
                ["Total", "", "", "", t.principal, t.interest, t.total]
            ]
        });

        const collected = sum(membership, r => r[3]);
        const oldCollected = sum(old, r => r[3]);
        const balance = collected + oldCollected + sum(donations, x => x.amount) - sum(expenses, x => x.amount);
        const unpaid = sum(old, r => r[4]);

        const withTotal = rows => [...rows,
        ["Total", "", ...[2, 3, 4].map(c => sum(rows, r => r[c]))]];

        return {
            year,
            heading: `Sri Vidya Gnapathi Yuvakara Sanga, Hosahalli - Handover ${year} to ${year + 1}`,
            sections: [
                {
                    title: "Summary", head: ["Description", "Value"], money: [1], rows: [
                        ["Transferred to team", team?.name || "Not selected"],
                        ["Team leader", leader?.name || "-"],
                        ["Membership collected", collected],
                        ["Membership pending", sum(membership, r => r[4])],
                        ["Previous pending collected", oldCollected],
                        ["Previous pending remaining", unpaid],
                        ["Total donations", sum(donations, x => x.amount)],
                        ["TOTAL COLLECTED (membership + previous + donations)",
                            collected + oldCollected + sum(donations, x => x.amount)],
                        ["Total expenses", sum(expenses, x => x.amount)],
                        ["Available balance", balance],
                        ["Member sharing - persons", String(members.length)],
                        ["Member sharing - principal", mem.principal],
                        ["Member sharing - interest", mem.interest],
                        ["Member sharing - total", mem.total],
                        ["Village sharing - persons", String(village.length)],
                        ["Village sharing - principal", vil.principal],
                        ["Village sharing - interest", vil.interest],
                        ["Village sharing - total", vil.total],
                        ["Balance not yet shared", balance - all.principal],
                        ["TOTAL TO BE COLLECTED NEXT YEAR", all.total + unpaid]
                    ]
                },
                { title: "Membership", head: ["S.No", "Name", "Fee", "Collected", "Pending"], money: [2, 3, 4], rows: withTotal(membership) },
                listSection("Donations", donations),
                listSection("Expenses", expenses),
                { title: "Previous Pending", head: ["S.No", "Name", "Total", "Collected", "Remaining"], money: [2, 3, 4], rows: withTotal(old) },
                sharingSection("Member Sharing", members, mem),
                sharingSection("Village Sharing", village, vil)
            ]
        };
    }

    function save(blob, name) {
        const link = document.createElement("a");
        link.href = URL.createObjectURL(blob);
        link.download = name;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 5000);
    }

    window.downloadHandoverReport = async function (teamId) {
        if (!window.ExcelJS || !window.jspdf) throw new Error("Export libraries not loaded.");
        const report = buildReport(teamId);
        const file = `Handover_${report.year}_to_${report.year + 1}`;

        const book = new ExcelJS.Workbook();
        const pdf = new window.jspdf.jsPDF();
        pdf.setFontSize(12);
        pdf.text(report.heading, 14, 14);
        let y = 24;

        report.sections.forEach(s => {
            const sheet = book.addWorksheet(s.title);
            sheet.addRow([report.heading]).font = { bold: true };
            sheet.addRow(s.head).font = { bold: true };
            s.rows.forEach(r => {
                const row = sheet.addRow(r);
                s.money.forEach(c => {
                    if (typeof r[c] === "number") row.getCell(c + 1).numFmt = "#,##0.00";
                });
            });
            s.head.forEach((_, i) => sheet.getColumn(i + 1).width = i ? 24 : 30);

            if (y > 250) { pdf.addPage(); y = 14; }
            pdf.text(s.title, 14, y);
            pdf.autoTable({
                startY: y + 3,
                head: [s.head],
                body: s.rows.length
                    ? s.rows.map(r => r.map((v, i) =>
                        s.money.includes(i) && typeof v === "number" ? "Rs. " + v.toFixed(2) : v))
                    : [[{ content: "No records", colSpan: s.head.length }]],
                styles: { fontSize: 8 }
            });
            y = pdf.lastAutoTable.finalY + 10;
        });

        save(new Blob([await book.xlsx.writeBuffer()]), file + ".xlsx");
        pdf.save(file + ".pdf");
    };

    const button = document.createElement("button");
    button.type = "button";
    button.className = "primary-btn";
    button.textContent = "Download Handover Report";
    button.onclick = () =>
        downloadHandoverReport(Number(document.getElementById("nextTeam")?.value))
            .catch(e => alert("Download failed: " + e.message));
    document.getElementById("transferBtn").before(button);
})();
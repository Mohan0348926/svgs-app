const YEAR = getSelectedYear();
const STORAGE_KEY = getYearKey(YEAR, "membership");

document.querySelectorAll("title, p").forEach(el => {
    if (!el.children.length) el.textContent = el.textContent.replace("2027", YEAR);
});

let membershipData = JSON.parse(localStorage.getItem(STORAGE_KEY));

if (!membershipData) {
    membershipData = {
        year: 2027,
        fee: 2000,
        teams: ["A", "B", "C", "D", "E"].map((name, index) => ({
            id: index + 1,
            name: "Team " + name
        })),
        members: []
    };

    saveData();
}

// Migration for existing membership records
membershipData.teams ||= ["A", "B", "C", "D", "E"].map(
    (name, index) => ({
        id: index + 1,
        name: "Team " + name
    })
);

membershipData.members.forEach((member, index) => {
    member.payments ||= [];

    if (member.teamId == null) {
        member.teamId = membershipData.teams[
            Math.floor(index / 6)
        ]?.id ?? null;

        member.isLeader = index % 6 === 0;
    }

    member.isLeader ||= false;
});

function saveData() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(membershipData));
}

function formatCurrency(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN");
}

function getTeam(teamId) {
    return membershipData.teams.find(team => team.id === teamId);
}

function getCollected(member) {
    return member.payments.reduce(
        (total, payment) => total + Number(payment.amount || 0),
        0
    );
}

function getStatus(member) {
    const collected = getCollected(member);

    if (collected >= membershipData.fee) return "Paid";
    if (collected > 0) return "Partial";

    return "Pending";
}

function getTeamMembers(teamId) {
    return membershipData.members.filter(
        member => member.teamId === teamId
    );
}

// Dashboard

function renderDashboard() {

    const totalMembers = membershipData.members.length;

    const totalPayable = totalMembers * membershipData.fee;

    const totalCollected = membershipData.members.reduce(
        (total, member) => total + getCollected(member),
        0
    );

    document.getElementById("totalMembers").textContent = totalMembers;

    document.getElementById("membershipFee").textContent =
        formatCurrency(membershipData.fee);

    document.getElementById("totalCollected").textContent =
        formatCurrency(totalCollected);

    document.getElementById("totalRemaining").textContent =
        formatCurrency(Math.max(0, totalPayable - totalCollected));

    document.getElementById("feeInput").value = membershipData.fee;
}

// Team Cards



// Team Cards

function renderTeams() {

    const container = document.getElementById("teamCards");

    container.innerHTML = "";

    membershipData.teams.forEach(team => {

        const members = getTeamMembers(team.id);

        const leader = members.find(member => member.isLeader);

        // Financial calculations
        const totalPayable = members.length * membershipData.fee;

        const totalCollected = members.reduce(
            (total, member) => total + getCollected(member),
            0
        );

        const pendingAmount = Math.max(
            0,
            totalPayable - totalCollected
        );

        const progressPercentage = totalPayable > 0
            ? Math.min(100, (totalCollected / totalPayable) * 100)
            : 0;

        const regularMembers = members.filter(
            member => !member.isLeader
        ).length;

        const card = document.createElement("div");
        card.className = "team-card";

        const heading = document.createElement("h3");
        heading.textContent = team.name;

        const count = document.createElement("p");
        count.textContent = `Total Members: ${members.length}`;

        const leaderInfo = document.createElement("p");
        leaderInfo.textContent = leader
            ? `Team Leader: ${leader.name}`
            : "Team Leader: Not assigned";

        const regularInfo = document.createElement("p");
        regularInfo.textContent =
            `Regular Members: ${regularMembers}`;

        // Financial details
        const payableInfo = document.createElement("p");
        payableInfo.textContent =
            `Total Membership Amount: ${formatCurrency(totalPayable)}`;

        const collectedInfo = document.createElement("p");
        collectedInfo.textContent =
            `Amount Collected: ${formatCurrency(totalCollected)}`;

        const pendingInfo = document.createElement("p");
        pendingInfo.textContent =
            `Pending Amount: ${formatCurrency(pendingAmount)}`;

        // Collection progress
        const progressLabel = document.createElement("p");
        progressLabel.textContent =
            `Collection Progress: ${progressPercentage.toFixed(1)}%`;

        const progress = document.createElement("div");
        progress.className = "team-progress";

        const fill = document.createElement("div");
        fill.style.width = `${progressPercentage}%`;

        progress.appendChild(fill);

        // Edit Team Button
        const editButton = document.createElement("button");
        editButton.type = "button";
        editButton.textContent = "Edit Team";
        editButton.className = "action-btn";
        editButton.dataset.teamId = team.id;
        editButton.dataset.action = "edit-team";

        // Delete Team Button
        const deleteBtn = document.createElement("button");
        deleteBtn.type = "button";
        deleteBtn.textContent = "Delete";
        deleteBtn.className = "action-btn";
        deleteBtn.dataset.teamId = team.id;
        deleteBtn.dataset.action = "delete-team";


        // View Members Button
        const viewButton = document.createElement("button");

        viewButton.type = "button";
        viewButton.textContent = "View Members";
        viewButton.className = "action-btn";

        viewButton.dataset.teamId = team.id;
        viewButton.dataset.action = "view-members";


        card.append(
            heading,
            count,
            leaderInfo,
            regularInfo,
            payableInfo,
            collectedInfo,
            pendingInfo,
            progressLabel,
            progress,
            editButton,
            deleteBtn,
            viewButton
        );

        container.appendChild(card);
    });
}


// Edit and Delete Team

document.getElementById("teamCards")
    .addEventListener("click", event => {

        const button = event.target.closest("button");

        if (!button) return;

        const teamId = Number(button.dataset.teamId);

        const action = button.dataset.action;

        // Edit Team
        if (action === "edit-team") {

            const team = getTeam(teamId);

            if (!team) return;

            const newName = prompt(
                "Enter new team name:",
                team.name
            );

            if (!newName || !newName.trim()) return;

            const cleanName = newName.trim();

            const duplicate = membershipData.teams.some(
                item =>
                    item.id !== teamId &&
                    item.name.toLowerCase() === cleanName.toLowerCase()
            );

            if (duplicate) {
                alert("This team name already exists.");
                return;
            }

            team.name = cleanName;

            saveData();
            renderAll();

            alert("Team updated successfully.");
        }

        // Delete Team
        else if (action === "delete-team") {

            deleteTeam(teamId);

        }

        else if (action === "view-members") {

            const teamFilter = document.getElementById("teamFilter");

            teamFilter.value = String(teamId);

            renderMembers(
                document.getElementById("searchMember").value
            );

            document.getElementById("membershipTableBody")
                .scrollIntoView({ behavior: "smooth" });
        }
    });



// Filters

function renderFilters() {

    const filter = document.getElementById("teamFilter");
    const selected = filter.value || "all";

    filter.innerHTML = '<option value="all">All Teams</option>';

    membershipData.teams.forEach(team => {

        const option = document.createElement("option");

        option.value = team.id;
        option.textContent = team.name;

        filter.appendChild(option);
    });

    filter.value = [...filter.options].some(
        option => option.value === selected
    ) ? selected : "all";
}

// Member Table

function renderMembers(search = "") {

    const tbody = document.getElementById("membershipTableBody");

    tbody.innerHTML = "";

    const selectedTeam = document.getElementById("teamFilter").value;

    const members = membershipData.members.filter(member => {

        const matchesSearch = member.name.toLowerCase().includes(
            search.toLowerCase()
        );

        const matchesTeam = selectedTeam === "all" ||
            String(member.teamId) === selectedTeam;

        return matchesSearch && matchesTeam;
    });

    members.forEach(member => {

        const collected = getCollected(member);

        const remaining = Math.max(
            0,
            membershipData.fee - collected
        );

        const team = getTeam(member.teamId);

        const row = document.createElement("tr");

        const values = [
            member.name,
            member.phone || "-",
            member.email || "-",
            member.address || "-",
            team?.name || "Not assigned",
            member.isLeader ? "Team Leader" : "Member",
            formatCurrency(membershipData.fee),
            formatCurrency(collected),
            formatCurrency(remaining)
        ];

        values.forEach((value, index) => {

            const cell = document.createElement("td");

            cell.textContent = value;

            if (index === 0) cell.className = "member-name";
            if (index === 5 && member.isLeader) {
                cell.className = "leader-role";
            }

            row.appendChild(cell);
        });

        const statusCell = document.createElement("td");

        const status = document.createElement("span");

        status.className = `status ${getStatus(member).toLowerCase()}`;
        status.textContent = getStatus(member);

        statusCell.appendChild(status);
        row.appendChild(statusCell);

        const actions = document.createElement("td");

        actions.innerHTML = `
            <button class="action-btn" data-action="pay">Payment</button>
            <button class="action-btn history-btn" data-action="history">History</button>
            <button class="action-btn" data-action="edit">Edit</button>
            <button class="action-btn" data-action="delete">Delete</button>
        `;

        actions.querySelectorAll("button").forEach(button => {
            button.dataset.id = member.id;
        });

        row.appendChild(actions);

        tbody.appendChild(row);
    });

    if (members.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="11">No members found.</td>
            </tr>
        `;
    }
}


// Open Add Member Modal

document.getElementById("addMemberBtn")
    .addEventListener("click", () => {
        openAddMember();
    });

// Member Modal

function populateTeamSelect(selectedId = null) {

    const select = document.getElementById("memberTeam");

    select.innerHTML = "";

    membershipData.teams.forEach(team => {

        const option = document.createElement("option");

        option.value = team.id;
        option.textContent = team.name;

        select.appendChild(option);
    });

    if (selectedId !== null) {
        select.value = selectedId;
    }

    updateCapacityInfo();
}

function updateCapacityInfo() {

    const teamId = Number(
        document.getElementById("memberTeam").value
    );

    const editingId = Number(
        document.getElementById("editMemberId").value
    );

    const count = getTeamMembers(teamId).filter(
        member => member.id !== editingId
    ).length;

    document.getElementById("teamCapacityInfo").textContent =
        `Current team members: ${count}`;
}

function openAddMember() {

    document.getElementById("memberForm").reset();

    document.getElementById("editMemberId").value = "";

    document.getElementById("memberModalTitle").textContent =
        "Add Member";

    document.getElementById("memberRole").value = "member";

    populateTeamSelect();

    document.getElementById("memberModal").hidden = false;
}

function openEditMember(memberId) {

    const member = membershipData.members.find(
        item => item.id === memberId
    );

    if (!member) return;

    document.getElementById("editMemberId").value = member.id;

    document.getElementById("memberName").value = member.name;
    document.getElementById("memberEmail").value = member.email || "";
    document.getElementById("memberPhone").value = member.phone || "";
    document.getElementById("memberAddress").value = member.address || "";

    document.getElementById("memberModalTitle").textContent =
        "Edit Member";

    populateTeamSelect(member.teamId);

    document.getElementById("memberRole").value =
        member.isLeader ? "leader" : "member";

    document.getElementById("memberModal").hidden = false;
}


// Save Member

document.getElementById("memberForm")
    .addEventListener("submit", event => {

        event.preventDefault();

        const id = Number(
            document.getElementById("editMemberId").value
        );

        const name = document.getElementById("memberName")
            .value.trim();

        const email = document.getElementById("memberEmail")
            .value.trim();

        const phone = document.getElementById("memberPhone")
            .value.trim();

        const address = document.getElementById("memberAddress")
            .value.trim();

        const teamId = Number(
            document.getElementById("memberTeam").value
        );

        const isLeader =
            document.getElementById("memberRole").value === "leader";

        if (!name) {
            alert("Enter member name.");
            return;
        }

        const team = getTeam(teamId);

        if (!team) {
            alert("Select a valid team.");
            return;
        }

        const existing = membershipData.members.find(
            member => member.id === id
        );

        // Check current team's leadership before moving or demoting
        if (existing && existing.isLeader) {

            const movingToAnotherTeam = existing.teamId !== teamId;

            const anotherLeaderExists = getTeamMembers(existing.teamId)
                .some(member =>
                    member.id !== existing.id && member.isLeader
                );

            if (!anotherLeaderExists &&
                (movingToAnotherTeam || !isLeader)) {

                alert(
                    "Please assign another Team Leader to the current team first."
                );

                return;
            }
        }

        // Get members in the selected team
        const teamMembers = getTeamMembers(teamId).filter(
            member => member.id !== id
        );

        const anotherLeaderExists = teamMembers.some(
            member => member.isLeader
        );

        // A team must have a leader
        if (!isLeader && !anotherLeaderExists) {

            alert(
                "This team does not have a Team Leader. " +
                "Please assign a Team Leader first."
            );

            return;
        }

        // Automatically transfer leadership
        if (isLeader) {

            teamMembers.forEach(member => {
                member.isLeader = false;
            });
        }

        if (existing) {

            // Preserve existing payment records
            existing.name = name;
            existing.email = email;
            existing.phone = phone;
            existing.address = address;
            existing.teamId = teamId;
            existing.isLeader = isLeader;

        } else {

            membershipData.members.push({
                id: Date.now(),
                name,
                email,
                phone,
                address,
                teamId,
                isLeader,
                payments: []
            });
        }

        saveData();

        document.getElementById("memberModal").hidden = true;

        renderAll();

        alert(existing
            ? "Member updated successfully."
            : "Member added successfully.");
    });



// Delete Member

// Delete Member - Protect Payment History

function deleteMember(memberId) {

    const member = membershipData.members.find(
        item => item.id === memberId
    );

    if (!member) return;

    if (member.payments && member.payments.length > 0) {
        alert(
            "This member has payment history. " +
            "Deletion is not allowed to protect financial records."
        );
        return;
    }

    const confirmDelete = confirm(
        `Are you sure you want to delete ${member.name}?`
    );

    if (!confirmDelete) return;

    membershipData.members = membershipData.members.filter(
        item => item.id !== memberId
    );

    saveData();
    renderAll();

    alert("Member deleted successfully.");
}

// Create Team

document.getElementById("addTeamBtn")
    .addEventListener("click", () => {

        const name = prompt("Enter team name:");

        if (!name || !name.trim()) return;

        const cleanName = name.trim();

        const duplicate = membershipData.teams.some(
            team => team.name.toLowerCase() === cleanName.toLowerCase()
        );

        if (duplicate) {
            alert("This team already exists.");
            return;
        }

        membershipData.teams.push({
            id: Date.now(),
            name: cleanName
        });

        saveData();

        renderAll();

        alert("Team created successfully.");
    });


function deleteTeam(teamId) {

    const team = getTeam(teamId);

    if (!team) return;

    const members = getTeamMembers(teamId);

    if (members.length > 0) {
        alert(
            `Cannot delete ${team.name}. ` +
            `${members.length} members are assigned to this team.`
        );
        return;
    }

    if (!confirm(`Are you sure you want to delete ${team.name}?`)) {
        return;
    }

    membershipData.teams = membershipData.teams.filter(
        item => item.id !== teamId
    );

    saveData();
    renderAll();

    alert("Team deleted successfully.");
}


// Payment Modal

function openPaymentModal(memberId) {

    const member = membershipData.members.find(
        item => item.id === memberId
    );

    if (!member) return;

    const remaining = Math.max(
        0,
        membershipData.fee - getCollected(member)
    );

    if (remaining === 0) {
        alert("This member has completed the membership payment.");
        return;
    }

    document.getElementById("selectedMemberId").value = member.id;

    document.getElementById("paymentMemberName").textContent =
        member.name;

    document.getElementById("paymentAmount").value = remaining;

    document.getElementById("paymentAmount").max = remaining;

    document.getElementById("paymentDate").value =
        new Date().toLocaleDateString("en-CA");

    document.getElementById("paymentRemarks").value = "";

    document.getElementById("paymentModal").hidden = false;
}

// Save Payment

document.getElementById("paymentForm")
    .addEventListener("submit", event => {

        event.preventDefault();

        const memberId = Number(
            document.getElementById("selectedMemberId").value
        );

        const member = membershipData.members.find(
            item => item.id === memberId
        );

        if (!member) return;

        const amount = Number(
            document.getElementById("paymentAmount").value
        );

        const date = document.getElementById("paymentDate").value;

        const mode = document.getElementById("paymentMode").value;

        const remarks = document.getElementById("paymentRemarks")
            .value.trim();

        const remaining = Math.max(
            0,
            membershipData.fee - getCollected(member)
        );

        if (!Number.isFinite(amount) ||
            amount <= 0 ||
            amount > remaining) {

            alert("Enter an amount within the remaining membership balance.");
            return;
        }

        if (!date) {
            alert("Select payment date.");
            return;
        }

        member.payments.push({
            id: Date.now(),
            amount,
            date,
            mode,
            remarks
        });

        saveData();

        document.getElementById("paymentModal").hidden = true;

        renderAll();

        alert("Membership payment saved successfully.");
    });

// Payment History

function openHistory(memberId) {

    const member = membershipData.members.find(
        item => item.id === memberId
    );

    if (!member) return;

    document.getElementById("historyMemberName").textContent =
        member.name;

    const collected = getCollected(member);

    document.getElementById("historySummary").textContent =
        `Membership Fee: ${formatCurrency(membershipData.fee)} | ` +
        `Total Collected: ${formatCurrency(collected)} | ` +
        `Remaining: ${formatCurrency(
            Math.max(0, membershipData.fee - collected)
        )}`;

    const tbody = document.getElementById("historyTableBody");

    tbody.innerHTML = "";

    if (member.payments.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="4">No payment history available.</td>
            </tr>
        `;

    } else {

        member.payments.forEach(payment => {

            const row = document.createElement("tr");

            [
                payment.date,
                formatCurrency(payment.amount),
                payment.mode,
                payment.remarks || "-"
            ].forEach(value => {

                const cell = document.createElement("td");

                cell.textContent = value;

                row.appendChild(cell);
            });

            tbody.appendChild(row);
        });
    }

    document.getElementById("historyModal").hidden = false;
}

// Table Actions

document.getElementById("membershipTableBody")
    .addEventListener("click", event => {

        const button = event.target.closest("button");

        if (!button) return;

        const memberId = Number(button.dataset.id);

        switch (button.dataset.action) {

            case "pay":
                openPaymentModal(memberId);
                break;

            case "history":
                openHistory(memberId);
                break;

            case "edit":
                openEditMember(memberId);
                break;

            case "delete":
                deleteMember(memberId);
                break;
        }
    });

// Search and Filter

document.getElementById("searchMember")
    .addEventListener("input", event => {
        renderMembers(event.target.value);
    });

document.getElementById("teamFilter")
    .addEventListener("change", () => {
        renderMembers(document.getElementById("searchMember").value);
    });

document.getElementById("memberTeam")
    .addEventListener("change", updateCapacityInfo);

// Update Fee

document.getElementById("updateFeeBtn")
    .addEventListener("click", () => {

        const fee = Number(
            document.getElementById("feeInput").value
        );

        if (!Number.isFinite(fee) || fee < 0) {
            alert("Enter a valid membership fee.");
            return;
        }

        membershipData.fee = fee;

        saveData();

        renderAll();

        alert("Membership fee updated.");
    });

// Close Modals

document.getElementById("closeMemberModal")
    .addEventListener("click", () => {
        document.getElementById("memberModal").hidden = true;
    });

document.getElementById("closePaymentModal")
    .addEventListener("click", () => {
        document.getElementById("paymentModal").hidden = true;
    });

document.getElementById("closeHistoryModal")
    .addEventListener("click", () => {
        document.getElementById("historyModal").hidden = true;
    });

// Render Everything

function renderAll() {

    renderDashboard();
    renderTeams();
    renderFilters();

    renderMembers(
        document.getElementById("searchMember").value
    );
}

renderAll();



// Export Members to Excel


// Export Members to Modern Excel

document.getElementById("exportMembersBtn")
    .addEventListener("click", function () {

        if (typeof XLSX === "undefined") {
            alert("Excel library is not loaded.");
            return;
        }

        const excelData = membershipData.members.map(
            (member, index) => {

                const collected = getCollected(member);

                const pending = Math.max(
                    0,
                    membershipData.fee - collected
                );

                const team = getTeam(member.teamId);

                return {
                    "S.No": index + 1,
                    "Member Name": member.name,
                    "Team": team?.name || "Not Assigned",
                    "Role": member.isLeader
                        ? "Team Leader"
                        : "Regular Member",
                    "Membership Fee": membershipData.fee,
                    "Amount Collected": collected,
                    "Pending Amount": pending,
                    "Payment Status": getStatus(member),
                    "Phone": member.phone || "-",
                    "Email": member.email || "-",
                    "Address": member.address || "-"
                };
            }
        );

        // Create workbook
        const workbook = XLSX.utils.book_new();

        // Worksheet title and report information
        const title = [
            ["SRI VIDYA GNAPATHI YUVAKARA SANGA, HOSAHALLI - " + YEAR],
            ["MEMBERSHIP COLLECTION REPORT"],
            [`Generated Date: ${new Date().toLocaleDateString("en-IN")}`],
            []
        ];

        const headers = [
            "S.No",
            "Member Name",
            "Team",
            "Role",
            "Membership Fee",
            "Amount Collected",
            "Pending Amount",
            "Payment Status",
            "Phone",
            "Email",
            "Address"
        ];

        const worksheet = XLSX.utils.aoa_to_sheet([
            ...title,
            headers,
            ...excelData.map(item => Object.values(item))
        ]);

        // Column widths
        worksheet["!cols"] = [
            { wch: 8 },
            { wch: 22 },
            { wch: 14 },
            { wch: 20 },
            { wch: 18 },
            { wch: 20 },
            { wch: 18 },
            { wch: 18 },
            { wch: 16 },
            { wch: 28 },
            { wch: 40 }
        ];

        // Merge report title rows
        worksheet["!merges"] = [
            { s: { r: 0, c: 0 }, e: { r: 0, c: 10 } },
            { s: { r: 1, c: 0 }, e: { r: 1, c: 10 } },
            { s: { r: 2, c: 0 }, e: { r: 2, c: 10 } }
        ];

        // Apply styles
        const range = XLSX.utils.decode_range(
            worksheet["!ref"]
        );

        for (let row = range.s.r; row <= range.e.r; row++) {

            for (let col = range.s.c; col <= range.e.c; col++) {

                const cellAddress = XLSX.utils.encode_cell({
                    r: row,
                    c: col
                });

                const cell = worksheet[cellAddress];

                if (!cell) continue;

                cell.s = {
                    font: {
                        name: "Aptos",
                        sz: 10,
                        color: { rgb: "263445" }
                    },
                    alignment: {
                        vertical: "center",
                        horizontal: "center"
                    }
                };

                // Main title
                if (row === 0) {
                    cell.s = {
                        font: {
                            name: "Aptos Display",
                            bold: true,
                            sz: 18,
                            color: { rgb: "FFFFFF" }
                        },
                        fill: {
                            fgColor: { rgb: "253858" }
                        },
                        alignment: {
                            horizontal: "center",
                            vertical: "center"
                        }
                    };
                }

                // Subtitle
                else if (row === 1) {
                    cell.s = {
                        font: {
                            bold: true,
                            sz: 13,
                            color: { rgb: "FFFFFF" }
                        },
                        fill: {
                            fgColor: { rgb: "5146E5" }
                        },
                        alignment: {
                            horizontal: "center",
                            vertical: "center"
                        }
                    };
                }

                // Header row
                else if (row === 4) {
                    cell.s = {
                        font: {
                            bold: true,
                            color: { rgb: "FFFFFF" },
                            sz: 10
                        },
                        fill: {
                            fgColor: { rgb: "253858" }
                        },
                        alignment: {
                            horizontal: "center",
                            vertical: "center",
                            wrapText: true
                        }
                    };
                }

                // Data rows
                else if (row >= 5) {

                    cell.s = {
                        font: {
                            name: "Aptos",
                            sz: 10,
                            color: { rgb: "263445" }
                        },
                        fill: {
                            fgColor: {
                                rgb: row % 2 === 0
                                    ? "F3F6FA"
                                    : "FFFFFF"
                            }
                        },
                        alignment: {
                            vertical: "center",
                            horizontal: "center"
                        },
                        border: {
                            bottom: {
                                style: "thin",
                                color: { rgb: "DCE3EC" }
                            }
                        }
                    };

                    // Team Leader highlight
                    if (col === 4 && cell.v === "Team Leader") {
                        cell.s.font = {
                            bold: true,
                            color: { rgb: "5146E5" }
                        };
                    }

                    // Payment status highlight
                    if (col === 8) {
                        cell.s.font = {
                            bold: true,
                            color: {
                                rgb: cell.v === "Paid"
                                    ? "16803C"
                                    : cell.v === "Partial"
                                        ? "C17A00"
                                        : "DC3545"
                            }
                        };
                    }

                    // Currency formatting
                    if (col >= 5 && col <= 7) {
                        cell.z = '"₹"#,##0.00';
                    }
                }
            }
        }

        // Row heights
        worksheet["!rows"] = [
            { hpt: 32 },
            { hpt: 25 },
            { hpt: 22 },
            { hpt: 8 },
            { hpt: 30 }
        ];

        // Freeze title and header rows
        worksheet["!freeze"] = {
            xSplit: 0,
            ySplit: 5,
            topLeftCell: "A6",
            activePane: "bottomLeft",
            state: "frozen"
        };

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Membership Report"
        );

        XLSX.writeFile(
            workbook,
            `Sri_Vidya_Gnapathi_${YEAR}_Membership.xlsx`
        );

        alert("Modern Membership Excel exported successfully.");

    });



// Responsible team for the year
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
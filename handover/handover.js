console.log("HANDOVER JS FILE LOADED");

document.addEventListener("DOMContentLoaded", function () {

    // =========================================
    // DYNAMIC FINANCIAL YEAR
    // =========================================

    const currentYear = getSelectedYear();
    const nextYear = currentYear + 1;

    const MEMBERSHIP_KEY = getYearKey(currentYear, "membership");
    const DONATIONS_KEY = getYearKey(currentYear, "donations");
    const EXPENSES_KEY = getYearKey(currentYear, "expenses");
    const SHARING_KEY = getYearKey(currentYear, "loans");
    const SETTLEMENT_KEY = getYearKey(currentYear, "settlement");

    const membershipData = getYearData(
        currentYear,
        "membership",
        null
    );

    const donations = getYearData(
        currentYear,
        "donations",
        []
    );

    const expenses = getYearData(
        currentYear,
        "expenses",
        []
    );

    // Use the existing pending collection storage system.
    const pendingMembers = getPendingMembers(currentYear);

    // Keep legacy data available for compatibility.
    const appData = currentYear === 2027
        ? getAppData()
        : {};

    const members = membershipData?.members || [];
    const teams = membershipData?.teams || [];
    const teamSelect = document.getElementById("nextTeam");
    teamSelect.replaceChildren(
        new Option("Select team", ""),
        ...teams.map(t => new Option(t.name, t.id))
    );

    let loans = getYearData(currentYear, "loans", []);

    let availableBalance = 0;
    let pendingBalance = 0;

    const $ = id => document.getElementById(id);


    // =========================================
    // DYNAMIC YEAR LABELS
    // =========================================

    if ($("handoverFromYear"))
        $("handoverFromYear").textContent = currentYear;

    if ($("handoverToYear"))
        $("handoverToYear").textContent = nextYear;

    if ($("handoverHeading"))
        $("handoverHeading").textContent =
            "Yearly Settlement & Handover";

    if ($("transferHeading"))
        $("transferHeading").textContent =
            "Step 3: Transfer to " + nextYear + " Team";

    if ($("transferBtn"))
        $("transferBtn").textContent =
            "Assign team and transfer to " + nextYear;

    if ($("membershipPendingLabel"))
        $("membershipPendingLabel").textContent =
            currentYear + " Membership Pending";


    // =========================================
    // COMMON FUNCTIONS
    // =========================================



    function formatCurrency(value) {
        return amount(value).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });
    }

    function escapeHTML(value) {
        return String(value ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        })[c]);
    }

    function getToday() {
        const date = new Date();
        return new Date(
            date.getTime() - date.getTimezoneOffset() * 60000
        ).toISOString().slice(0, 10);
    }

    function saveLoans() {
        setYearData(currentYear, "loans", loans);
    }

    function invalidateSettlement() {

        localStorage.removeItem(SETTLEMENT_KEY);

        $("settlementMessage").textContent =
            "Changes detected. Save the final settlement again.";

        $("transferBtn").disabled = true;
    }

    function getMemberName(memberId) {
        const member = members.find(
            item => String(item.id) === String(memberId)
        );

        return member?.name || "Unknown Member";
    }

    function getPersonName(record) {
        return record.name || (
            record.category === "member"
                ? getMemberName(record.memberId)
                : ""
        );
    }



    function getPrincipalTotal(category) {
        return getCategoryRecords(category).reduce(
            (sum, item) => sum + amount(item.principal),
            0
        );
    }

    // =========================================
    // FINANCIAL CALCULATIONS
    // =========================================

    function getMembershipCollection() {
        return members.reduce((total, member) => {
            const collected = (member.payments || []).reduce(
                (sum, payment) => sum + amount(payment.amount),
                0
            );

            return total + collected;
        }, 0);
    }

    function getMembershipPendingTotal() {
        const latest = JSON.parse(
            localStorage.getItem(MEMBERSHIP_KEY) || "null"
        );

        if (!latest) return 0;

        return (latest.members || []).reduce((total, member) => {
            const collected = (member.payments || []).reduce(
                (sum, payment) => sum + amount(payment.amount),
                0
            );

            return total + Math.max(
                0,
                amount(latest.fee) - collected
            );
        }, 0);
    }

    function getDonationTotal() {
        return donations.reduce(
            (sum, item) => sum + amount(item.amount), 0
        );
    }

    function getExpenseTotal() {
        return expenses.reduce(
            (sum, item) => sum + amount(item.amount), 0
        );
    }

    function getPreviousCollections() {

        return pendingMembers.reduce((sum, item) => {

            const payments = Array.isArray(item.payments)
                ? item.payments
                : [];

            const collected = payments.length > 0
                ? payments.reduce(
                    (total, payment) =>
                        total + amount(payment.amount),
                    0
                )
                : amount(item.collectedAmount);

            return sum + collected;

        }, 0);
    }

    function getPendingTotal() {

        return pendingMembers.reduce((sum, item) => {

            const total = amount(
                item.totalAmount ??
                (amount(item.amountTaken) + amount(item.interest))
            );

            const payments = Array.isArray(item.payments)
                ? item.payments
                : [];

            const collected = payments.length > 0
                ? payments.reduce(
                    (total, payment) =>
                        total + amount(payment.amount),
                    0
                )
                : amount(item.collectedAmount);

            return sum + Math.max(0, total - collected);

        }, 0);
    }



    function calculateFinancialSummary() {

        const membershipTotal = getMembershipCollection();
        const previousTotal = getPreviousCollections();
        const donationTotal = getDonationTotal();
        const expenseTotal = getExpenseTotal();

        const membershipPending = getMembershipPendingTotal();
        const previousPending = getPendingTotal();

        pendingBalance = membershipPending + previousPending;

        availableBalance =
            membershipTotal +
            previousTotal +
            donationTotal -
            expenseTotal;

        $("membershipTotal").textContent =
            formatCurrency(membershipTotal);

        $("previousCollection").textContent =
            formatCurrency(previousTotal);

        $("donationTotal").textContent =
            formatCurrency(donationTotal);

        $("expenseTotal").textContent =
            formatCurrency(expenseTotal);

        $("availableBalance").textContent =
            formatCurrency(availableBalance);

        $("membershipPendingAmount").textContent =
            formatCurrency(membershipPending);

        $("pendingAmount").textContent =
            formatCurrency(previousPending);

        $("splitAvailableBalance").textContent =
            formatCurrency(availableBalance);

        $("splitBalance").textContent =
            formatCurrency(availableBalance);

        const status = $("settlementStatus");

        if (pendingBalance > 0) {
            status.textContent = "Pending Collections Not Cleared";
            status.style.color = "#dc2626";
        } else {
            status.textContent = "All Pending Collections Cleared";
            status.style.color = "#16834a";
        }

        updateSplitter();
        renderSharingRecords();
    }

    // =========================================
    // BALANCE SPLITTER
    // =========================================

    function getMemberAllocation() {
        return amount($("memberAllocation").value);
    }

    function getVillageAllocation() {
        return amount($("villageAllocation").value);
    }

    function getEqualShare(category) {

        const allocation = category === "member"
            ? getMemberAllocation()
            : getVillageAllocation();

        const count = Number(
            $(category === "member" ? "memberCount" : "villageCount").value
        );

        return count > 0 ? allocation / count : 0;
    }

    function getInterest(category) {
        return amount($(category + "Interest").value);
    }

    function updateSplitter() {

        const memberAmount = getMemberAllocation();
        const villageAmount = getVillageAllocation();

        const allocated = memberAmount + villageAmount;
        const remaining = availableBalance - allocated;

        $("memberAllocationDisplay").textContent =
            formatCurrency(memberAmount);

        $("villageAllocationDisplay").textContent =
            formatCurrency(villageAmount);

        $("totalAllocated").textContent =
            formatCurrency(allocated);

        $("unallocatedAmount").textContent =
            formatCurrency(remaining);

        $("memberTarget").textContent =
            formatCurrency(memberAmount);

        $("villageTarget").textContent =
            formatCurrency(villageAmount);

        const valid =
            memberAmount >= 0 &&
            villageAmount >= 0 &&
            availableBalance >= 0 &&
            Math.abs(remaining) < 0.01;

        const message = $("splitValidation");

        if (valid) {
            message.textContent =
                "Member and village allocations match the available balance.";
            message.className = "validation-message success";
        } else {
            message.textContent =
                "Member and village allocations must equal the available balance.";
            message.className = "validation-message error";
        }

        updateAllSlotAmounts();
        updateCategorySummary();
    }

    $("memberAllocation").addEventListener("input", function () {
        invalidateSettlement();
        updateSplitter();
    });

    $("villageAllocation").addEventListener("input", function () {
        invalidateSettlement();
        updateSplitter();
    });

    // =========================================
    // MEMBER OPTIONS
    // =========================================

    function getMemberOptions(selectedId = "") {

        return `
            <option value="">Select Member</option>

            ${members.map(member => {

            const alreadyUsed = loans.some(record =>
                record.category === "member" &&
                String(record.memberId) === String(member.id) &&
                String(record.id) !== String(
                    window.editingRecordId || ""
                )
            );

            const disabled =
                alreadyUsed &&
                String(member.id) !== String(selectedId);

            return `
                    <option
                        value="${escapeHTML(member.id)}"
                        ${String(member.id) === String(selectedId) ? "selected" : ""}
                        ${disabled ? "disabled" : ""}
                    >
                        ${escapeHTML(member.name)}
                        ${disabled ? "(Already Shared)" : ""}
                    </option>
                `;
        }).join("")}
        `;
    }

    // =========================================
    // RENDER MEMBER SLOTS
    // =========================================

    function renderMemberSlots() {

        const count = Number($("memberCount").value);
        const container = $("memberSharingSlots");

        if (
            !Number.isInteger(count) ||
            count < 0 ||
            count > members.length
        ) {
            alert("Enter a valid member count.");
            $("memberCount").value = 0;
            return;
        }

        const oldRecords = getCategoryRecords("member");

        container.innerHTML = "";

        $("memberCountInfo").textContent =
            count + " member slots";

        for (let i = 0; i < count; i++) {

            const old = oldRecords[i];

            const card = document.createElement("div");
            card.className = "sharing-slot";

            card.innerHTML = `
                <h4>Member Sharing ${i + 1}</h4>

                <label>Select Member</label>
                <select class="slot-member">
                    ${getMemberOptions(old?.memberId || "")}
                </select>

                <label>Member Name</label>
                <input type="text"
                       class="slot-name"
                       placeholder="Enter member name"
                       value="${escapeHTML(old ? getPersonName(old) : "")}">

                <label>Nominee Name</label>
                <input type="text"
                       class="slot-nominee"
                       placeholder="Enter nominee name"
                       value="${escapeHTML(old?.nominee || "")}">

                <label>Sharing Date</label>
                <input type="date"
                       class="slot-date"
                       value="${escapeHTML(old?.date || getToday())}">

                <div class="slot-share">
                    Equal Sharing Amount
                    <strong class="slot-amount">₹0.00</strong>
                </div>

                <div class="slot-share">
                    Interest
                    <strong class="slot-interest">₹0.00</strong>
                </div>

                <div class="slot-share">
                    Total Payable
                    <strong class="slot-total">₹0.00</strong>
                </div>
            `;

            container.appendChild(card);
            attachSlotEvents(card);
        }

        updateAllSlotAmounts();
    }

    $("memberCount").addEventListener("change", function () {
        invalidateSettlement();
        renderMemberSlots();
        updateCategorySummary();
    });

    // =========================================
    // RENDER VILLAGE SLOTS
    // =========================================

    function renderVillageSlots() {

        const count = Number($("villageCount").value);
        const container = $("villageSharingSlots");

        if (
            !Number.isInteger(count) ||
            count < 0 ||
            count > 500
        ) {
            alert("Enter a valid village count (0 to 500).");
            $("villageCount").value = 0;
            return;
        }

        const oldRecords = getCategoryRecords("village");

        container.innerHTML = "";

        $("villageCountInfo").textContent =
            count + " village person slots";

        for (let i = 0; i < count; i++) {

            const old = oldRecords[i];

            const card = document.createElement("div");
            card.className = "sharing-slot";

            card.innerHTML = `
                <h4>Village Sharing ${i + 1}</h4>

                <label>Village Person Name</label>
                <input type="text"
                       class="slot-name"
                       placeholder="Enter person's name"
                       value="${escapeHTML(old?.name || "")}">

                <label>Nominee Name</label>
                <input type="text"
                       class="slot-nominee"
                       placeholder="Enter nominee name"
                       value="${escapeHTML(old?.nominee || "")}">

                <label>Sharing Date</label>
                <input type="date"
                       class="slot-date"
                       value="${escapeHTML(old?.date || getToday())}">

                <div class="slot-share">
                    Equal Sharing Amount
                    <strong class="slot-amount">₹0.00</strong>
                </div>

                <div class="slot-share">
                    Interest
                    <strong class="slot-interest">₹0.00</strong>
                </div>

                <div class="slot-share">
                    Total Payable
                    <strong class="slot-total">₹0.00</strong>
                </div>
            `;

            container.appendChild(card);
            attachSlotEvents(card);
        }

        updateAllSlotAmounts();
    }

    $("villageCount").addEventListener("change", function () {
        invalidateSettlement();
        renderVillageSlots();
        updateCategorySummary();
    });

    // =========================================
    // SLOT EVENTS AND AUTOMATIC AMOUNTS
    // =========================================

    function attachSlotEvents(card) {

        card.querySelectorAll("input, select").forEach(input => {

            input.addEventListener("input", function () {
                invalidateSettlement();
                updateSettlementButton();
            });

            input.addEventListener("change", function () {
                invalidateSettlement();
                updateSettlementButton();
            });
        });
    }

    function updateAllSlotAmounts() {

        ["member", "village"].forEach(category => {
            document.querySelectorAll(
                "#" + category + "SharingSlots .sharing-slot"
            ).forEach(card => {
                const share = getEqualShare(category);
                const interest = getInterest(category);

                card.querySelector(".slot-amount").textContent =
                    formatCurrency(share);
                card.querySelector(".slot-interest").textContent =
                    formatCurrency(interest);
                card.querySelector(".slot-total").textContent =
                    formatCurrency(share + interest);
            });
        });
    }

    ["memberInterest", "villageInterest"].forEach(id => {
        $(id).addEventListener("input", function () {
            invalidateSettlement();
            updateAllSlotAmounts();
            updateSettlementButton();
        });
    });

    // =========================================
    // READ SLOT DATA
    // =========================================

    function readCategorySlots(category) {

        const container = $(
            category === "member"
                ? "memberSharingSlots"
                : "villageSharingSlots"
        );

        const share = getEqualShare(category);

        return [...container.querySelectorAll(".sharing-slot")]
            .map(card => {

                const name = card.querySelector(".slot-name").value.trim();
                const nominee = card.querySelector(".slot-nominee").value.trim();
                const date = card.querySelector(".slot-date").value;

                if (category === "member") {

                    return {
                        category: "member",
                        memberId: card.querySelector(".slot-member").value,
                        name,
                        nominee,
                        date,
                        principal: share,
                        interest: getInterest(category)
                    };
                }

                return {
                    category: "village",
                    memberId: null,
                    name,
                    nominee,
                    date,
                    principal: share,
                    interest: getInterest(category)
                };
            });
    }

    // =========================================
    // CATEGORY SUMMARY
    // =========================================

    function updateCategorySummary() {

        const memberUsed = getPrincipalTotal("member");
        const villageUsed = getPrincipalTotal("village");

        $("memberUsed").textContent = formatCurrency(memberUsed);
        $("villageUsed").textContent = formatCurrency(villageUsed);

        $("memberRemaining").textContent =
            formatCurrency(getMemberAllocation() - memberUsed);

        $("villageRemaining").textContent =
            formatCurrency(getVillageAllocation() - villageUsed);

        $("memberRecordsTotal").textContent =
            formatCurrency(memberUsed);

        $("villageRecordsTotal").textContent =
            formatCurrency(villageUsed);

        $("grandSharingTotal").textContent =
            formatCurrency(memberUsed + villageUsed);

        const interestTotal = loans.reduce(
            (sum, item) => sum + amount(item.interest), 0
        );

        $("interestRecordsTotal").textContent =
            formatCurrency(interestTotal);

        $("collectNextYearTotal").textContent =
            formatCurrency(memberUsed + villageUsed + interestTotal);

        updateSettlementButton();
    }

    // =========================================
    // SAVE CATEGORY RECORDS
    // =========================================

    function saveCategoryRecords(category) {

        if (pendingBalance > 0) {
            alert("Please clear all pending collections before sharing.");
            return;
        }

        const records = readCategorySlots(category);

        const count = Number(
            $(category === "member" ? "memberCount" : "villageCount").value
        );

        const allocation = category === "member"
            ? getMemberAllocation()
            : getVillageAllocation();

        if (records.length !== count) {
            alert("Sharing count does not match.");
            return;
        }

        if (count === 0 && allocation !== 0) {
            alert("Please enter a count for the allocated amount.");
            return;
        }

        if (getInterest(category) < 0) {
            alert("Interest cannot be negative.");
            return;
        }

        if (count > 0 && allocation <= 0) {
            alert("Allocation must be greater than zero.");
            return;
        }

        const usedIds = new Set();

        for (const record of records) {

            if (!record.date) {
                alert("Please enter a sharing date.");
                return;
            }

            if (category === "member") {

                if (!record.memberId) {
                    alert("Select a member in every slot.");
                    return;
                }

                if (usedIds.has(String(record.memberId))) {
                    alert("A member cannot be selected more than once.");
                    return;
                }

                usedIds.add(String(record.memberId));

                const exists = loans.some(item =>
                    item.category === "member" &&
                    String(item.memberId) === String(record.memberId) &&
                    !getCategoryRecords(category).some(old =>
                        String(old.id) === String(item.id)
                    )
                );

                if (exists) {
                    alert("This member already has a sharing record.");
                    return;
                }

                if (!record.name) {
                    alert("Enter the member name.");
                    return;
                }

            } else if (!record.name) {
                alert("Enter every village person's name.");
                return;
            }
        }

        const otherCategory = category === "member"
            ? "village"
            : "member";

        const otherTotal = getPrincipalTotal(otherCategory);

        if (
            Math.abs(
                allocation + otherTotal -
                availableBalance
            ) >= 0.01 &&
            Math.abs(
                getMemberAllocation() + getVillageAllocation() -
                availableBalance
            ) >= 0.01
        ) {
            alert("Member and village allocations must equal available balance.");
            return;
        }

        const newRecords = records.map(record => ({
            id: Date.now() + Math.random(),
            ...record
        }));

        // Replace this category's records with the new equal-share records.
        loans = [
            ...loans.filter(item => item.category !== category),
            ...newRecords
        ];

        saveLoans();
        invalidateSettlement();

        renderSharingRecords();
        updateCategorySummary();

        alert(
            category === "member"
                ? "Member equal-sharing records saved successfully."
                : "Village equal-sharing records saved successfully."
        );
    }

    // =========================================
    // SAVE BUTTONS
    // =========================================

    function createSaveButton(containerId, category) {

        const button = document.createElement("button");

        button.type = "button";
        button.className = "primary-btn save-category-btn";

        button.textContent = category === "member"
            ? "Save Member Sharing"
            : "Save Village Sharing";

        button.style.marginTop = "18px";

        button.addEventListener("click", function () {
            saveCategoryRecords(category);
        });

        $(containerId).after(button);
    }

    createSaveButton("memberSharingSlots", "member");
    createSaveButton("villageSharingSlots", "village");

    // =========================================
    // DISPLAY RECORDS
    // =========================================

    function renderSharingRecords() {

        const tbody = $("sharingRecordsBody");
        tbody.innerHTML = "";

        if (!loans.length) {
            tbody.innerHTML = `
                <tr>
                    <td colspan="8">No sharing records found.</td>
                </tr>
            `;
            return;
        }

        loans.forEach(record => {

            const row = document.createElement("tr");

            const values = [
                record.category === "member" ? "Member" : "Village",
                getPersonName(record),
                record.date || "-",
                formatCurrency(record.principal),
                formatCurrency(record.interest),
                formatCurrency(amount(record.principal) + amount(record.interest)),
                record.nominee || "-"
            ];

            values.forEach(value => {
                const cell = document.createElement("td");
                cell.textContent = value;
                row.appendChild(cell);
            });

            const actions = document.createElement("td");

            const edit = document.createElement("button");
            edit.type = "button";
            edit.className = "action-btn";
            edit.textContent = "Edit";
            edit.dataset.action = "edit";
            edit.dataset.id = record.id;

            const remove = document.createElement("button");
            remove.type = "button";
            remove.className = "action-btn delete-btn";
            remove.textContent = "Delete";
            remove.dataset.action = "delete";
            remove.dataset.id = record.id;

            actions.append(edit, remove);
            row.appendChild(actions);
            tbody.appendChild(row);
        });
    }

    // =========================================
    // EDIT / DELETE
    // =========================================

    $("sharingRecordsBody").addEventListener("click", function (event) {

        const button = event.target.closest("button");
        if (!button) return;

        const record = loans.find(
            item => String(item.id) === String(button.dataset.id)
        );

        if (!record) return;

        if (button.dataset.action === "delete") {

            if (!confirm("Delete this sharing record?")) return;

            loans = loans.filter(
                item => String(item.id) !== String(record.id)
            );

            saveLoans();
            invalidateSettlement();

            // Recalculate category amounts for the remaining people.
            const category = record.category;
            const count = getCategoryRecords(category).length;

            $(category === "member" ? "memberCount" : "villageCount").value = count;

            if (category === "member") renderMemberSlots();
            else renderVillageSlots();

            // The category must be saved again to apply the new equal amount.
            renderSharingRecords();
            updateCategorySummary();

            alert("Record deleted. Save the category again to redistribute equally.");
            return;
        }

        if (button.dataset.action === "edit") {

            const name = prompt("Enter name:", getPersonName(record));
            if (name === null) return;

            const nominee = prompt(
                "Enter nominee name:",
                record.nominee || ""
            );

            if (nominee === null) return;

            if (!name.trim()) {
                alert("Name cannot be empty.");
                return;
            }

            record.name = name.trim();
            record.nominee = nominee.trim();

            saveLoans();
            invalidateSettlement();

            renderSharingRecords();
            updateCategorySummary();

            alert("Name and nominee updated successfully.");
        }
    });

    // =========================================
    // VALIDATE SETTLEMENT
    // =========================================


    function validateSettlement() {

        const memberAllocation = getMemberAllocation();
        const villageAllocation = getVillageAllocation();

        const memberRecords = getCategoryRecords("member");
        const villageRecords = getCategoryRecords("village");

        const memberCount = Number($("memberCount").value);
        const villageCount = Number($("villageCount").value);

        const memberShare = getEqualShare("member");
        const villageShare = getEqualShare("village");

        const memberTotal = getPrincipalTotal("member");
        const villageTotal = getPrincipalTotal("village");

        const sharedTotal = memberTotal + villageTotal;

        const remainingBalance = availableBalance - sharedTotal;

        // Allocation validation
        const allocationsValid =
            availableBalance >= 0 &&
            Math.abs(
                memberAllocation + villageAllocation -
                availableBalance
            ) < 0.01;

        // Count validation
        const countsValid =
            memberRecords.length === memberCount &&
            villageRecords.length === villageCount;

        // Member validation
        const memberIds = memberRecords.map(
            item => String(item.memberId)
        );

        const membersValid =
            new Set(memberIds).size === memberIds.length &&
            memberRecords.every(record =>
                members.some(member =>
                    String(member.id) === String(record.memberId)
                ) &&
                String(record.name || "").trim() !== ""
            );

        // Village validation
        const villageValid = villageRecords.every(
            record => String(record.name || "").trim() !== ""
        );

        // Equal amount validation
        const amountsValid =
            memberRecords.every(record =>
                Math.abs(
                    amount(record.principal) - memberShare
                ) < 0.01 &&
                amount(record.interest) === getInterest("member")
            ) &&
            villageRecords.every(record =>
                Math.abs(
                    amount(record.principal) - villageShare
                ) < 0.01 &&
                amount(record.interest) === getInterest("village")
            ) &&
            Math.abs(memberTotal - memberAllocation) < 0.01 &&
            Math.abs(villageTotal - villageAllocation) < 0.01;

        // Final available balance validation
        const sharedTotalValid =
            Math.abs(remainingBalance) < 0.01 &&
            Math.abs(sharedTotal - availableBalance) < 0.01;

        const recordsValid =
            [...memberRecords, ...villageRecords].every(record =>
                record.date &&
                record.nominee !== undefined &&
                String(record.name || "").trim() !== ""
            );

        return {

            valid:
                pendingBalance <= 0 &&
                allocationsValid &&
                countsValid &&
                membersValid &&
                villageValid &&
                amountsValid &&
                sharedTotalValid &&
                recordsValid,

            allocationsValid,
            countsValid,
            membersValid,
            villageValid,
            amountsValid,
            sharedTotalValid,
            recordsValid,

            memberTotal,
            villageTotal,
            sharedTotal,
            remainingBalance
        };
    }


    function updateSettlementButton() {

        const validation = validateSettlement();

        $("saveSettlementBtn").disabled = !validation.valid;

        const message = $("sharingValidation");

        if (pendingBalance > 0) {
            message.textContent =
                "Clear all pending collections before settlement.";
            message.className = "validation-message error";
        } else if (!validation.allocationsValid) {
            message.textContent =
                "Member and village allocations must equal available balance.";
            message.className = "validation-message error";
        } else if (!validation.countsValid) {
            message.textContent =
                "Save the member and village records with the correct counts.";
            message.className = "validation-message error";
        } else if (!validation.membersValid || !validation.villageValid) {
            message.textContent =
                "Check member selection and all names.";
            message.className = "validation-message error";
        } else if (!validation.amountsValid) {
            message.textContent =
                "Save both categories again to apply equal sharing amounts.";
            message.className = "validation-message error";
        } else if (!validation.recordsValid) {
            message.textContent =
                "Check the sharing dates and details.";
            message.className = "validation-message error";
        } else {
            message.textContent =
                "All sharing records have equal amounts. Ready for settlement.";
            message.className = "validation-message success";
        }

        $("transferBtn").disabled =
            !localStorage.getItem(SETTLEMENT_KEY);
    }

    // =========================================
    // SAVE FINAL SETTLEMENT
    // =========================================


    function saveSettlement() {

        calculateFinancialSummary();

        const validation = validateSettlement();

        if (!validation.valid) {

            alert(
                "Settlement cannot be saved.\n\n" +
                "Please verify:\n" +
                "1. All pending collections are cleared.\n" +
                "2. Allocations equal available balance.\n" +
                "3. All sharing records are saved.\n" +
                "4. Member and village totals are correct.\n" +
                "5. Shared total equals available balance."
            );

            return;
        }

        const summary =
            currentYear + " FINAL SETTLEMENT CONFIRMATION\n\n" +

            "Available Balance: " +
            formatCurrency(availableBalance) + "\n\n" +

            "Member Allocation: " +
            formatCurrency(getMemberAllocation()) + "\n" +

            "Member Sharing Total: " +
            formatCurrency(validation.memberTotal) + "\n\n" +

            "Village Allocation: " +
            formatCurrency(getVillageAllocation()) + "\n" +

            "Village Sharing Total: " +
            formatCurrency(validation.villageTotal) + "\n\n" +

            "Total Shared Amount: " +
            formatCurrency(validation.sharedTotal) + "\n\n" +

            "Remaining Balance: " +
            formatCurrency(validation.remainingBalance) + "\n\n" +

            "Do you want to save the final settlement?";

        if (!confirm(summary)) {
            return;
        }

        const settlement = {

            year: currentYear,

            finalizedAt: new Date().toISOString(),

            availableBalance,

            memberAllocation: getMemberAllocation(),

            villageAllocation: getVillageAllocation(),

            totalAllocated: validation.sharedTotal,

            memberCount: Number($("memberCount").value),

            villageCount: Number($("villageCount").value),

            totalMemberSharing: validation.memberTotal,

            totalVillageSharing: validation.villageTotal,

            totalShared: validation.sharedTotal,

            remainingBalance: validation.remainingBalance,

            sharingRecords: JSON.parse(
                JSON.stringify(loans)
            )
        };

        // Save settlement for the selected financial year
        setYearData(currentYear, "settlement", settlement);

        $("settlementMessage").textContent =
            currentYear + " final settlement saved successfully.";

        $("settlementMessage").style.color = "#16834a";

        updateSettlementButton();

        alert(currentYear + " Final Settlement Saved Successfully!");

    } // CLOSE saveSettlement FUNCTION


    $("saveSettlementBtn").addEventListener(
        "click",
        saveSettlement
    );

    // =========================================
    // TRANSFER TO 2028
    // =========================================

    // =========================================
    // DYNAMIC YEARLY HANDOVER
    // =========================================

    async function transferToNextYear() {

        const settlement = getYearData(
            currentYear,
            "settlement",
            null
        );

        if (!settlement) {
            alert("Please save the final settlement first.");
            return;
        }

        calculateFinancialSummary();

        const validation = validateSettlement();

        if (!validation.valid) {
            alert("Transfer blocked. Correct the settlement details.");
            return;
        }

        if (
            Number(settlement.year) !== currentYear ||
            Math.abs(settlement.availableBalance - availableBalance) >= 0.01 ||
            Math.abs(settlement.memberAllocation - getMemberAllocation()) >= 0.01 ||
            Math.abs(settlement.villageAllocation - getVillageAllocation()) >= 0.01
        ) {
            alert("Financial details changed. Save the settlement again.");
            return;
        }

        const existingHandover = getYearData(
            nextYear,
            "handover",
            null
        );

        if (existingHandover) {

            const hasPayments = list =>
                list.some(item => (item.payments || []).length > 0);

            const used =
                hasPayments(getPendingMembers(nextYear)) ||
                hasPayments(getYearData(nextYear, "membership", null)?.members || []) ||
                getYearData(nextYear, "donations", []).length > 0 ||
                getYearData(nextYear, "expenses", []).length > 0;

            if (used || !confirm(
                nextYear + " was already transferred.\n\n" +
                "OK = transfer again with the latest details.\n" +
                "Cancel = only open the " + nextYear + " dashboard."
            )) {
                setSelectedYear(nextYear);
                window.location.href = "../assets/index.html";
                return;
            }
        }

        const teamId = Number(teamSelect.value);
        const team = teams.find(t => t.id === teamId);

        if (!team || !members.some(m => m.teamId === teamId && m.isLeader)) {
            alert("Select a team that has a team leader.");
            return;
        }

        if (!confirm(
            "Transfer " + currentYear + " to " + nextYear +
            " and assign " + team.name + "?"
        )) {
            return;
        }

        try {
            await downloadHandoverReport(teamId);
        } catch (error) {
            alert("Report download failed, so nothing was transferred: " + error.message);
            return;
        }


        // =====================================
        // 1. CARRY MEMBERSHIP DETAILS
        // =====================================

        const newMembers = members.map(member => ({
            ...member,
            payments: []
        }));

        const newMembershipData = {
            ...membershipData,
            year: nextYear,
            members: newMembers
        };

        // =====================================
        // 2. CARRY FORWARD UNPAID OLD PENDING
        // =====================================

        const carriedPending = pendingMembers
            .map(item => {

                const total = amount(
                    item.totalAmount ??
                    (amount(item.amountTaken) + amount(item.interest))
                );

                const payments = Array.isArray(item.payments)
                    ? item.payments
                    : [];

                const collected = payments.length > 0
                    ? payments.reduce(
                        (sum, payment) =>
                            sum + amount(payment.amount),
                        0
                    )
                    : amount(item.collectedAmount);

                const remaining = Math.max(0, total - collected);

                if (remaining <= 0) return null;

                return {
                    ...item,

                    id: crypto.randomUUID(),

                    sourceYear: item.sourceYear || currentYear,

                    financialYear: nextYear,

                    amountTaken: remaining,

                    interest: 0,

                    totalAmount: remaining,

                    collectedAmount: 0,

                    remainingAmount: remaining,

                    payments: []
                };

            })
            .filter(Boolean);

        // =====================================
        // 3. CONVERT SHARING INTO PENDING
        // =====================================

        const sharingPending = loans.map(record => {

            const principal = amount(record.principal);
            const interest = amount(record.interest);

            return {

                id: crypto.randomUUID(),

                name: getPersonName(record),

                date: record.date || getToday(),

                amountTaken: principal,

                interest: interest,

                totalAmount: principal + interest,

                collectedAmount: 0,

                remainingAmount: principal + interest,

                category: record.category === "member"
                    ? "Big Amount"
                    : "Village Amount",

                financialYear: nextYear,

                sourceYear: currentYear,

                sourceType: "Yearly Sharing",

                sourceSharingId: record.id,

                sharingCategory: record.category,

                memberId: record.memberId || null,

                nominee: record.nominee || "",

                payments: []

            };

        }).filter(item => item.amountTaken > 0);

        // =====================================
        // 4. COMBINE NEXT YEAR PENDING RECORDS
        // =====================================

        const nextYearPending = [
            ...carriedPending,
            ...sharingPending
        ];

        // =====================================
        // 5. CREATE HANDOVER INFORMATION
        // =====================================

        const sharingRecords = JSON.parse(
            JSON.stringify(loans)
        );

        const handoverData = {

            fromYear: currentYear,

            toYear: nextYear,

            transferredAt: new Date().toISOString(),

            settlement: JSON.parse(JSON.stringify(settlement)),

            teams: JSON.parse(JSON.stringify(teams)),

            members: JSON.parse(JSON.stringify(newMembers)),

            memberSharing: sharingRecords.filter(
                item => item.category === "member"
            ),

            villageSharing: sharingRecords.filter(
                item => item.category === "village"
            ),

            sharingRecords,

            previousPendingCollections: carriedPending,

            newSharingPendingCollections: sharingPending,

            pendingCollections: nextYearPending

        };

        // =====================================
        // 6. SAVE NEXT YEAR DATA
        // =====================================

        setYearData(
            nextYear,
            "membership",
            newMembershipData
        );

        setYearData(
            nextYear,
            "donations",
            []
        );

        setYearData(
            nextYear,
            "expenses",
            []
        );

        savePendingMembers(nextYearPending, nextYear);

        // Sharing has become pending collections.
        // Do not copy old sharing records as new-year loans.
        setYearData(
            nextYear,
            "loans",
            []
        );

        setYearData(
            nextYear,
            "handover",
            handoverData
        );

        setYearData(nextYear, "year_team", { teamId });

        // =====================================
        // 7. SELECT NEXT FINANCIAL YEAR
        // =====================================

        setSelectedYear(nextYear);

        $("transferMessage").textContent =
            "Successfully transferred " +
            currentYear + " to " + nextYear + ".";

        $("transferMessage").style.color = "#16834a";

        alert(
            currentYear + " to " +
            nextYear + " handover completed successfully."
        );

        // Open the dashboard with the new year selected.
        window.location.href = "../assets/index.html";
    }

    $("transferBtn").addEventListener(
        "click",
        transferToNextYear
    );





    // =========================================
    // EXPORT DATA
    // =========================================


    function getCategoryRecords(category) {
        return loans.filter(item => item.category === category);
    }

    function amount(value) {
        return Number(value || 0);
    }

    function getExportData() {
        return loans.map((record, index) => ({
            sno: index + 1,
            category: record.category === "member" ? "Member" : "Village",
            name: record.category === "member"
                ? getMemberName(record.memberId)
                : record.name,
            nominee: record.nominee || "-",
            date: record.date || "-",
            amount: amount(record.principal),
            interest: amount(record.interest),
            total: amount(record.principal) + amount(record.interest)
        }));
    }


    function checkExportData() {

        if (!loans.length) {
            alert("No sharing records available to export.");
            return false;
        }

        if (pendingBalance > 0) {
            alert("Please clear pending collections first.");
            return false;
        }

        const validation = validateSettlement();

        if (!validation.valid) {
            alert(
                "Please complete and save both sharing categories " +
                "correctly before exporting the final report."
            );
            return false;
        }

        return true;
    }

    // =========================================
    // EXCEL EXPORT
    // =========================================

    async function exportExcel() {

        if (!checkExportData()) return;

        if (!window.ExcelJS) {
            alert("Excel library not loaded. Check your internet connection.");
            return;
        }

        const records = getExportData();

        const workbook = new ExcelJS.Workbook();

        workbook.creator = "Sri Vidya Gnapathi Yuvakara Sanga, Hosahalli";
        workbook.subject = currentYear + " Final Settlement";
        workbook.title = currentYear + " Sharing Settlement Report";

        workbook.created = new Date();

        // -------------------------------------
        // SUMMARY SHEET
        // -------------------------------------

        const summary = workbook.addWorksheet("Summary");

        summary.columns = [
            { width: 35 },
            { width: 23 }
        ];

        summary.mergeCells("A1:B1");

        summary.getCell("A1").value =
            "SRI VIDYA GNAPATHI YUVAKARA SANGA, HOSAHALLI - " + currentYear + " FINAL SETTLEMENT";

        summary.getCell("A1").font = {
            bold: true,
            size: 16,
            color: { argb: "FFFFFFFF" }
        };

        summary.getCell("A1").fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF1E3A5F" }
        };

        summary.getCell("A1").alignment = {
            horizontal: "center",
            vertical: "middle"
        };

        summary.getRow(1).height = 35;

        const summaryRows = [

            ["Financial Description", "Amount"],

            ["Available Balance", availableBalance],

            ["Member Allocation", getMemberAllocation()],

            ["Member Sharing Total", getPrincipalTotal("member")],

            ["Village Allocation", getVillageAllocation()],

            ["Village Sharing Total", getPrincipalTotal("village")],

            [
                "Total Shared Amount",
                getPrincipalTotal("member") +
                getPrincipalTotal("village")
            ],

            [
                "Remaining Balance",
                availableBalance -
                getPrincipalTotal("member") -
                getPrincipalTotal("village")
            ],

            ["Number of Members", getCategoryRecords("member").length],

            ["Number of Villagers", getCategoryRecords("village").length],

            ["Total Sharing Records", records.length],

            ["Settlement Year", currentYear],

            ["Report Generated", new Date().toLocaleString("en-IN")]
        ];

        summary.addRows(summaryRows);

        summary.getRow(2).font = {
            bold: true,
            color: { argb: "FFFFFFFF" }
        };

        summary.getRow(2).fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF2563EB" }
        };

        for (let row = 3; row <= 9; row++) {

            summary.getCell(`B${row}`).numFmt =
                '"₹"#,##0.00';

        }

        summary.eachRow((row, rowNumber) => {

            if (rowNumber > 2) {

                row.getCell(1).font = {
                    bold: true,
                    color: { argb: "FF334155" }
                };

                row.getCell(2).alignment = {
                    horizontal: "right"
                };
            }

        });

        // -------------------------------------
        // SHARING DETAILS SHEET
        // -------------------------------------

        const details = workbook.addWorksheet(
            "Sharing Details",
            {
                views: [{ state: "frozen", ySplit: 4 }]
            }
        );

        details.mergeCells("A1:H1");

        details.getCell("A1").value =
            currentYear + " MEMBER & VILLAGE SHARING DETAILS"

        details.getCell("A1").font = {
            bold: true,
            size: 15,
            color: { argb: "FFFFFFFF" }
        };

        details.getCell("A1").fill = {
            type: "pattern",
            pattern: "solid",
            fgColor: { argb: "FF1E3A5F" }
        };

        details.getCell("A1").alignment = {
            horizontal: "center",
            vertical: "middle"
        };

        details.getRow(1).height = 32;

        details.mergeCells("A2:H2");

        details.getCell("A2").value =
            "Complete equal-sharing distribution for 2027";

        details.getCell("A2").alignment = {
            horizontal: "center"
        };

        details.getCell("A2").font = {
            italic: true,
            color: { argb: "FF64748B" }
        };

        details.addTable({

            name: "SharingDetails",

            ref: "A4",

            headerRow: true,

            style: {
                theme: "TableStyleMedium2",
                showRowStripes: true
            },

            columns: [
                { name: "S.No", filterButton: true },
                { name: "Category", filterButton: true },
                { name: "Name", filterButton: true },
                { name: "Nominee", filterButton: true },
                { name: "Sharing Date", filterButton: true },
                { name: "Equal Share Amount", filterButton: true },
                { name: "Interest", filterButton: true },
                { name: "Total Payable", filterButton: true }
            ],

            rows: records.map(record => [
                record.sno,
                record.category,
                record.name,
                record.nominee,
                record.date,
                record.amount,
                record.interest,
                record.total
            ])

        });

        details.columns = [
            { width: 10 },
            { width: 18 },
            { width: 28 },
            { width: 28 },
            { width: 18 },
            { width: 23 },
            { width: 18 },
            { width: 20 }
        ];

        [6, 7, 8].forEach(column => {
            details.getColumn(column).numFmt = '"₹"#,##0.00';
        });

        // Category totals at bottom

        const lastRow = 4 + records.length;

        details.getCell(`E${lastRow + 2}`).value =
            "Member Sharing Total";

        details.getCell(`F${lastRow + 2}`).value =
            getPrincipalTotal("member");

        details.getCell(`E${lastRow + 3}`).value =
            "Village Sharing Total";

        details.getCell(`F${lastRow + 3}`).value =
            getPrincipalTotal("village");

        details.getCell(`E${lastRow + 4}`).value =
            "Grand Total";

        details.getCell(`F${lastRow + 4}`).value =
            getPrincipalTotal("member") +
            getPrincipalTotal("village");

        for (let row = lastRow + 2; row <= lastRow + 4; row++) {

            details.getCell(`E${row}`).font = { bold: true };

            details.getCell(`F${row}`).font = {
                bold: true,
                color: { argb: "FF16834A" }
            };

            details.getCell(`F${row}`).numFmt =
                '"₹"#,##0.00';
        }

        // -------------------------------------
        // DOWNLOAD EXCEL
        // -------------------------------------

        const buffer = await workbook.xlsx.writeBuffer();

        const blob = new Blob(
            [buffer],
            {
                type: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
            }
        );

        const url = URL.createObjectURL(blob);

        const link = document.createElement("a");

        link.href = url;
        link.download =
            `Sri_Vidya_Gnapathi_${currentYear}_Settlement.xlsx`;

        link.click();

        URL.revokeObjectURL(url);
    }

    // =========================================
    // PDF EXPORT
    // =========================================

    function exportSettlementPDF() {

        const validation = validateSettlement();

        if (!validation.valid) {
            alert(
                "Please complete and save the final settlement before exporting."
            );
            return;
        }

        const { jsPDF } = window.jspdf;

        const pdf = new jsPDF({
            orientation: "portrait",
            unit: "mm",
            format: "a4"
        });

        const pageWidth = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();

        const money = value =>
            "Rs. " + Number(value || 0).toFixed(2);

        const memberRecords = loans.filter(x => x.category === "member");
        const villageRecords = loans.filter(x => x.category === "village");

        const memberAllocation =
            Number(document.getElementById("memberAllocation").value || 0);

        const villageAllocation =
            Number(document.getElementById("villageAllocation").value || 0);

        function getShare(record, categoryRecords, allocation) {
            if (record.shareAmount !== undefined) {
                return Number(record.shareAmount || 0);
            }

            return categoryRecords.length
                ? allocation / categoryRecords.length
                : 0;
        }

        // =====================================
        // PAGE 1 - FINANCIAL SUMMARY
        // =====================================

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(20);
        pdf.text("FINAL SETTLEMENT REPORT", pageWidth / 2, 22, {
            align: "center"
        });

        pdf.setFontSize(11);
        pdf.setFont("helvetica", "normal");
        pdf.text("Sri Vidya Gnapathi Yuvakara Sanga, Hosahalli - " + currentYear, pageWidth / 2, 30, {
            align: "center"
        });

        pdf.setDrawColor(80, 80, 80);
        pdf.line(15, 36, pageWidth - 15, 36);

        const summaryRows = [
            ["Available Balance", money(availableBalance)],
            ["Member Allocation", money(memberAllocation)],
            ["Village Allocation", money(villageAllocation)],
            ["Total Amount Shared", money(memberAllocation + villageAllocation)],
            ["Remaining Balance", money(
                availableBalance - memberAllocation - villageAllocation
            )],
            ["Members Shared With", String(memberRecords.length)],
            ["Villages Shared With", String(villageRecords.length)]
        ];

        pdf.autoTable({
            startY: 47,
            head: [["Financial Description", "Amount / Count"]],
            body: summaryRows,
            theme: "grid",
            styles: {
                font: "helvetica",
                fontSize: 11,
                cellPadding: 5,
                textColor: [40, 40, 40]
            },
            headStyles: {
                fillColor: [35, 75, 120],
                textColor: 255,
                fontStyle: "bold"
            },
            alternateRowStyles: {
                fillColor: [242, 246, 250]
            },
            columnStyles: {
                1: { halign: "right" }
            },
            margin: { left: 15, right: 15 }
        });

        pdf.setFontSize(10);
        pdf.text(
            "Generated on: " + new Date().toLocaleDateString("en-IN"),
            15,
            pageHeight - 20
        );

        pdf.text(
            "Page 1 of 2",
            pageWidth - 15,
            pageHeight - 20,
            { align: "right" }
        );

        // =====================================
        // PAGE 2 - MEMBER AND VILLAGE DETAILS
        // =====================================

        pdf.addPage();

        pdf.setFont("helvetica", "bold");
        pdf.setFontSize(16);
        pdf.text("SHARING DETAILS", pageWidth / 2, 18, {
            align: "center"
        });

        // MEMBER TABLE

        pdf.setFontSize(12);
        pdf.text("A. Member Sharing Details", 15, 30);

        const memberRows = memberRecords.map((record, index) => [
            index + 1,
            getPersonName(record) || "-",
            record.nominee || "-",
            money(getShare(record, memberRecords, memberAllocation)),
            money(record.interest),
            money(amount(record.principal) + amount(record.interest))
        ]);

        pdf.autoTable({
            startY: 35,
            head: [["S.No", "Member Name", "Nominee", "Share", "Interest", "Total"]],
            body: memberRows.length ? memberRows : [["-", "No records", "-", "-", "-", "-"]],
            theme: "grid",
            styles: {
                fontSize: 9,
                cellPadding: 3,
                overflow: "linebreak"
            },
            headStyles: {
                fillColor: [35, 100, 75],
                textColor: 255
            },
            alternateRowStyles: {
                fillColor: [240, 248, 244]
            },
            columnStyles: {
                0: { cellWidth: 15 },
                1: { cellWidth: 48 },
                2: { cellWidth: 36 },
                3: { halign: "right" },
                4: { halign: "right" },
                5: { halign: "right" }
            },
            margin: { left: 15, right: 15 }
        });

        // VILLAGE TABLE

        const villageStartY = pdf.lastAutoTable.finalY + 12;

        pdf.setFontSize(12);
        pdf.text("B. Village Sharing Details", 15, villageStartY);

        const villageRows = villageRecords.map((record, index) => [
            index + 1,
            record.name || "-",
            record.nominee || "-",
            money(getShare(record, villageRecords, villageAllocation)),
            money(record.interest),
            money(amount(record.principal) + amount(record.interest))
        ]);

        pdf.autoTable({
            startY: villageStartY + 5,
            head: [["S.No", "Village Name", "Nominee", "Share", "Interest", "Total"]],
            body: villageRows.length ? villageRows : [["-", "No records", "-", "-", "-", "-"]],
            theme: "grid",
            styles: {
                fontSize: 9,
                cellPadding: 3,
                overflow: "linebreak"
            },
            headStyles: {
                fillColor: [35, 75, 120],
                textColor: 255
            },
            alternateRowStyles: {
                fillColor: [242, 246, 250]
            },
            columnStyles: {
                0: { cellWidth: 15 },
                1: { cellWidth: 48 },
                2: { cellWidth: 36 },
                3: { halign: "right" },
                4: { halign: "right" },
                5: { halign: "right" }
            },
            margin: { left: 15, right: 15 }
        });

        pdf.setFontSize(9);
        pdf.text(
            "Page 2 of 2",
            pageWidth - 15,
            pageHeight - 10,
            { align: "right" }
        );

        pdf.save(
            `Sri_Vidya_Gnapathi_${currentYear}_Settlement.pdf`
        );
    }

    // =========================================
    // EXPORT BUTTON EVENTS
    // =========================================

    $("exportExcelBtn").addEventListener("click", exportExcel);

    $("exportPdfBtn")?.addEventListener(
        "click",
        exportSettlementPDF
    );


    // =========================================
    // INITIALIZATION
    // =========================================

    const savedMemberRecords = getCategoryRecords("member");
    const savedVillageRecords = getCategoryRecords("village");

    $("memberCount").value = savedMemberRecords.length;
    $("villageCount").value = savedVillageRecords.length;

    $("memberAllocation").value =
        savedMemberRecords.reduce((sum, item) => sum + amount(item.principal), 0);

    $("villageAllocation").value =
        savedVillageRecords.reduce((sum, item) => sum + amount(item.principal), 0);

    $("memberInterest").value = amount(savedMemberRecords[0]?.interest);
    $("villageInterest").value = amount(savedVillageRecords[0]?.interest);

    renderMemberSlots();
    renderVillageSlots();

    calculateFinancialSummary();
    renderSharingRecords();
    updateCategorySummary();

    console.log("HANDOVER INITIALIZATION COMPLETED");
});
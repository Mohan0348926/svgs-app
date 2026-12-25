
document.addEventListener("DOMContentLoaded", function () {

    // =====================================
    // FINANCIAL YEAR
    // =====================================

    const yearSelect = document.getElementById("financialYear");

   

    let currentYear = getSelectedYear();

    function refreshSelectedYear() {
        currentYear = getSelectedYear();
    }

    function getMembershipData() {
        return getYearData(currentYear, "membership", null);
    }

    function getDonations() {
        return getYearData(currentYear, "donations", []);
    }

    function getExpenses() {
        return getYearData(currentYear, "expenses", []);
    }

    function getCurrentPendingMembers() {
        return getPendingMembers(currentYear);
    }

    function populateFinancialYears() {

        if (!yearSelect) return;

        const years = getAvailableYears();

        if (!years.includes(currentYear)) {
            years.push(currentYear);
        }

        years.sort((a, b) => a - b);

        yearSelect.innerHTML = "";

        years.forEach(year => {

            const option = document.createElement("option");

            option.value = year;
            option.textContent = year;

            yearSelect.appendChild(option);

        });

        yearSelect.value = String(currentYear);

        updateYearLabels();
    }

    function updateYearLabels() {

        const badge = document.getElementById("yearBadge");

        if (badge) {
            badge.textContent = currentYear + " Financial Year";
        }

    }

    if (yearSelect) {

        yearSelect.addEventListener("change", function () {

            const selected = Number(this.value);

            if (!Number.isInteger(selected) || selected < 2027) {
                return;
            }

            setSelectedYear(selected);

            refreshSelectedYear();

            renderAllDashboards();

        });

    }

    // =====================================
    // COMMON HELPERS
    // =====================================

    const excelInput = document.getElementById("pendingExcelFile");

    function formatAmount(amount) {

        return Number(amount || 0).toLocaleString("en-IN", {
            style: "currency",
            currency: "INR",
            minimumFractionDigits: 2
        });

    }

    function currency(amount) {

        return "₹ " + Number(amount || 0).toLocaleString("en-IN", {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        });

    }

    function setText(id, value) {

        const element = document.getElementById(id);

        if (element) {
            element.textContent = value;
        }

    }

    function setProgress(id, percentage) {

        const element = document.getElementById(id);

        if (element) {
            element.style.width = Math.min(100, percentage) + "%";
        }

    }

    // =====================================
    // MEMBERSHIP DASHBOARD
    // =====================================

    function renderMembershipDashboard() {

        const data = getMembershipData();

        const members = Array.isArray(data?.members)
            ? data.members
            : [];

        const fee = Number(data?.fee ?? 2000);

        const totalMembers = members.length;

        const totalPayable = totalMembers * fee;

        const totalCollected = members.reduce((total, member) => {

            const payments = Array.isArray(member.payments)
                ? member.payments
                : [];

            return total + payments.reduce(
                (sum, payment) => sum + Number(payment.amount || 0),
                0
            );

        }, 0);

        const remaining = Math.max(0, totalPayable - totalCollected);

        const percentage = totalPayable > 0
            ? Math.min(100, totalCollected / totalPayable * 100)
            : 0;

        setText("dashboardMembershipMembers", totalMembers);
        setText("dashboardMembershipPayable", formatAmount(totalPayable));
        setText("dashboardMembershipCollected", formatAmount(totalCollected));
        setText("dashboardMembershipRemaining", formatAmount(remaining));

        setProgress("dashboardMembershipProgress", percentage);

        setText(
            "dashboardMembershipPercentage",
            percentage.toFixed(1) + "% collected"
        );

    }

    // =====================================
    // EXCEL IMPORT HELPERS
    // =====================================

    function getCategory(sheetName) {

        const name = sheetName.trim().toLowerCase();

        if (name.includes("big")) {
            return "Big Amount";
        }

        if (name.includes("village")) {
            return "Village Amount";
        }

        throw new Error(
            "Unknown Excel sheet name: " + sheetName +
            ". Expected Big Amount or Village Amount."
        );

    }

    function formatExcelDate(value) {

        if (value instanceof Date && !isNaN(value)) {

            return [
                String(value.getDate()).padStart(2, "0"),
                String(value.getMonth() + 1).padStart(2, "0"),
                value.getFullYear()
            ].join("/");

        }

        if (typeof value === "number") {

            const date = XLSX.SSF.parse_date_code(value);

            if (date) {

                return [
                    String(date.d).padStart(2, "0"),
                    String(date.m).padStart(2, "0"),
                    date.y
                ].join("/");

            }

        }

        return String(value || "");

    }

    // =====================================
    // EXCEL IMPORT
    // =====================================

    if (excelInput) {

        excelInput.addEventListener("change", function (event) {

            const file = event.target.files[0];

            if (!file) return;

            const reader = new FileReader();

            reader.onload = function (e) {

                try {

                    const workbook = XLSX.read(e.target.result, {
                        type: "array",
                        cellDates: true
                    });

                    let importedMembers = [];

                    workbook.SheetNames.forEach(sheetName => {

                        const category = getCategory(sheetName);

                        const rows = XLSX.utils.sheet_to_json(
                            workbook.Sheets[sheetName],
                            { defval: "" }
                        );

                        rows.forEach((row, index) => {

                            const name = row["Name"];

                            const amount = Number(row["Amount Taken (₹)"]);

                            const interest = Number(row["Interest Amount (₹)"]);

                            if (
                                !name ||
                                !Number.isFinite(amount) ||
                                !Number.isFinite(interest) ||
                                amount <= 0 ||
                                interest < 0
                            ) {

                                throw new Error(
                                    "Invalid data in " +
                                    sheetName +
                                    ", row " + (index + 2)
                                );

                            }

                            importedMembers.push({

                                id: crypto.randomUUID(),

                                name: String(name).trim(),

                                date: formatExcelDate(row["Date"]),

                                amountTaken: amount,

                                interest: interest,

                                totalAmount: amount + interest,

                                collectedAmount: 0,

                                remainingAmount: amount + interest,

                                category: category,

                                financialYear: currentYear,

                                payments: []

                            });

                        });

                    });

                    if (importedMembers.length === 0) {
                        throw new Error("No member records found in Excel.");
                    }

                    const bigCount = importedMembers.filter(
                        m => m.category === "Big Amount"
                    ).length;

                    const villageCount = importedMembers.filter(
                        m => m.category === "Village Amount"
                    ).length;

                    if (bigCount === 0 || villageCount === 0) {

                        throw new Error(
                            "Both Big Amount and Village Amount sheets must contain members."
                        );

                    }

                    const replace = confirm(
                        "Excel Import Summary\n\n" +
                        "Financial Year: " + currentYear + "\n" +
                        "Big Amount: " + bigCount + " members\n" +
                        "Village Amount: " + villageCount + " members\n" +
                        "Total Members: " + importedMembers.length +
                        "\n\nOK = Replace existing records."
                    );

                    if (!replace) return;

                    savePendingMembers(importedMembers, currentYear);

                    renderPendingDashboard();

                    renderFinancialSummary();

                    setText(
                        "importMessage",
                        importedMembers.length +
                        " members imported successfully for " +
                        currentYear + "."
                    );

                }
                catch (error) {

                    alert("Excel import failed: " + error.message);

                    console.error(error);

                }
                finally {

                    excelInput.value = "";

                }

            };

            reader.onerror = function () {

                alert("Unable to read Excel file.");

                excelInput.value = "";

            };

            reader.readAsArrayBuffer(file);

        });

    }

    // =====================================
    // PENDING COLLECTION CALCULATIONS
    // =====================================

    function calculate(members) {

        return members.reduce((result, member) => {

            const principal = Number(member.amountTaken || 0);

            const interest = Number(member.interest || 0);

            const total = Number(
                member.totalAmount || principal + interest
            );

            const collected = Number(member.collectedAmount || 0);

            const remaining = Math.max(0, total - collected);

            result.principal += principal;
            result.interest += interest;
            result.total += total;
            result.collected += collected;
            result.remaining += remaining;

            return result;

        }, {
            principal: 0,
            interest: 0,
            total: 0,
            collected: 0,
            remaining: 0
        });

    }

    // =====================================
    // RENDER PENDING COLLECTION TABLE
    // =====================================

    function renderTable(members, tableId) {

        const tbody = document.getElementById(tableId);

        if (!tbody) return;

        tbody.innerHTML = "";

        members.forEach(member => {

            const total = Number(
                member.totalAmount ||
                Number(member.amountTaken || 0) +
                Number(member.interest || 0)
            );

            const collected = Number(member.collectedAmount || 0);

            const remaining = Math.max(0, total - collected);

            member.totalAmount = total;
            member.collectedAmount = collected;
            member.remainingAmount = remaining;

            let status = "Pending";
            let statusClass = "status-pending";

            if (remaining <= 0) {

                status = "Paid";
                statusClass = "status-paid";

            }
            else if (collected > 0) {

                status = "Partial";
                statusClass = "status-partial";

            }

            const tr = document.createElement("tr");

            tr.classList.add("clickable-payment-row");

            tr.dataset.memberId = member.id;
            tr.dataset.action = "history";
            tr.title = "Click to view payment history";

            const values = [
                member.date,
                member.name,
                formatAmount(member.amountTaken),
                formatAmount(member.interest),
                formatAmount(total),
                formatAmount(collected),
                formatAmount(remaining)
            ];

            values.forEach(value => {

                const td = document.createElement("td");

                td.textContent = value;

                tr.appendChild(td);

            });

            const statusTd = document.createElement("td");

            const badge = document.createElement("span");

            badge.className = "payment-status " + statusClass;

            badge.textContent = status;

            statusTd.appendChild(badge);

            tr.appendChild(statusTd);

            const actionTd = document.createElement("td");

            const button = document.createElement("button");

            button.type = "button";
            button.className = "payment-btn";

            button.textContent =
                remaining <= 0 ? "Paid" : "Record Payment";

            button.disabled = remaining <= 0;

            button.dataset.memberId = member.id;
            button.dataset.action = "payment";

            actionTd.appendChild(button);

            tr.appendChild(actionTd);

            tbody.appendChild(tr);

        });

    }

    // =====================================
    // PAYMENT MODAL
    // =====================================

    const paymentModal = document.getElementById("paymentModal");
    const paymentForm = document.getElementById("paymentForm");
    const paymentDate = document.getElementById("paymentDate");
    const paymentAmount = document.getElementById("paymentAmount");
    const paymentMemberId = document.getElementById("paymentMemberId");

    function getTodayDate() {

        const today = new Date();

        const year = today.getFullYear();

        const month = String(today.getMonth() + 1).padStart(2, "0");

        const day = String(today.getDate()).padStart(2, "0");

        return `${year}-${month}-${day}`;

    }

    function lockDashboardScroll() {
        document.body.style.overflow = "hidden";
    }

    function unlockDashboardScroll() {
        document.body.style.overflow = "";
    }

    function openPaymentModal(memberId) {

        const members = getCurrentPendingMembers();

        const member = members.find(
            m => String(m.id) === String(memberId)
        );

        if (!member) {
            alert("Member not found.");
            return;
        }

        const total = Number(
            member.totalAmount ||
            Number(member.amountTaken || 0) +
            Number(member.interest || 0)
        );

        const collected = Number(member.collectedAmount || 0);

        const remaining = Math.max(0, total - collected);

        if (remaining <= 0) {
            alert("This member has already completed payment.");
            return;
        }

        paymentMemberId.value = member.id;

        setText("paymentMemberName", member.name);
        setText("paymentTotal", formatAmount(total));
        setText("paymentCollected", formatAmount(collected));
        setText("paymentRemaining", formatAmount(remaining));

        paymentDate.value = getTodayDate();

        paymentAmount.value = "";
        paymentAmount.max = remaining;

        const note = document.getElementById("paymentNote");

        if (note) note.value = "";

        paymentModal.hidden = false;

        lockDashboardScroll();

    }

    function closePaymentModal() {

        if (!paymentModal || !paymentForm) return;

        paymentModal.hidden = true;

        paymentForm.reset();

        unlockDashboardScroll();

    }

    // =====================================
    // PAYMENT HISTORY
    // =====================================

    const historyModal = document.getElementById("historyModal");

    function openPaymentHistory(memberId) {

        const members = getCurrentPendingMembers();

        const member = members.find(
            m => String(m.id) === String(memberId)
        );

        if (!member) {
            alert("Member not found.");
            return;
        }

        const payments = Array.isArray(member.payments)
            ? member.payments
            : [];

        const total = Number(
            member.totalAmount ||
            Number(member.amountTaken || 0) +
            Number(member.interest || 0)
        );

        const collected = Number(member.collectedAmount || 0);

        const remaining = Math.max(0, total - collected);

        setText("historyMemberName", member.name);
        setText("historyTotal", formatAmount(total));
        setText("historyCollected", formatAmount(collected));
        setText("historyRemaining", formatAmount(remaining));
        setText("historyPaymentCount", payments.length);

        const tbody = document.getElementById("historyTableBody");

        if (!tbody) return;

        tbody.innerHTML = "";

        if (payments.length === 0) {

            const tr = document.createElement("tr");

            const td = document.createElement("td");

            td.colSpan = 4;

            td.textContent = "No payment records found.";

            tr.appendChild(td);

            tbody.appendChild(tr);

        }
        else {

            payments.forEach(payment => {

                const tr = document.createElement("tr");

                const dateTd = document.createElement("td");
                const amountTd = document.createElement("td");
                const modeTd = document.createElement("td");
                const remarksTd = document.createElement("td");

                const dateParts = String(payment.date || "").split("-");

                dateTd.textContent =
                    dateParts.length === 3
                        ? `${dateParts[2]}/${dateParts[1]}/${dateParts[0]}`
                        : payment.date || "-";

                amountTd.textContent = formatAmount(payment.amount);

                modeTd.textContent = payment.paymentMode || "-";

                remarksTd.textContent = payment.remarks || "-";

                tr.appendChild(dateTd);
                tr.appendChild(amountTd);
                tr.appendChild(modeTd);
                tr.appendChild(remarksTd);

                tbody.appendChild(tr);

            });

        }

        historyModal.hidden = false;

        lockDashboardScroll();

    }

    // =====================================
    // TABLE CLICK EVENTS
    // =====================================

    document.addEventListener("click", function (event) {

        if (event.target.closest("button")) return;

        const row = event.target.closest(
            'tr[data-action="history"]'
        );

        if (!row) return;

        openPaymentHistory(row.dataset.memberId);

    });

    document.addEventListener("click", function (event) {

        const button = event.target.closest(
            '[data-action="payment"]'
        );

        if (!button) return;

        openPaymentModal(button.dataset.memberId);

    });

    // =====================================
    // MODAL CLOSE EVENTS
    // =====================================

    const closeHistoryButton =
        document.getElementById("closeHistoryModal");

    if (closeHistoryButton) {

        closeHistoryButton.addEventListener("click", function () {

            historyModal.hidden = true;

            unlockDashboardScroll();

        });

    }

    const closePaymentButton =
        document.getElementById("closePaymentModal");

    if (closePaymentButton) {
        closePaymentButton.addEventListener("click", closePaymentModal);
    }

    const cancelPaymentButton =
        document.getElementById("cancelPayment");

    if (cancelPaymentButton) {
        cancelPaymentButton.addEventListener("click", closePaymentModal);
    }

    // =====================================
    // SAVE PAYMENT
    // =====================================

    if (paymentForm) {

        paymentForm.addEventListener("submit", function (event) {

            event.preventDefault();

            const members = getCurrentPendingMembers();

            const member = members.find(
                m => String(m.id) === String(paymentMemberId.value)
            );

            if (!member) {
                alert("Member not found.");
                return;
            }

            const amount = Number(paymentAmount.value);

            const total = Number(
                member.totalAmount ||
                Number(member.amountTaken || 0) +
                Number(member.interest || 0)
            );

            const collected = Number(member.collectedAmount || 0);

            const remaining = Math.max(0, total - collected);

            if (!paymentDate.value) {
                alert("Please select payment date.");
                return;
            }

            if (!Number.isFinite(amount) || amount <= 0) {
                alert("Enter a valid payment amount.");
                return;
            }

            if (amount > remaining) {

                alert(
                    "Payment cannot exceed remaining amount of " +
                    formatAmount(remaining)
                );

                return;

            }

            if (!Array.isArray(member.payments)) {
                member.payments = [];
            }

            member.payments.push({

                id: crypto.randomUUID(),

                date: paymentDate.value,

                amount: amount,

                paymentMode:
                    document.getElementById("paymentMode")?.value || "",

                remarks:
                    document.getElementById("paymentNote")?.value.trim() || ""

            });

            member.totalAmount = total;

            member.collectedAmount = collected + amount;

            member.remainingAmount = Math.max(
                0,
                total - member.collectedAmount
            );

            // Save only in the currently selected year
            savePendingMembers(members, currentYear);

            renderPendingDashboard();

            renderFinancialSummary();

            closePaymentModal();

            setText(
                "importMessage",
                "Payment saved successfully for " + member.name + "."
            );

        });

    }

    // =====================================
    // PENDING COLLECTION DASHBOARD
    // =====================================

    function renderPendingDashboard() {

        const members = getCurrentPendingMembers();

        const bigMembers = members.filter(
            m => m.category === "Big Amount"
        );

        const villageMembers = members.filter(
            m => m.category === "Village Amount"
        );

        const big = calculate(bigMembers);

        const village = calculate(villageMembers);

        const overall = calculate(members);

        renderTable(bigMembers, "bigAmountTableBody");

        renderTable(villageMembers, "villageAmountTableBody");

        setText("pendingMemberCount", members.length);

        document.querySelector(".summary-grid .card-heading span").textContent =
            (currentYear - 1) + " Shared Amount Collection";

        document.getElementById("bigAmountTotal").previousElementSibling
            .querySelector("p").textContent =
            bigMembers.length + " members · Individual outstanding records";

        document.getElementById("villageAmountTotal").previousElementSibling
            .querySelector("p").textContent =
            villageMembers.length + " members · Individual outstanding records";

        setText("pendingPrincipal", formatAmount(overall.principal));
        setText("pendingInterest", formatAmount(overall.interest));
        setText("pendingTotal", formatAmount(overall.remaining));

        setText("bigAmountTotal", formatAmount(big.remaining));

        setText("villageAmountTotal", formatAmount(village.remaining));

        setText("dashboardPendingMembers", members.length);

        setText(
            "dashboardPendingPayable",
            formatAmount(overall.total)
        );

        setText(
            "dashboardCollectedTotal",
            formatAmount(overall.collected)
        );

        setText(
            "dashboardPendingTotal",
            formatAmount(overall.remaining)
        );

        const percentage = overall.total > 0
            ? Math.min(100, overall.collected / overall.total * 100)
            : 0;

        setProgress("dashboardPendingProgress", percentage);

        setText(
            "dashboardPendingPercentage",
            percentage.toFixed(1) + "% collected"
        );

       

    }

    // =====================================
    // FINANCIAL SUMMARY
    // =====================================

    function renderFinancialSummary() {

        const membership = getMembershipData();

        const members = Array.isArray(membership?.members)
            ? membership.members
            : [];

        const membershipCollected = members.reduce(
            (total, member) => {

                const payments = Array.isArray(member.payments)
                    ? member.payments
                    : [];

                return total + payments.reduce(
                    (sum, payment) =>
                        sum + Number(payment.amount || 0),
                    0
                );

            }, 0
        );

        const donations = getDonations();

        const donationTotal = donations.reduce(
            (total, item) =>
                total + Number(item.amount || 0),
            0
        );

        const pendingMembers = getCurrentPendingMembers();

        const previousCollections = pendingMembers.reduce(
            (total, member) => {

                const payments = Array.isArray(member.payments)
                    ? member.payments
                    : [];

                const collected = payments.length > 0
                    ? payments.reduce(
                        (sum, payment) =>
                            sum + Number(payment.amount || 0),
                        0
                    )
                    : Number(member.collectedAmount || 0);

                return total + collected;

            }, 0
        );

        const expenses = getExpenses();

        const expenseTotal = expenses.reduce(
            (total, item) =>
                total + Number(item.amount || 0),
            0
        );

        const totalReceived =
            membershipCollected +
            donationTotal +
            previousCollections;

        const availableBalance = totalReceived - expenseTotal;

        const expensePercentage = totalReceived > 0
            ? expenseTotal / totalReceived * 100
            : 0;

        setProgress("dashboardExpenseProgress", expensePercentage);

        setText(
            "dashboardExpensePercentage",
            expensePercentage.toFixed(1) + "% spent"
        );

        setText("summaryMembership", currency(membershipCollected));

        setText("dashboardTotalDonations", currency(donationTotal));

        setText("dashboardTotalExpenses", currency(expenseTotal));


        setText("summaryDonations", currency(donationTotal));



        setText(
            "summaryPreviousCollections",
            currency(previousCollections)
        );

        setText("summaryTotalReceived", currency(totalReceived));

        setText("summaryTotalExpenses", currency(expenseTotal));

        setText("summaryAvailableBalance", currency(availableBalance));

    }

    // =====================================
    // REFRESH ALL DASHBOARDS
    // =====================================

    function renderAllDashboards() {

        refreshSelectedYear();

        updateYearLabels();

        renderMembershipDashboard();

        renderPendingDashboard();

        renderFinancialSummary();

    }

    // =====================================
    // INITIAL LOAD
    // =====================================

    populateFinancialYears();

    renderAllDashboards();

    // Refresh when returning to dashboard
    window.addEventListener("pageshow", function () {

        refreshSelectedYear();

        populateFinancialYears();

        renderAllDashboards();

    });

    // Refresh when another tab changes localStorage
    window.addEventListener("storage", function () {

        refreshSelectedYear();

        populateFinancialYears();

        renderAllDashboards();

    });

});
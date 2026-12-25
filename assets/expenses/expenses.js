const YEAR = getSelectedYear();
const EXPENSE_STORAGE_KEY = getYearKey(YEAR, "expenses");

document.querySelectorAll("title, p").forEach(el => {
    if (!el.children.length) el.textContent = el.textContent.replace("2027", YEAR);
});

let expenseData = JSON.parse(
    localStorage.getItem(EXPENSE_STORAGE_KEY)
) || [];

// Save Data
function saveExpenseData() {
    localStorage.setItem(
        EXPENSE_STORAGE_KEY,
        JSON.stringify(expenseData)
    );
}

// Currency Format
function formatCurrency(amount) {
    return "₹ " + Number(amount || 0).toLocaleString(
        "en-IN",
        {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2
        }
    );
}

// Calculate Summary
function renderExpenseSummary() {

    const totalExpenses = expenseData.reduce(
        (total, expense) =>
            total + Number(expense.amount || 0),
        0
    );

    const cashExpenses = expenseData
        .filter(expense => expense.mode === "Cash")
        .reduce((total, expense) =>
            total + Number(expense.amount || 0), 0);

    const upiExpenses = expenseData
        .filter(expense => expense.mode === "UPI")
        .reduce((total, expense) =>
            total + Number(expense.amount || 0), 0);

    document.getElementById("totalExpenses").textContent =
        formatCurrency(totalExpenses);

    document.getElementById("totalTransactions").textContent =
        expenseData.length;

    document.getElementById("cashExpenses").textContent =
        formatCurrency(cashExpenses);

    document.getElementById("upiExpenses").textContent =
        formatCurrency(upiExpenses);
}

// Automatic Filters
function getFilteredExpenses() {

    const search = document.getElementById("searchExpense")
        .value.trim().toLowerCase();

    const category = document.getElementById("filterCategory").value;

    const mode = document.getElementById("filterMode").value;

    const date = document.getElementById("filterDate").value;

    return expenseData.filter(expense => {

        const matchesSearch =
            (expense.name || "").toLowerCase().includes(search) ||
            (expense.paidTo || "").toLowerCase().includes(search) ||
            (expense.description || "").toLowerCase().includes(search);

        const matchesCategory =
            !category || expense.category === category;

        const matchesMode =
            !mode || expense.mode === mode;

        const matchesDate =
            !date || expense.date === date;

        return matchesSearch &&
            matchesCategory &&
            matchesMode &&
            matchesDate;
    });
}

// Display Expenses
function renderExpenses() {

    const tbody = document.getElementById("expenseTableBody");

    tbody.innerHTML = "";

    const filteredExpenses = getFilteredExpenses();

    if (filteredExpenses.length === 0) {

        const message = expenseData.length === 0
            ? "No expenses recorded yet."
            : "No matching expenses found.";

        tbody.innerHTML = `
            <tr>
                <td colspan="8"
                    style="text-align:center;padding:25px;">
                    ${message}
                </td>
            </tr>
        `;

        return;
    }

    filteredExpenses.forEach(expense => {

        const row = document.createElement("tr");

        const values = [
            expense.name,
            expense.category || "-",
            formatCurrency(expense.amount),
            expense.date,
            expense.mode,
            expense.paidTo || "-",
            "-"
        ];

        values.forEach(value => {

            const cell = document.createElement("td");

            cell.textContent = value;

            row.appendChild(cell);
        });

        // Action Buttons
        const actionCell = document.createElement("td");

        const editButton = document.createElement("button");

        editButton.type = "button";
        editButton.textContent = "Edit";
        editButton.className = "edit-btn";

        editButton.addEventListener("click", () => {
            editExpense(expense.id);
        });

        const deleteButton = document.createElement("button");

        deleteButton.type = "button";
        deleteButton.textContent = "Delete";
        deleteButton.className = "delete-btn";

        deleteButton.addEventListener("click", () => {
            deleteExpense(expense.id);
        });

        actionCell.appendChild(editButton);
        actionCell.appendChild(deleteButton);

        row.appendChild(actionCell);

        tbody.appendChild(row);
    });
}

// Add / Edit Expense
document.getElementById("expenseForm")
    .addEventListener("submit", function (event) {

        event.preventDefault();

        const editId = document.getElementById("editExpenseId").value;

        const name = document.getElementById("expenseName")
            .value.trim();

        const category = document.getElementById("expenseCategory")
            .value;

        const amount = Number(
            document.getElementById("expenseAmount").value
        );

        const date = document.getElementById("expenseDate").value;

        const mode = document.getElementById("expenseMode").value;

        const paidTo = document.getElementById("paidTo")
            .value.trim();

        const description = document.getElementById("expenseDescription")
            .value.trim();

        if (!name || !date || !mode ||
            !Number.isFinite(amount) || amount <= 0) {

            alert("Please enter valid expense details.");
            return;
        }

        if (editId) {

            const expense = expenseData.find(
                item => String(item.id) === editId
            );

            if (!expense) {
                alert("Expense not found.");
                return;
            }

            expense.name = name;
            expense.category = category;
            expense.amount = amount;
            expense.date = date;
            expense.mode = mode;
            expense.paidTo = paidTo;
            expense.description = description;

            alert("Expense updated successfully!");

        } else {

            const newExpense = {
                id: Date.now(),
                name,
                category,
                amount,
                date,
                mode,
                paidTo,
                description
            };

            expenseData.push(newExpense);

            alert("Expense saved successfully!");
        }

        saveExpenseData();

        renderExpenses();
        renderExpenseSummary();

        this.reset();

        document.getElementById("editExpenseId").value = "";

        document.getElementById("saveExpenseBtn").textContent =
            "Save Expense";
    });

// Edit Expense
function editExpense(id) {

    const expense = expenseData.find(
        item => item.id === id
    );

    if (!expense) return;

    document.getElementById("editExpenseId").value = expense.id;

    document.getElementById("expenseName").value = expense.name;

    document.getElementById("expenseCategory").value =
        expense.category || "";

    document.getElementById("expenseAmount").value =
        expense.amount;

    document.getElementById("expenseDate").value =
        expense.date;

    document.getElementById("expenseMode").value =
        expense.mode;

    document.getElementById("paidTo").value =
        expense.paidTo || "";

    document.getElementById("expenseDescription").value =
        expense.description || "";

    document.getElementById("saveExpenseBtn").textContent =
        "Update Expense";

    document.getElementById("expenseForm").scrollIntoView({
        behavior: "smooth",
        block: "start"
    });
}

// Delete Expense
function deleteExpense(id) {

    const expense = expenseData.find(
        item => item.id === id
    );

    if (!expense) return;

    const confirmDelete = confirm(
        `Are you sure you want to delete "${expense.name}"?`
    );

    if (!confirmDelete) return;

    expenseData = expenseData.filter(
        item => item.id !== id
    );

    saveExpenseData();

    renderExpenses();
    renderExpenseSummary();

    alert("Expense deleted successfully!");
}

// Clear Form
document.getElementById("resetExpenseBtn")
    .addEventListener("click", function () {

        document.getElementById("editExpenseId").value = "";

        document.getElementById("saveExpenseBtn").textContent =
            "Save Expense";
    });

// Automatic Filter Events
document.getElementById("searchExpense")
    .addEventListener("input", renderExpenses);

document.getElementById("filterCategory")
    .addEventListener("change", renderExpenses);

document.getElementById("filterMode")
    .addEventListener("change", renderExpenses);

document.getElementById("filterDate")
    .addEventListener("change", renderExpenses);

// Initial Display
renderExpenses();
renderExpenseSummary();


// Export Expenses to Excel

document.getElementById("exportExpensesBtn")
    .addEventListener("click", function () {

        if (expenseData.length === 0) {
            alert("No expenses available to export.");
            return;
        }

        const exportData = expenseData.map(expense => ({
            "Expense Name": expense.name,
            "Category": expense.category || "-",
            "Amount": Number(expense.amount),
            "Date": expense.date,
            "Payment Mode": expense.mode,
            "Paid To": expense.paidTo || "-",
            "Description": expense.description || "-"
        }));

        const worksheet = XLSX.utils.json_to_sheet(exportData);

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Expenses"
        );

        XLSX.writeFile(
            workbook,
            `Sri_Vidya_Gnapathi_${YEAR}_Expenses.xlsx`
        );
    });
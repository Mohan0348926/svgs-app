// =============================================
// FINANCIAL YEAR STORAGE MANAGEMENT
// =============================================

const DEFAULT_FINANCIAL_YEAR = 2027;
const SELECTED_YEAR_KEY = "vinayaka_selected_financial_year";
const LEGACY_STORAGE_KEY = "vinayaka_chavithi_data";

// Get selected financial year
function getSelectedYear() {
    const year = Number(localStorage.getItem(SELECTED_YEAR_KEY));

    return Number.isInteger(year) && year >= DEFAULT_FINANCIAL_YEAR
        ? year
        : DEFAULT_FINANCIAL_YEAR;
}

// Set selected financial year
function setSelectedYear(year) {
    localStorage.setItem(SELECTED_YEAR_KEY, String(year));
}

// Generate year-specific key
function getYearKey(year, module) {
    return `vinayaka_${year}_${module}`;
}

// Read year-specific data
function getYearData(year, module, defaultValue = null) {
    const key = getYearKey(year, module);
    const storedData = localStorage.getItem(key);

    if (storedData !== null) {
        try {
            return JSON.parse(storedData);
        } catch (error) {
            console.error("Invalid storage data:", key, error);
            return defaultValue;
        }
    }

    return defaultValue;
}

// Save year-specific data
function setYearData(year, module, data) {
    localStorage.setItem(
        getYearKey(year, module),
        JSON.stringify(data)
    );
}

// Get all available financial years
function getAvailableYears() {
    const years = new Set([DEFAULT_FINANCIAL_YEAR]);

    for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);

        const match = key.match(
            /^vinayaka_(\d+)_(membership|donations|expenses|pending_collections|loans|settlement|handover)$/
        );

        if (match) {
            years.add(Number(match[1]));
        }
    }

    return [...years].sort((a, b) => a - b);
}

// =============================================
// PENDING COLLECTIONS
// =============================================

function getPendingMembers(year = getSelectedYear()) {
    const pending = getYearData(year, "pending_collections", null);

    if (pending !== null) {
        return Array.isArray(pending) ? pending : [];
    }

    // Backward compatibility for existing 2027 data
    if (year === 2027) {
        try {
            const oldData = JSON.parse(
                localStorage.getItem(LEGACY_STORAGE_KEY) || "{}"
            );

            return Array.isArray(oldData.pendingMembers)
                ? oldData.pendingMembers
                : [];
        } catch (error) {
            console.error("Unable to read old pending collections:", error);
        }
    }

    return [];
}

function savePendingMembers(members, year = getSelectedYear()) {
    setYearData(year, "pending_collections", members);

    // Keep legacy 2027 storage synchronized for existing pages
    if (year === 2027) {
        const oldData = getAppData();
        oldData.pendingMembers = members;
        saveAppData(oldData);
    }
}

// =============================================
// LEGACY 2027 DATA SUPPORT
// =============================================

function getAppData() {
    try {
        return JSON.parse(
            localStorage.getItem(LEGACY_STORAGE_KEY) || "{}"
        );
    } catch (error) {
        return {};
    }
}

function saveAppData(data) {
    localStorage.setItem(
        LEGACY_STORAGE_KEY,
        JSON.stringify(data)
    );
}

// =============================================
// DASHBOARD SUMMARY HELPERS
// =============================================

function updateDashboardDonations() {
    const year = getSelectedYear();
    const donations = getYearData(year, "donations", []);

    const total = donations.reduce((sum, item) => {
        return sum + Number(item.amount || 0);
    }, 0);

    const element = document.getElementById("dashboardDonations");

    if (element) {
        element.textContent = total.toLocaleString("en-IN");
    }
}

function updateDashboardExpenses() {
    const year = getSelectedYear();
    const expenses = getYearData(year, "expenses", []);

    const total = expenses.reduce((sum, item) => {
        return sum + Number(item.amount || 0);
    }, 0);

    const element = document.getElementById("dashboardExpenses");

    if (element) {
        element.textContent = total.toLocaleString("en-IN");
    }
}

document.addEventListener("DOMContentLoaded", function () {
    updateDashboardDonations();
    updateDashboardExpenses();
});
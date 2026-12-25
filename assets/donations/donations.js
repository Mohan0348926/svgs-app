const YEAR = getSelectedYear();
const STORAGE_KEY = getYearKey(YEAR, "donations");

document.querySelectorAll("title, p").forEach(el => {
    if (!el.children.length) el.textContent = el.textContent.replace("2027", YEAR);
});

let donations = JSON.parse(
    localStorage.getItem(STORAGE_KEY) || "[]"
);

// Save data
function saveDonations() {
    localStorage.setItem(
        STORAGE_KEY,
        JSON.stringify(donations)
    );
}

// Currency formatting
function formatCurrency(amount) {
    return "₹" + Number(amount || 0).toLocaleString("en-IN", {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2
    });
}





// Update Donation Summary Cards

function renderDonationSummary() {

    const totalDonations = donations.reduce(
        (total, item) => total + Number(item.amount || 0),
        0
    );

    const totalDonors = new Set(
        donations.map(item =>
            item.donorName.trim().toLowerCase()
        )
    ).size;

    const cashDonations = donations
        .filter(item => item.mode === "Cash")
        .reduce((total, item) => total + Number(item.amount || 0), 0);

    const digitalDonations = donations
        .filter(item =>
            item.mode === "UPI" ||
            item.mode === "Bank Transfer"
        )
        .reduce((total, item) => total + Number(item.amount || 0), 0);

    document.getElementById("totalDonations").textContent =
        formatCurrency(totalDonations);

    document.getElementById("totalDonors").textContent =
        totalDonors;

    document.getElementById("cashDonations").textContent =
        formatCurrency(cashDonations);

    document.getElementById("digitalDonations").textContent =
        formatCurrency(digitalDonations);
}


// Elements
const donationModal = document.getElementById("donationModal");
const donationForm = document.getElementById("donationForm");

const addDonationBtn = document.getElementById("addDonationBtn");
const closeDonationModal = document.getElementById("closeDonationModal");

// Open modal
addDonationBtn.addEventListener("click", function () {

    donationForm.reset();

    document.getElementById("donationId").value = "";

    document.getElementById("donationModalTitle").textContent =
        "Add Donation";

    donationModal.hidden = false;

});

// Close modal
closeDonationModal.addEventListener("click", function () {
    donationModal.hidden = true;
});

// Close by clicking outside
donationModal.addEventListener("click", function (event) {

    if (event.target === donationModal) {
        donationModal.hidden = true;
    }

});

// Save donation

donationForm.addEventListener("submit", function (event) {

    event.preventDefault();

    const donorName =
        document.getElementById("donorName").value.trim();

    const amount =
        Number(document.getElementById("donationAmount").value);

    const date =
        document.getElementById("donationDate").value;

    const mode =
        document.getElementById("donationMode").value;

    const purpose =
        document.getElementById("donationPurpose").value.trim();

    const remarks =
        document.getElementById("donationRemarks").value.trim();

    const donationId =
        document.getElementById("donationId").value;

    if (
        !donorName ||
        !date ||
        !purpose ||
        !Number.isFinite(amount) ||
        amount <= 0
    ) {
        alert("Please enter valid donation details.");
        return;
    }

    if (donationId) {

        // Update existing donation

        const existingDonation = donations.find(
            item => item.id === Number(donationId)
        );

        if (!existingDonation) {
            alert("Donation record not found.");
            return;
        }

        existingDonation.donorName = donorName;
        existingDonation.amount = amount;
        existingDonation.date = date;
        existingDonation.mode = mode;
        existingDonation.purpose = purpose;
        existingDonation.remarks = remarks;

    } else {

        // Add new donation

        donations.push({
            id: Date.now(),
            donorName: donorName,
            amount: amount,
            date: date,
            mode: mode,
            purpose: purpose,
            remarks: remarks
        });

    }

    saveDonations();

    donationForm.reset();

    document.getElementById("donationId").value = "";

    donationModal.hidden = true;

    renderDonations();

    alert(
        donationId
            ? "Donation updated successfully!"
            : "Donation saved successfully!"
    );

});


// Render donation table

function renderDonations() {

    renderDonationSummary();

    const tbody = document.getElementById("donationTableBody");

    tbody.innerHTML = "";

    const searchName =
        document.getElementById("searchDonor").value
            .trim().toLowerCase();

    const paymentMode =
        document.getElementById("filterPaymentMode").value;

    const purpose =
        document.getElementById("filterPurpose").value
            .trim().toLowerCase();

    const selectedDate =
        document.getElementById("filterDonationDate").value;

    const filteredDonations = donations.filter(donation => {

        const matchesName =
            donation.donorName.toLowerCase().includes(searchName);

        const matchesMode =
            !paymentMode || donation.mode === paymentMode;

        const matchesPurpose =
            donation.purpose.toLowerCase().includes(purpose);

        const matchesDate =
            !selectedDate || donation.date === selectedDate;

        return matchesName &&
            matchesMode &&
            matchesPurpose &&
            matchesDate;

    });

    if (filteredDonations.length === 0) {

        tbody.innerHTML = `
            <tr>
                <td colspan="6" style="text-align:center;padding:25px;">
                    No matching donations found.
                </td>
            </tr>
        `;

        return;
    }

    filteredDonations.forEach(donation => {

        const row = document.createElement("tr");

        const formattedDate = new Date(
            donation.date + "T00:00:00"
        ).toLocaleDateString("en-IN");

        row.innerHTML = `
            <td>${escapeHTML(donation.donorName)}</td>
            <td>${formatCurrency(donation.amount)}</td>
            <td>${formattedDate}</td>
            <td>${escapeHTML(donation.mode)}</td>
            <td>${escapeHTML(donation.purpose)}</td>
            <td>
                <button class="edit-btn"
                    onclick="editDonation(${donation.id})">
                    Edit
                </button>

                <button class="delete-btn"
                    onclick="deleteDonation(${donation.id})">
                    Delete
                </button>
            </td>
        `;

        tbody.appendChild(row);

    });
}


// Prevent HTML injection
function escapeHTML(value) {
    return String(value ?? "").replace(/[&<>"']/g, function (char) {
        return {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[char];
    });
}





// Automatic Donation Filters

document.getElementById("searchDonor")
    .addEventListener("input", renderDonations);

document.getElementById("filterPaymentMode")
    .addEventListener("change", renderDonations);

document.getElementById("filterPurpose")
    .addEventListener("input", renderDonations);

document.getElementById("filterDonationDate")
    .addEventListener("change", renderDonations);

// Clear All Filters

document.getElementById("clearDonationFilters")
    .addEventListener("click", function () {

        document.getElementById("searchDonor").value = "";
        document.getElementById("filterPaymentMode").value = "";
        document.getElementById("filterPurpose").value = "";
        document.getElementById("filterDonationDate").value = "";

        renderDonations();

    });

// Initial rendering
renderDonations();





// Edit Donation

function editDonation(donationId) {

    const donation = donations.find(
        item => item.id === donationId
    );

    if (!donation) return;

    document.getElementById("donationId").value =
        donation.id;

    document.getElementById("donorName").value =
        donation.donorName;

    document.getElementById("donationAmount").value =
        donation.amount;

    document.getElementById("donationDate").value =
        donation.date;

    document.getElementById("donationMode").value =
        donation.mode;

    document.getElementById("donationPurpose").value =
        donation.purpose;

    document.getElementById("donationRemarks").value =
        donation.remarks || "";

    document.getElementById("donationModalTitle").textContent =
        "Edit Donation";

    donationModal.hidden = false;
}



// Delete Donation

function deleteDonation(donationId) {

    const donation = donations.find(
        item => item.id === donationId
    );

    if (!donation) return;

    const confirmDelete = confirm(
        `Are you sure you want to delete the donation of ${donation.donorName}?`
    );

    if (!confirmDelete) return;

    donations = donations.filter(
        item => item.id !== donationId
    );

    saveDonations();

    renderDonations();

    alert("Donation deleted successfully!");
}


// Export Donations to Excel

document.getElementById("exportDonationsBtn")
    .addEventListener("click", function () {

        if (donations.length === 0) {
            alert("No donations available to export.");
            return;
        }

        const exportData = donations.map(donation => ({

            "Donor Name": donation.donorName,
            "Amount": Number(donation.amount),
            "Date": donation.date,
            "Payment Mode": donation.mode,
            "Donation Purpose": donation.purpose,
            "Remarks": donation.remarks || "-"

        }));

        const worksheet =
            XLSX.utils.json_to_sheet(exportData);

        const workbook = XLSX.utils.book_new();

        XLSX.utils.book_append_sheet(
            workbook,
            worksheet,
            "Donations"
        );

        XLSX.writeFile(
            workbook,
            `Sri_Vidya_Gnapathi_${YEAR}_Donations.xlsx`
        );

    });
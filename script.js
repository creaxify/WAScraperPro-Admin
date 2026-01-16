// Admin Dashboard Script

// GOOGLE SHEET CONNECTION: This URL connects to a Google Apps Script Web App which acts as an API gateway to a Google Sheet database.
const API_URL = "https://script.google.com/macros/s/AKfycby7kEMhwWJOcrZZkuQaERTJ2_fdOXC6kP6Z9rjq-VyBzz9ZIlPDWRoJSV9gMvp0GTHkuQ/exec";

// Toggle Tabs
const tabs = document.querySelectorAll('.sidebar li');
const contents = document.querySelectorAll('.tab-content');

tabs.forEach(tab => {
    tab.addEventListener('click', () => {
        tabs.forEach(t => t.classList.remove('active'));
        contents.forEach(c => c.classList.remove('active'));

        tab.classList.add('active');
        const target = tab.getAttribute('data-tab');
        document.getElementById(`tab-${target}`).classList.add('active');

        if (target === 'users') fetchUsers();
        if (target === 'dashboard') fetchStats();
        if (target === 'release') fetchHistory();
    });
});

// Elements
const statTotal = document.getElementById('stat-total');
const statToday = document.getElementById('stat-today');
const usersTableBody = document.getElementById('users-body');
const phoneInput = document.getElementById('phone-input');
const genBtn = document.getElementById('gen-btn');
const keyOutput = document.getElementById('key-output');
const menuToggle = document.getElementById('menu-toggle');
const sidebar = document.querySelector('.sidebar');

if (menuToggle) {
    menuToggle.addEventListener('click', () => {
        sidebar.classList.toggle('open');
    });
}

// Close sidebar when clicking outside on mobile
document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768 &&
        !sidebar.contains(e.target) &&
        !menuToggle.contains(e.target) &&
        sidebar.classList.contains('open')) {
        sidebar.classList.remove('open');
    }
});
const resultArea = document.getElementById('result-area');
const copyBtn = document.getElementById('copy-btn');
const refreshBtn = document.getElementById('refresh-btn');
const searchInput = document.getElementById('search-input');
const searchBtn = document.getElementById('search-btn');
// Release Elements
const relBtn = document.getElementById('rel-btn');
const relVersion = document.getElementById('rel-version');
const relMsg = document.getElementById('rel-msg');
const relLink = document.getElementById('rel-link');
const releaseBody = document.getElementById('release-body');

// Release Event
if (relBtn) {
    relBtn.addEventListener('click', publishRelease);
}

// Search Event
searchBtn.addEventListener('click', searchUsers);
searchInput.addEventListener('keypress', (e) => {
    if (e.key === 'Enter') searchUsers();
});

// --- Functions --- //

async function fetchStats() {
    statTotal.innerText = "...";
    statToday.innerText = "...";
    try {
        const res = await fetch(`${API_URL}?action=stats`);
        const text = await res.text();

        let data;
        try {
            data = JSON.parse(text);
        } catch (err) {
            console.error("Non-JSON Response:", text);
            statTotal.innerText = "Auth Fail";
            statToday.innerText = "Check Log";
            return;
        }

        if (data.error) {
            console.error("Backend Error:", data);
            if (data.error === "Invalid action") {
                statTotal.innerText = "Update Req";
                statToday.innerText = "Update Req";
                alert("⚠️ ACTION REQUIRED ⚠️\n\nYour Google Script is outdated.\n\n1. Go to Apps Script (Deploy > Manage Deployments).\n2. Click the 'Pencil' icon.\n3. Change Version to 'New Version'.\n4. Click 'Deploy'.\n\nThen refresh this page.");
            } else {
                statTotal.innerText = "Script Err";
                statToday.innerText = "Check Console";
                alert("Backend Error: " + (data.details || data.error));
            }
        } else {
            statTotal.innerText = (data.total !== undefined) ? data.total : "Unknown";
            statToday.innerText = (data.today !== undefined) ? data.today : "Unknown";
        }
    } catch (e) {
        console.error("Fetch failed:", e);
        statTotal.innerText = "Net Err";
        statToday.innerText = "CORS/Net";
        // Attempt to give more info
        if (e.message === "Failed to fetch") {
            alert("Network Error: Could not connect to Google Script.\n\nPossible Causes:\n1. 'Who can access' is NOT set to 'Anyone' in deployment.\n2. Extension permissions missing (Reload Extension).\n3. Adblocker blocking script.google.com.");
        }
    }
}

async function fetchUsers() {
    usersTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center">Loading data...</td></tr>';
    try {
        const res = await fetch(`${API_URL}?action=getAll`);
        const data = await res.json();

        usersTableBody.innerHTML = "";

        if (data.users && data.users.length > 0) {
            data.users.forEach(user => {
                const tr = document.createElement('tr');
                const date = new Date(user.date).toLocaleDateString();
                const expiry = new Date(user.expiry).toLocaleDateString();
                tr.innerHTML = `
                  <td>${user.phone}</td>
                  <td><code style="color:#d633ff">${user.key}</code></td>
                  <td>${date}</td>
                  <td>${expiry}</td>
                  <td><button class="btn-danger" onclick="deleteUser('${user.phone}')">Delete</button></td>
                `;
                usersTableBody.appendChild(tr);
            });
        } else {
            usersTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center">No users found.</td></tr>';
        }
    } catch (e) {
        usersTableBody.innerText = "Error loading users.";
    }
}

async function searchUsers() {
    const query = searchInput.value.trim();
    if (!query) {
        fetchUsers(); // If empty, load all
        return;
    }

    usersTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center">Searching...</td></tr>';
    try {
        const res = await fetch(`${API_URL}?action=search&query=${encodeURIComponent(query)}`);
        const data = await res.json();

        usersTableBody.innerHTML = "";

        if (data.results && data.results.length > 0) {
            data.results.forEach(user => {
                const tr = document.createElement('tr');
                // Backend search returns {phone, key, expiry}, make sure date is handled slightly diff or same
                // Backend 'searchKey' returns {phone, key, expiry}. (No generated Date in response? Let's check Code.gs)
                // Code.gs searchKey returns: phone, key, expiry. It misses 'date'. 
                // We'll show '-' for Created Date if missing.
                const expiry = new Date(user.expiry).toLocaleDateString();

                tr.innerHTML = `
                  <td>${user.phone}</td>
                  <td><code style="color:#d633ff">${user.key}</code></td>
                  <td>-</td> 
                  <td>${expiry}</td>
                  <td><button class="btn-danger" onclick="deleteUser('${user.phone}')">Delete</button></td>
                `;
                usersTableBody.appendChild(tr);
            });
        } else {
            usersTableBody.innerHTML = '<tr><td colspan="5" style="text-align:center">No matches found.</td></tr>';
        }
    } catch (e) {
        console.error(e);
        usersTableBody.innerText = "Search Error.";
    }
}

async function deleteUser(phone) {
    if (!confirm(`Are you sure you want to delete access for ${phone}?`)) return;

    try {
        // Optimistic UI update or simple reload
        const res = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "delete", phone: phone })
        });
        const data = await res.json();

        if (data.success) {
            alert("User deleted.");
            fetchUsers(); // Refresh
        } else {
            alert("Error: " + data.error);
        }
    } catch (e) {
        alert("Delete failed: " + e.message);
    }
}

// Global scope for onclick
window.deleteUser = deleteUser;

async function publishRelease() {
    const version = relVersion.value.trim();
    const message = relMsg.value.trim();
    const link = relLink.value.trim();

    if (!version || !message || !link) {
        alert("Please fill all fields");
        return;
    }

    relBtn.innerText = "Publishing...";
    relBtn.disabled = true;

    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({
                action: "releaseUpdate",
                version: version,
                message: message,
                link: link
            })
        });
        const data = await res.json();

        if (data.success) {
            alert("New Release Published! Users will see the popup shortly.");
            relVersion.value = "";
            relMsg.value = "";
            relLink.value = "";
            fetchHistory(); // Refresh list
        } else {
            alert("Error: " + (data.error || "Unknown"));
        }
    } catch (e) {
        alert("Failed: " + e.message);
    }

    relBtn.innerText = "Publish Update";
    relBtn.disabled = false;
}

async function fetchHistory() {
    releaseBody.innerHTML = '<tr><td colspan="4" style="text-align:center">Loading history...</td></tr>';
    try {
        const res = await fetch(`${API_URL}?action=getAllVersions`);
        const data = await res.json();

        releaseBody.innerHTML = "";

        if (data.versions && data.versions.length > 0) {
            data.versions.forEach(v => {
                const tr = document.createElement('tr');
                tr.style.borderBottom = "1px solid #333";

                // Truncate message if too long
                const shortMsg = v.message.length > 30 ? v.message.substring(0, 30) + "..." : v.message;
                const displayDate = v.date ? new Date(v.date).toLocaleDateString() : "-";

                tr.innerHTML = `
                  <td style="padding:10px; color:#ff4ecd;">v${v.version}</td>
                  <td style="padding:10px;">${shortMsg}</td>
                  <td style="padding:10px; color:#888;">${displayDate}</td>
                  <td style="padding:10px; text-align:right;">
                    <button onclick="deleteRelease('${v.version}')" style="background:#ff3333; border:none; color:white; padding:4px 8px; border-radius:4px; cursor:pointer;">Delete</button>
                  </td>
                `;
                releaseBody.appendChild(tr);
            });
        } else {
            releaseBody.innerHTML = '<tr><td colspan="4" style="text-align:center; padding:20px; color:#666;">No releases found.</td></tr>';
        }
    } catch (e) {
        releaseBody.innerText = "Error loading history.";
        console.error(e);
    }
}

async function deleteRelease(version) {
    if (!confirm(`Are you sure you want to delete Version v${version}? This cannot be undone.`)) return;

    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "deleteVersion", version: version })
        });
        const data = await res.json();

        if (data.success) {
            fetchHistory(); // Refresh
        } else {
            alert("Error: " + data.error);
        }
    } catch (e) {
        alert("Delete failed: " + e.message);
    }
}

// Global scope
window.deleteRelease = deleteRelease;

// Generate Logic
genBtn.addEventListener('click', async () => {
    const phone = phoneInput.value.trim();
    if (!phone) { alert("Enter phone."); return; }

    genBtn.innerText = "Processing...";
    genBtn.disabled = true;

    try {
        const res = await fetch(API_URL, {
            method: 'POST',
            body: JSON.stringify({ action: "generate", phone: phone })
        });
        const data = await res.json();

        if (data.success) {
            keyOutput.innerText = data.key;
            resultArea.classList.remove('hidden');
            fetchStats(); // Update stats immediately
        } else {
            alert("Error: " + (data.error || "Unknown"));
        }
    } catch (e) {
        alert("Failed: " + e.message);
    }

    genBtn.innerText = "Generate Key";
    genBtn.disabled = false;
});

copyBtn.addEventListener('click', () => {
    navigator.clipboard.writeText(keyOutput.innerText);
    copyBtn.innerText = "Copied!";
    setTimeout(() => copyBtn.innerText = "Copy", 1000);
});

refreshBtn.addEventListener('click', fetchUsers);

// Initial Load
fetchStats();

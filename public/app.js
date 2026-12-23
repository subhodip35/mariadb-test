const usersList = document.querySelector('#users-list');
const userForm = document.querySelector('#user-form');
const userIdInput = document.querySelector('#user-id');
const usernameInput = document.querySelector('#username');
const emailInput = document.querySelector('#email');
const firstNameInput = document.querySelector('#first-name');
const lastNameInput = document.querySelector('#last-name');
const passwordHashInput = document.querySelector('#password-hash');
const isActiveInput = document.querySelector('#is-active');
const statusBox = document.querySelector('#status');
const resetButton = document.querySelector('#reset-btn');
const sampleButton = document.querySelector('#sample-btn');
const genHashButton = document.querySelector('#gen-hash-btn');
const searchInput = document.querySelector('#search-input');
const sortSelect = document.querySelector('#sort-select');
const refreshButton = document.querySelector('#refresh-btn');
const exportCsvButton = document.querySelector('#export-csv-btn');
const filterButtons = document.querySelectorAll('.filter-chip');

const statTotal = document.querySelector('#stat-total');
const statActive = document.querySelector('#stat-active');
const statInactive = document.querySelector('#stat-inactive');
const statMode = document.querySelector('#stat-mode');
const statHealth = document.querySelector('#stat-health');
const apiStatusChip = document.querySelector('#api-status-chip');
const apiStatusLabel = document.querySelector('#api-status-label');
const formModeChip = document.querySelector('#form-mode-chip');
const formTitle = document.querySelector('#form-title');
const saveBtnLabel = document.querySelector('#save-btn-label');
const usersCount = document.querySelector('#users-count');

const deleteDialog = document.querySelector('#delete-dialog');
const deleteDialogMessage = document.querySelector('#delete-dialog-message');
const cancelDeleteButton = document.querySelector('#cancel-delete-btn');
const confirmDeleteButton = document.querySelector('#confirm-delete-btn');
const snackbar = document.querySelector('#snackbar');

const AVATAR_COLORS = ['#1976d2', '#7b1fa2', '#00796b', '#ef6c00', '#c2185b', '#0288d1', '#5e35b1'];
const SAMPLE_PROFILES = [
  { username: 'alice', email: 'alice@example.com', first_name: 'Alice', last_name: 'Wonderland' },
  { username: 'maya_patel', email: 'maya.patel@example.com', first_name: 'Maya', last_name: 'Patel' },
  { username: 'liam_chen', email: 'liam.chen@example.com', first_name: 'Liam', last_name: 'Chen' },
  { username: 'sofia_garcia', email: 'sofia.garcia@example.com', first_name: 'Sofia', last_name: 'Garcia' },
];

let cachedUsers = [];
let activeFilter = 'all';
let pendingDeleteId = null;
let snackbarTimer = null;
let sampleIndex = 0;

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[char];
  });
}

function escapeCsvCell(value) {
  const str = String(value ?? '');
  const safe = /^[=+\-@\t\r]/.test(str) ? `'${str}` : str;
  return `"${safe.replace(/"/g, '""')}"`;
}

function isUserActive(user) {
  return user.is_active !== false && user.is_active !== 0;
}

function getInitials(user) {
  const first = (user.first_name || '').trim();
  const last = (user.last_name || '').trim();
  if (first || last) {
    return `${first.charAt(0)}${last.charAt(0)}`.toUpperCase() || 'U';
  }
  return (user.username || 'U').slice(0, 2).toUpperCase();
}

function getAvatarColor(seed) {
  const text = String(seed ?? '');
  let hash = 0;
  for (let i = 0; i < text.length; i += 1) {
    hash = text.charCodeAt(i) + ((hash << 5) - hash);
  }
  return AVATAR_COLORS[Math.abs(hash) % AVATAR_COLORS.length];
}

function formatDate(dateValue) {
  if (!dateValue) return '';
  const date = new Date(dateValue);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString(undefined, { month: 'short', day: 'numeric', year: 'numeric' });
}

function generateSampleHash() {
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let token = '';
  for (let i = 0; i < 24; i += 1) {
    token += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  return `sample_hash_${token}`;
}

function showSnackbar(message, type = 'info') {
  if (!snackbar) return;
  snackbar.textContent = message;
  snackbar.className = `snackbar ${type}`;
  snackbar.hidden = false;
  clearTimeout(snackbarTimer);
  snackbarTimer = setTimeout(() => {
    snackbar.hidden = true;
  }, 4000);
}

function setStatus(message, type) {
  statusBox.textContent = message;
  statusBox.className = type;
  if (message) {
    showSnackbar(message, type);
  }
}

function updateApiHealth(online) {
  if (statHealth) {
    statHealth.textContent = online ? 'API connected' : 'API offline';
  }
  if (apiStatusChip) {
    apiStatusChip.classList.toggle('offline', !online);
  }
  if (apiStatusLabel) {
    apiStatusLabel.textContent = online ? 'API Online' : 'API Offline';
  }
}

function updateFormMode(isEditing) {
  if (statMode) statMode.textContent = isEditing ? 'Editing' : 'Create';
  if (formTitle) formTitle.textContent = isEditing ? 'Edit user' : 'Add or edit user';
  if (saveBtnLabel) saveBtnLabel.textContent = isEditing ? 'Update user' : 'Save user';
  if (formModeChip) {
    formModeChip.textContent = isEditing ? 'Editing record' : 'New record';
    formModeChip.className = isEditing ? 'mui-chip editing-chip' : 'mui-chip primary-chip';
  }
}

function updateStats(users) {
  const total = users.length;
  const active = users.filter(isUserActive).length;
  const inactive = total - active;
  if (statTotal) statTotal.textContent = String(total);
  if (statActive) statActive.textContent = String(active);
  if (statInactive) statInactive.textContent = String(inactive);
}

function getFilteredSortedUsers() {
  const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
  const sortMode = sortSelect ? sortSelect.value : 'id-asc';

  const filtered = cachedUsers.filter((user) => {
    const active = isUserActive(user);
    if (activeFilter === 'active' && !active) return false;
    if (activeFilter === 'inactive' && active) return false;

    if (!query) return true;
    return [user.first_name, user.last_name, user.username, user.email]
      .filter(Boolean)
      .some((field) => field.toLowerCase().includes(query));
  });

  return filtered.sort((a, b) => {
    if (sortMode === 'id-desc') return Number(b.id) - Number(a.id);
    if (sortMode === 'name-asc') {
      const nameA = `${a.first_name || ''} ${a.last_name || ''}`.trim() || a.username || '';
      const nameB = `${b.first_name || ''} ${b.last_name || ''}`.trim() || b.username || '';
      return nameA.localeCompare(nameB);
    }
    if (sortMode === 'username-asc') {
      return String(a.username || '').localeCompare(String(b.username || ''));
    }
    return Number(a.id) - Number(b.id);
  });
}

async function fetchUsers(announce = false) {
  try {
    const response = await fetch('/api/users');
    if (!response.ok) {
      throw new Error('Failed to load users');
    }
    const users = await response.json();
    cachedUsers = Array.isArray(users) ? users : [];
    updateApiHealth(true);
    updateStats(cachedUsers);
    applyFiltersAndRender();
    if (announce) {
      showSnackbar('Directory refreshed.', 'success');
    }
  } catch (_error) {
    updateApiHealth(false);
    cachedUsers = [];
    updateStats([]);
    if (usersCount) usersCount.textContent = 'Unavailable';
    usersList.innerHTML = '<li class="user-item empty-state"><strong>Unable to reach the API</strong><span>Verify the server and MariaDB connection, then refresh.</span></li>';
  }
}

function applyFiltersAndRender() {
  const results = getFilteredSortedUsers();
  const query = (searchInput ? searchInput.value : '').trim();
  const isFiltered = Boolean(query) || activeFilter !== 'all';

  if (usersCount) {
    const totalLabel = cachedUsers.length === 1 ? '1 user' : `${cachedUsers.length} users`;
    usersCount.textContent = isFiltered ? `${results.length} of ${totalLabel}` : totalLabel;
  }

  renderUsers(results, isFiltered);
}

function renderUsers(users, isFiltered = false) {
  usersList.innerHTML = '';

  if (!users.length) {
    const message = isFiltered
      ? '<strong>No matching users</strong><span>Try adjusting your search or status filter.</span>'
      : '<strong>No users found</strong><span>Use the form to add your first user record.</span>';
    usersList.innerHTML = `<li class="user-item empty-state">${message}</li>`;
    return;
  }

  users.forEach((user) => {
    const item = document.createElement('li');
    const active = isUserActive(user);
    item.className = active ? 'user-item' : 'user-item is-inactive';

    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
    const initials = escapeHtml(getInitials(user));
    const color = getAvatarColor(user.username || user.id);
    const createdLabel = formatDate(user.created_at);

    item.innerHTML = `
      <div class="user-main">
        <span class="user-avatar" style="background: ${color}" aria-hidden="true">${initials}</span>
        <div class="user-meta">
          <div class="user-meta-top">
            <strong>${escapeHtml(fullName)}</strong>
            <span class="username-badge">@${escapeHtml(user.username)}</span>
            <span class="user-status-badge ${active ? 'active' : 'inactive'}">${active ? 'Active' : 'Inactive'}</span>
          </div>
          <div class="user-meta-sub">
            <small>${escapeHtml(user.email)}</small>
            ${createdLabel ? `<span class="user-date">Added ${escapeHtml(createdLabel)}</span>` : ''}
          </div>
        </div>
      </div>
      <div class="user-actions">
        <button class="toggle-btn ${active ? '' : 'activate'}" data-id="${escapeHtml(user.id)}" data-active="${active ? '1' : '0'}">
          ${active ? 'Deactivate' : 'Activate'}
        </button>
        <button class="edit-btn" data-id="${escapeHtml(user.id)}">Edit</button>
        <button class="delete-btn" data-id="${escapeHtml(user.id)}" data-label="${escapeHtml(fullName)} (@${escapeHtml(user.username)})">Delete</button>
      </div>
    `;

    usersList.appendChild(item);
  });

  document.querySelectorAll('.toggle-btn').forEach((button) => {
    button.addEventListener('click', () => {
      const nextState = button.dataset.active !== '1';
      toggleUserStatus(button.dataset.id, nextState);
    });
  });

  document.querySelectorAll('.edit-btn').forEach((button) => {
    button.addEventListener('click', () => loadUserForEdit(button.dataset.id));
  });

  document.querySelectorAll('.delete-btn').forEach((button) => {
    button.addEventListener('click', () => openDeleteDialog(button.dataset.id, button.dataset.label));
  });
}

async function toggleUserStatus(id, isActive) {
  try {
    const response = await fetch(`/api/users/${id}/status`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ is_active: isActive }),
    });
    const data = await response.json();
    setStatus(response.ok ? data.message : data.error, response.ok ? 'success' : 'error');
    if (response.ok) {
      fetchUsers();
    }
  } catch (_error) {
    setStatus('Failed to update user status.', 'error');
  }
}

async function loadUserForEdit(id) {
  try {
    const response = await fetch(`/api/users/${id}`);
    const user = await response.json();
    if (!response.ok) {
      setStatus(user.error || 'Could not load user.', 'error');
      return;
    }

    userIdInput.value = user.id;
    usernameInput.value = user.username;
    emailInput.value = user.email;
    firstNameInput.value = user.first_name || '';
    lastNameInput.value = user.last_name || '';
    passwordHashInput.value = '********';
    if (isActiveInput) isActiveInput.checked = isUserActive(user);
    updateFormMode(true);
    usernameInput.focus();
  } catch (_error) {
    setStatus('Failed to load user details.', 'error');
  }
}

function openDeleteDialog(id, label) {
  pendingDeleteId = id;
  if (deleteDialogMessage) {
    deleteDialogMessage.textContent = `Permanently remove ${label} from MariaDB? This cannot be undone.`;
  }
  if (deleteDialog) {
    deleteDialog.hidden = false;
    deleteDialog.setAttribute('aria-hidden', 'false');
    confirmDeleteButton?.focus();
  }
}

function closeDeleteDialog() {
  pendingDeleteId = null;
  if (deleteDialog) {
    deleteDialog.hidden = true;
    deleteDialog.setAttribute('aria-hidden', 'true');
  }
}

async function confirmDeleteUser() {
  if (!pendingDeleteId) return;
  const id = pendingDeleteId;
  closeDeleteDialog();

  try {
    const response = await fetch(`/api/users/${id}`, { method: 'DELETE' });
    const data = await response.json();
    setStatus(response.ok ? data.message : data.error, response.ok ? 'success' : 'error');
    if (response.ok) {
      fetchUsers();
      resetForm();
    }
  } catch (_error) {
    setStatus('Failed to delete user.', 'error');
  }
}

async function handleSubmit(event) {
  event.preventDefault();

  const user = {
    username: usernameInput.value.trim(),
    email: emailInput.value.trim(),
    first_name: firstNameInput.value.trim(),
    last_name: lastNameInput.value.trim(),
    password_hash: passwordHashInput.value.trim(),
    is_active: isActiveInput ? isActiveInput.checked : true,
  };

  if (!user.username || !user.email || !user.password_hash) {
    setStatus('Username, email, and password hash are required.', 'error');
    return;
  }

  const userId = userIdInput.value;
  const method = userId ? 'PUT' : 'POST';
  const url = userId ? `/api/users/${userId}` : '/api/users';

  try {
    const response = await fetch(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(user),
    });

    const data = await response.json();
    setStatus(response.ok ? (userId ? 'User updated.' : 'User created.') : data.error, response.ok ? 'success' : 'error');

    if (response.ok) {
      fetchUsers();
      resetForm();
    }
  } catch (_error) {
    setStatus('Network error while saving user.', 'error');
  }
}

function exportUsersCsv() {
  const rows = getFilteredSortedUsers();
  if (!rows.length) {
    showSnackbar('No users to export.', 'error');
    return;
  }

  const header = ['id', 'username', 'email', 'first_name', 'last_name', 'is_active', 'created_at'];
  const csvLines = [
    header.join(','),
    ...rows.map((user) =>
      [
        user.id,
        user.username,
        user.email,
        user.first_name || '',
        user.last_name || '',
        isUserActive(user) ? 'active' : 'inactive',
        user.created_at || '',
      ]
        .map(escapeCsvCell)
        .join(',')
    ),
  ];

  const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'users.csv';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  showSnackbar(`Exported ${rows.length} user${rows.length === 1 ? '' : 's'} to CSV.`, 'success');
}

function fillSampleProfile() {
  const profile = SAMPLE_PROFILES[sampleIndex % SAMPLE_PROFILES.length];
  sampleIndex += 1;
  userIdInput.value = '';
  usernameInput.value = profile.username;
  emailInput.value = profile.email;
  firstNameInput.value = profile.first_name;
  lastNameInput.value = profile.last_name;
  passwordHashInput.value = generateSampleHash();
  if (isActiveInput) isActiveInput.checked = true;
  updateFormMode(false);
  showSnackbar(`Loaded sample profile: ${profile.first_name} ${profile.last_name}`, 'info');
}

function resetForm() {
  userIdInput.value = '';
  usernameInput.value = '';
  emailInput.value = '';
  firstNameInput.value = '';
  lastNameInput.value = '';
  passwordHashInput.value = '';
  if (isActiveInput) isActiveInput.checked = true;
  updateFormMode(false);
}

resetButton.addEventListener('click', resetForm);
userForm.addEventListener('submit', handleSubmit);
sampleButton?.addEventListener('click', fillSampleProfile);
genHashButton?.addEventListener('click', () => {
  passwordHashInput.value = generateSampleHash();
  showSnackbar('Generated sample password hash.', 'info');
});
searchInput?.addEventListener('input', applyFiltersAndRender);
sortSelect?.addEventListener('change', applyFiltersAndRender);
refreshButton?.addEventListener('click', () => fetchUsers(true));
exportCsvButton?.addEventListener('click', exportUsersCsv);

filterButtons.forEach((button) => {
  button.addEventListener('click', () => {
    activeFilter = button.dataset.filter || 'all';
    filterButtons.forEach((chip) => {
      const isActive = chip === button;
      chip.classList.toggle('active', isActive);
      chip.setAttribute('aria-selected', String(isActive));
    });
    applyFiltersAndRender();
  });
});

cancelDeleteButton?.addEventListener('click', closeDeleteDialog);
confirmDeleteButton?.addEventListener('click', confirmDeleteUser);
deleteDialog?.addEventListener('click', (event) => {
  if (event.target === deleteDialog) {
    closeDeleteDialog();
  }
});
document.addEventListener('keydown', (event) => {
  if (event.key === 'Escape' && deleteDialog && !deleteDialog.hidden) {
    closeDeleteDialog();
  }
});

updateFormMode(false);
fetchUsers();

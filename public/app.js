const usersList = document.querySelector('#users-list');
const userForm = document.querySelector('#user-form');
const userIdInput = document.querySelector('#user-id');
const usernameInput = document.querySelector('#username');
const emailInput = document.querySelector('#email');
const firstNameInput = document.querySelector('#first-name');
const lastNameInput = document.querySelector('#last-name');
const passwordHashInput = document.querySelector('#password-hash');
const statusBox = document.querySelector('#status');
const resetButton = document.querySelector('#reset-btn');
const searchInput = document.querySelector('#search-input');

const statTotal = document.querySelector('#stat-total');
const statMode = document.querySelector('#stat-mode');
const statHealth = document.querySelector('#stat-health');
const apiStatusChip = document.querySelector('#api-status-chip');
const apiStatusLabel = document.querySelector('#api-status-label');
const formModeChip = document.querySelector('#form-mode-chip');
const formTitle = document.querySelector('#form-title');
const saveBtnLabel = document.querySelector('#save-btn-label');
const usersCount = document.querySelector('#users-count');

const AVATAR_COLORS = ['#1976d2', '#7b1fa2', '#00796b', '#ef6c00', '#c2185b', '#0288d1', '#5e35b1'];
let cachedUsers = [];

function escapeHtml(value) {
  return String(value ?? '').replace(/[&<>"']/g, (char) => {
    const map = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
    return map[char];
  });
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

function updateApiHealth(online) {
  if (statHealth) {
    statHealth.textContent = online ? 'Connected' : 'Offline';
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

async function fetchUsers() {
  try {
    const response = await fetch('/api/users');
    if (!response.ok) {
      throw new Error('Failed to load users');
    }
    const users = await response.json();
    cachedUsers = Array.isArray(users) ? users : [];
    updateApiHealth(true);
    applySearchFilter();
  } catch (error) {
    updateApiHealth(false);
    cachedUsers = [];
    if (statTotal) statTotal.textContent = '0';
    if (usersCount) usersCount.textContent = 'Unavailable';
    usersList.innerHTML = '<li class="user-item empty-state"><strong>Unable to reach the API</strong><span>Verify the server and MariaDB connection, then refresh.</span></li>';
  }
}

function applySearchFilter() {
  const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
  const filtered = query
    ? cachedUsers.filter((user) =>
        [user.first_name, user.last_name, user.username, user.email]
          .filter(Boolean)
          .some((field) => field.toLowerCase().includes(query))
      )
    : cachedUsers;

  if (statTotal) statTotal.textContent = String(cachedUsers.length);
  if (usersCount) {
    const label = cachedUsers.length === 1 ? '1 user' : `${cachedUsers.length} users`;
    usersCount.textContent = query ? `${filtered.length} of ${label}` : label;
  }

  renderUsers(filtered, Boolean(query));
}

function renderUsers(users, isFiltered = false) {
  usersList.innerHTML = '';

  if (!users.length) {
    const message = isFiltered
      ? '<strong>No matching users</strong><span>Try a different search term.</span>'
      : '<strong>No users found</strong><span>Use the form to add your first user record.</span>';
    usersList.innerHTML = `<li class="user-item empty-state">${message}</li>`;
    return;
  }

  users.forEach((user) => {
    const item = document.createElement('li');
    item.className = 'user-item';

    const fullName = `${user.first_name || ''} ${user.last_name || ''}`.trim() || user.username;
    const initials = escapeHtml(getInitials(user));
    const color = getAvatarColor(user.username || user.id);

    item.innerHTML = `
      <div class="user-main">
        <span class="user-avatar" style="background: ${color}" aria-hidden="true">${initials}</span>
        <div class="user-meta">
          <div class="user-meta-top">
            <strong>${escapeHtml(fullName)}</strong>
            <span class="username-badge">@${escapeHtml(user.username)}</span>
          </div>
          <small>${escapeHtml(user.email)}</small>
        </div>
      </div>
      <div class="user-actions">
        <button class="edit-btn" data-id="${escapeHtml(user.id)}">Edit</button>
        <button class="delete-btn" data-id="${escapeHtml(user.id)}">Delete</button>
      </div>
    `;

    usersList.appendChild(item);
  });

  document.querySelectorAll('.edit-btn').forEach((button) => {
    button.addEventListener('click', () => loadUserForEdit(button.dataset.id));
  });

  document.querySelectorAll('.delete-btn').forEach((button) => {
    button.addEventListener('click', () => deleteUser(button.dataset.id));
  });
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
    updateFormMode(true);
    usernameInput.focus();
  } catch (_error) {
    setStatus('Failed to load user details.', 'error');
  }
}

async function deleteUser(id) {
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

function setStatus(message, type) {
  statusBox.textContent = message;
  statusBox.className = type;
}

function resetForm() {
  userForm.reset();
  userIdInput.value = '';
  passwordHashInput.value = '';
  updateFormMode(false);
}

resetButton.addEventListener('click', resetForm);
userForm.addEventListener('submit', handleSubmit);
if (searchInput) {
  searchInput.addEventListener('input', applySearchFilter);
}

updateFormMode(false);
fetchUsers();

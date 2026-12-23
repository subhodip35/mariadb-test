const test = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');
const { createApp } = require('../app');

function buildMockPool() {
  const users = [
    {
      id: 1,
      username: 'john_doe',
      email: 'john@example.com',
      first_name: 'John',
      last_name: 'Doe',
      is_active: true,
      created_at: '2024-01-01T00:00:00Z',
    },
    {
      id: 2,
      username: 'jane_smith',
      email: 'jane@example.com',
      first_name: 'Jane',
      last_name: 'Smith',
      is_active: false,
      created_at: '2024-01-02T00:00:00Z',
    },
  ];

  return {
    async query(sql, params = []) {
      if (sql.includes('COUNT(*)')) {
        const active = users.filter((u) => u.is_active).length;
        return [[{ total: users.length, active }]];
      }

      if (sql.includes('SELECT') && sql.includes('WHERE id = ?')) {
        const id = Number(params[0]);
        const match = users.find((user) => user.id === id);
        return [match ? [match] : []];
      }

      if (sql.includes('SELECT') && sql.includes('WHERE')) {
        let result = [...users];
        let paramIdx = 0;

        if (sql.includes('LIKE ?')) {
          const term = String(params[paramIdx]).replace(/%/g, '').toLowerCase();
          paramIdx += 4;
          result = result.filter((u) =>
            [u.username, u.email, u.first_name, u.last_name]
              .filter(Boolean)
              .some((field) => field.toLowerCase().includes(term))
          );
        }

        if (sql.includes('is_active = ?')) {
          const expected = Boolean(params[paramIdx]);
          result = result.filter((u) => Boolean(u.is_active) === expected);
        }

        return [result];
      }

      if (sql.includes('SELECT') && !sql.includes('WHERE')) {
        return [users];
      }

      if (sql.includes('INSERT')) {
        const [username, email, passwordHash, firstName, lastName] = params;
        const newUser = {
          id: users.length + 1,
          username,
          email,
          first_name: firstName,
          last_name: lastName,
          password_hash: passwordHash,
          is_active: true,
        };
        users.push(newUser);
        return [{ insertId: newUser.id }];
      }

      if (sql.includes('UPDATE users SET is_active = ?')) {
        const [isActive, id] = params;
        const match = users.find((u) => u.id === Number(id));
        if (!match) return [{ affectedRows: 0 }];
        match.is_active = isActive;
        return [{ affectedRows: 1 }];
      }

      if (sql.includes('UPDATE')) {
        return [{ affectedRows: 1 }];
      }

      if (sql.includes('DELETE')) {
        return [{ affectedRows: 1 }];
      }

      return [[]];
    },
  };
}

test('GET /api/users returns user list', async () => {
  const app = createApp(buildMockPool());
  const response = await request(app).get('/api/users');

  assert.equal(response.status, 200);
  assert.ok(Array.isArray(response.body));
  assert.equal(response.body[0].username, 'john_doe');
});

test('GET /api/users supports search and status filters', async () => {
  const app = createApp(buildMockPool());
  const activeOnly = await request(app).get('/api/users?status=active');
  assert.equal(activeOnly.status, 200);
  assert.equal(activeOnly.body.length, 1);
  assert.equal(activeOnly.body[0].username, 'john_doe');

  const searched = await request(app).get('/api/users?q=jane');
  assert.equal(searched.status, 200);
  assert.equal(searched.body.length, 1);
  assert.equal(searched.body[0].username, 'jane_smith');
});

test('GET /api/stats returns user counts', async () => {
  const app = createApp(buildMockPool());
  const response = await request(app).get('/api/stats');

  assert.equal(response.status, 200);
  assert.deepEqual(response.body, { total: 2, active: 1, inactive: 1 });
});

test('POST /api/users creates a user', async () => {
  const app = createApp(buildMockPool());
  const response = await request(app)
    .post('/api/users')
    .send({
      username: 'alice',
      email: 'alice@example.com',
      password_hash: 'hash123',
      first_name: 'Alice',
      last_name: 'Wonderland',
    });

  assert.equal(response.status, 201);
  assert.equal(response.body.message, 'User created successfully');
});

test('POST /api/users validates required fields', async () => {
  const app = createApp(buildMockPool());
  const response = await request(app).post('/api/users').send({ username: 'alice' });

  assert.equal(response.status, 400);
  assert.match(response.body.error, /required/);
});

test('PATCH /api/users/:id/status toggles active state and validates input', async () => {
  const app = createApp(buildMockPool());

  const bad = await request(app).patch('/api/users/1/status').send({ is_active: 'yes' });
  assert.equal(bad.status, 400);

  const ok = await request(app).patch('/api/users/1/status').send({ is_active: false });
  assert.equal(ok.status, 200);
  assert.equal(ok.body.is_active, false);

  const missing = await request(app).patch('/api/users/999/status').send({ is_active: true });
  assert.equal(missing.status, 404);
});

test('GET / serves the frontend HTML with hero section and placeholders', async () => {
  const app = createApp(buildMockPool());
  const response = await request(app).get('/');

  assert.equal(response.status, 200);
  assert.match(response.text, /class="hero"/);
  assert.match(response.text, /User Directory/);
  assert.match(response.text, /placeholder="e\.g\. alice"/);
  assert.match(response.text, /placeholder="alice@example\.com"/);
  assert.match(response.text, /placeholder="Alice"/);
  assert.match(response.text, /placeholder="Wonderland"/);
  assert.match(response.text, /placeholder="hashed_password_here"/);
  assert.match(response.text, /value="alice"/);
  assert.match(response.text, /value="alice@example\.com"/);
  assert.match(response.text, /value="Alice"/);
  assert.match(response.text, /value="Wonderland"/);
  assert.match(response.text, /value="sample_hashed_password_123"/);
});

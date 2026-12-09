import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CIVIC_CATEGORIES,
  MUNICIPAL_DEPARTMENTS,
  SEVERITY_LEVELS,
  TICKET_STATUSES,
} from '../src/constants.js';
import {
  formatConfidence,
  formatRelativeTime,
  formatTimestamp,
  getSeverityStyle,
  getStatusStyle,
} from '../src/lib/format.js';
import {
  apiUrl,
  fetchComplaintById,
  fetchComplaints,
  fetchDashboardStats,
  resolveMediaUrl,
  submitComplaint,
  updateComplaintRecord,
} from '../src/lib/api.js';

test('constants expose expected municipal domain enums', () => {
  assert.deepEqual(CIVIC_CATEGORIES, [
    'Roads',
    'Waste',
    'Water',
    'Electricity',
    'Trees',
    'Drainage',
    'Other',
  ]);
  assert.deepEqual(SEVERITY_LEVELS, ['Critical', 'High', 'Medium', 'Low']);
  assert.equal(MUNICIPAL_DEPARTMENTS.length, 7);
  assert.equal(TICKET_STATUSES.length, 5);
});

test('format helpers handle valid and edge-case values safely', () => {
  assert.equal(formatConfidence(0.954), '95%');
  assert.equal(formatConfidence(1.5), '100%');
  assert.equal(formatConfidence(-0.2), '0%');
  assert.equal(formatConfidence(null), '—');
  assert.equal(formatConfidence(Number.NaN), '—');

  assert.equal(formatRelativeTime(new Date().toISOString()), 'Just now');
  assert.equal(formatTimestamp('not-a-date'), 'not-a-date');
  assert.equal(formatTimestamp(''), '');

  assert.equal(getSeverityStyle('Critical').priorityRank, 'P1');
  assert.equal(getSeverityStyle('Unknown').priorityRank, '—');
  assert.equal(getStatusStyle('In Progress').text, 'text-[#C2410C]');
  assert.equal(getStatusStyle('Unknown').text, 'text-[#334155]');
});

test('apiUrl and resolveMediaUrl preserve local assets and normalize /api paths', () => {
  assert.equal(apiUrl('/api/health'), '/api/health');
  assert.equal(apiUrl('api/stats'), '/api/stats');
  assert.equal(
    resolveMediaUrl('/src/assets/images/sample_road_pothole_1795238442073.jpg'),
    '/src/assets/images/sample_road_pothole_1795238442073.jpg'
  );
  assert.equal(resolveMediaUrl('/api/uploads/test.jpg'), '/api/uploads/test.jpg');
});

test('api client builds requests and rejects non-JSON HTML responses', async () => {
  const originalFetch = globalThis.fetch;
  const calls = [];

  globalThis.fetch = async (url, options = {}) => {
    calls.push({ url, options });
    if (url.includes('/api/html-error')) {
      return new Response('<html>SPA Fallback</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    }
    if (url.startsWith('/api/stats')) {
      return new Response(JSON.stringify({ total: 2 }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url.startsWith('/api/complaints?')) {
      return new Response(JSON.stringify({ complaints: [{ ticket_id: 'CL-2026-0001' }] }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url === '/api/complaints' && options.method === 'POST') {
      return new Response(JSON.stringify({ complaint: { ticket_id: 'CL-2026-0009' } }), {
        status: 201,
        headers: { 'content-type': 'application/json' },
      });
    }
    if (url === '/api/complaints/CL-2026-0001' && options.method === 'PATCH') {
      return new Response(
        JSON.stringify({ complaint: { ticket_id: 'CL-2026-0001', status: 'Resolved' } }),
        { status: 200, headers: { 'content-type': 'application/json' } }
      );
    }
    if (url === '/api/complaints/CL-2026-0001') {
      return new Response(JSON.stringify({ complaint: { ticket_id: 'CL-2026-0001' } }), {
        status: 200,
        headers: { 'content-type': 'application/json' },
      });
    }
    return new Response(JSON.stringify({ error: 'Not found' }), {
      status: 404,
      headers: { 'content-type': 'application/json' },
    });
  };

  try {
    const stats = await fetchDashboardStats();
    assert.equal(stats.total, 2);

    const list = await fetchComplaints({ search: 'pothole', severity: 'High', status: 'All' });
    assert.equal(list.length, 1);
    assert.equal(calls[1].url, '/api/complaints?search=pothole&severity=High');

    const single = await fetchComplaintById('CL-2026-0001');
    assert.equal(single.ticket_id, 'CL-2026-0001');

    const created = await submitComplaint({ description: 'Broken pipe' });
    assert.equal(created.ticket_id, 'CL-2026-0009');

    const updated = await updateComplaintRecord('CL-2026-0001', { status: 'Resolved' });
    assert.equal(updated.status, 'Resolved');

    await assert.rejects(() => fetchComplaintById('CL-2026-4040'), /Not found/);
    const originalFetch2 = globalThis.fetch;
    globalThis.fetch = async () =>
      new Response('<html>SPA Fallback</html>', {
        status: 200,
        headers: { 'content-type': 'text/html' },
      });
    try {
      await assert.rejects(
        () => fetchDashboardStats(),
        /Unexpected non-JSON response/
      );
    } finally {
      globalThis.fetch = originalFetch2;
    }
  } finally {
    globalThis.fetch = originalFetch;
  }
});

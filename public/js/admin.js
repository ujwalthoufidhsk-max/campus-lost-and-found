import { apiRequest, escapeHtml, formatDate } from './api.js';
import { requireAuth } from './auth.js';

async function loadAdminStats() {
  const kpiContainer = document.getElementById('admin-kpis');
  if (!kpiContainer) return;

  try {
    const data = await apiRequest('/api/items/stats');
    const s = data.stats;
    kpiContainer.innerHTML = `
      <div class="kpi-card">
        <div class="kpi-label">Total Lost Items</div>
        <div class="kpi-value" style="color:#b91c1c;">${s.totalLost}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Total Found Items</div>
        <div class="kpi-value" style="color:#047857;">${s.totalFound}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Resolved / Reunited</div>
        <div class="kpi-value" style="color:#1e3a8a;">${s.resolvedItems}</div>
      </div>
      <div class="kpi-card">
        <div class="kpi-label">Pending Claims</div>
        <div class="kpi-value" style="color:#b45309;">${s.pendingClaims}</div>
      </div>
    `;
  } catch (error) {
    console.error('Failed to load admin KPIs:', error);
  }
}

async function loadAllClaims() {
  const tbody = document.getElementById('admin-claims-tbody');
  if (!tbody) return;

  try {
    const data = await apiRequest('/api/claims');
    const claims = data.claims || [];

    if (claims.length === 0) {
      tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.5rem;">No claims recorded.</td></tr>`;
      return;
    }

    tbody.innerHTML = claims
      .map(
        (c) => `
        <tr>
          <td>
            <strong>${escapeHtml(c.item?.title || 'Deleted Item')}</strong>
            <div style="font-size:0.78rem; color:var(--text-muted);">
              Type: ${escapeHtml(c.item?.listing_type || '')} | Item Status: ${escapeHtml(c.item?.status || '')}
            </div>
          </td>
          <td>
            <strong>${escapeHtml(c.claimant?.full_name || 'Student')}</strong>
            <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(c.contact_info)}</div>
          </td>
          <td style="max-width:260px;">${escapeHtml(c.proof_details)}</td>
          <td>${formatDate(c.created_at)}</td>
          <td><span class="badge badge-${escapeHtml(c.status)}">${escapeHtml(c.status)}</span></td>
          <td>
            ${
              c.status === 'pending'
                ? `<div class="action-group">
                    <button type="button" class="btn btn-success btn-sm admin-claim-btn" data-id="${escapeHtml(c.id)}" data-status="approved">Approve</button>
                    <button type="button" class="btn btn-danger btn-sm admin-claim-btn" data-id="${escapeHtml(c.id)}" data-status="rejected">Reject</button>
                  </div>`
                : `<span style="font-size:0.8rem; color:var(--text-muted);">${escapeHtml(c.reviewer_note || 'Completed')}</span>`
            }
          </td>
        </tr>
      `
      )
      .join('');
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="alert alert-error">${escapeHtml(error.message)}</div></td></tr>`;
  }
}

async function loadAllItems() {
  const tbody = document.getElementById('admin-items-tbody');
  if (!tbody) return;

  try {
    const data = await apiRequest('/api/items?sort=newest');
    const items = data.items || [];

    if (items.length === 0) {
      tbody.innerHTML = `<tr><td colspan="7" style="text-align:center; padding:1.5rem;">No items found.</td></tr>`;
      return;
    }

    tbody.innerHTML = items
      .map(
        (item) => `
        <tr>
          <td>
            <strong>${escapeHtml(item.title)}</strong>
            <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(item.category)}</div>
          </td>
          <td><span class="badge badge-${escapeHtml(item.listing_type)}">${escapeHtml(item.listing_type)}</span></td>
          <td>${escapeHtml(item.location)}</td>
          <td>${formatDate(item.item_date)}</td>
          <td>${escapeHtml(item.reporter?.full_name || 'User')}</td>
          <td>
            <select class="form-control admin-status-select" data-id="${escapeHtml(item.id)}" style="padding:0.3rem 0.5rem; font-size:0.82rem; min-width:115px;">
              <option value="open" ${item.status === 'open' ? 'selected' : ''}>open</option>
              <option value="claimed" ${item.status === 'claimed' ? 'selected' : ''}>claimed</option>
              <option value="resolved" ${item.status === 'resolved' ? 'selected' : ''}>resolved</option>
            </select>
          </td>
          <td>
            <button type="button" class="btn btn-danger btn-sm admin-delete-item-btn" data-id="${escapeHtml(item.id)}">Delete</button>
          </td>
        </tr>
      `
      )
      .join('');
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="7"><div class="alert alert-error">${escapeHtml(error.message)}</div></td></tr>`;
  }
}

function setupAdminListeners() {
  const alertBox = document.getElementById('admin-alert');

  document.addEventListener('click', async (e) => {
    const claimBtn = e.target.closest('.admin-claim-btn');
    if (claimBtn) {
      const id = claimBtn.dataset.id;
      const status = claimBtn.dataset.status;
      const note = window.prompt(
        `Enter admin review note for ${status}:`,
        status === 'approved' ? 'Verified by Campus Security/Admin.' : 'Insufficient proof of ownership.'
      );
      if (note === null) return;

      try {
        const res = await apiRequest(`/api/claims/${id}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, reviewer_note: note })
        });
        alertBox.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message)}</div>`;
        await Promise.all([loadAdminStats(), loadAllClaims(), loadAllItems()]);
      } catch (error) {
        alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    }

    const delBtn = e.target.closest('.admin-delete-item-btn');
    if (delBtn) {
      if (!window.confirm('Delete this item permanently from the campus database?')) return;
      try {
        const res = await apiRequest(`/api/items/${delBtn.dataset.id}`, { method: 'DELETE' });
        alertBox.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message)}</div>`;
        await Promise.all([loadAdminStats(), loadAllClaims(), loadAllItems()]);
      } catch (error) {
        alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    }
  });

  document.addEventListener('change', async (e) => {
    const select = e.target.closest('.admin-status-select');
    if (!select) return;

    const id = select.dataset.id;
    const status = select.value;

    try {
      const res = await apiRequest(`/api/items/${id}`, {
        method: 'PUT',
        body: JSON.stringify({ status })
      });
      alertBox.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message)}</div>`;
      await loadAdminStats();
    } catch (error) {
      alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const adminUser = requireAuth({ adminOnly: true });
  if (!adminUser) return;

  setupAdminListeners();
  loadAdminStats();
  loadAllClaims();
  loadAllItems();
});

import { apiRequest, escapeHtml, formatDate } from './api.js';
import { requireAuth } from './auth.js';

let myItems = [];

async function loadMyItems() {
  const tbody = document.getElementById('my-items-tbody');
  if (!tbody) return;

  try {
    const data = await apiRequest('/api/items/my');
    myItems = data.items || [];

    if (myItems.length === 0) {
      tbody.innerHTML = `
        <tr>
          <td colspan="6" style="text-align:center; padding:1.5rem; color:var(--text-muted);">
            You have not reported any items yet. <a href="/report.html">Report an item now</a>.
          </td>
        </tr>
      `;
      return;
    }

    tbody.innerHTML = myItems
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
          <td><span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span></td>
          <td>
            <div class="action-group">
              <button type="button" class="btn btn-outline btn-sm edit-item-btn" data-id="${escapeHtml(item.id)}">Edit</button>
              <button type="button" class="btn btn-danger btn-sm delete-item-btn" data-id="${escapeHtml(item.id)}">Delete</button>
            </div>
          </td>
        </tr>
      `
      )
      .join('');
  } catch (error) {
    tbody.innerHTML = `<tr><td colspan="6"><div class="alert alert-error">${escapeHtml(error.message)}</div></td></tr>`;
  }
}

async function loadMyClaims() {
  const submittedBody = document.getElementById('submitted-claims-tbody');
  const receivedBody = document.getElementById('received-claims-tbody');
  if (!submittedBody || !receivedBody) return;

  try {
    const data = await apiRequest('/api/claims/my');
    const submitted = data.submittedClaims || [];
    const received = data.receivedClaims || [];

    if (submitted.length === 0) {
      submittedBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; padding:1.5rem; color:var(--text-muted);">
            You have not submitted any claims yet.
          </td>
        </tr>
      `;
    } else {
      submittedBody.innerHTML = submitted
        .map(
          (c) => `
          <tr>
            <td>
              <strong>${escapeHtml(c.item?.title || 'Item')}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(c.item?.location || '')}</div>
            </td>
            <td>${escapeHtml(c.proof_details)}</td>
            <td>${formatDate(c.created_at)}</td>
            <td><span class="badge badge-${escapeHtml(c.status)}">${escapeHtml(c.status)}</span></td>
            <td>${escapeHtml(c.reviewer_note || '—')}</td>
          </tr>
        `
        )
        .join('');
    }

    if (received.length === 0) {
      receivedBody.innerHTML = `
        <tr>
          <td colspan="5" style="text-align:center; padding:1.5rem; color:var(--text-muted);">
            No claims have been submitted on your reported items yet.
          </td>
        </tr>
      `;
    } else {
      receivedBody.innerHTML = received
        .map(
          (c) => `
          <tr>
            <td><strong>${escapeHtml(c.item?.title || 'Item')}</strong></td>
            <td>
              <strong>${escapeHtml(c.claimant?.full_name || 'Student')}</strong>
              <div style="font-size:0.78rem; color:var(--text-muted);">${escapeHtml(c.contact_info)}</div>
            </td>
            <td>${escapeHtml(c.proof_details)}</td>
            <td><span class="badge badge-${escapeHtml(c.status)}">${escapeHtml(c.status)}</span></td>
            <td>
              ${
                c.status === 'pending'
                  ? `<div class="action-group">
                      <button type="button" class="btn btn-success btn-sm claim-decision-btn" data-id="${escapeHtml(c.id)}" data-status="approved">Approve</button>
                      <button type="button" class="btn btn-danger btn-sm claim-decision-btn" data-id="${escapeHtml(c.id)}" data-status="rejected">Reject</button>
                    </div>`
                  : `<span style="font-size:0.8rem; color:var(--text-muted);">Reviewed</span>`
              }
            </td>
          </tr>
        `
        )
        .join('');
    }
  } catch (error) {
    submittedBody.innerHTML = `<tr><td colspan="5"><div class="alert alert-error">${escapeHtml(error.message)}</div></td></tr>`;
  }
}

function setupDashboardInteractions() {
  const editModal = document.getElementById('edit-item-modal');
  const editForm = document.getElementById('edit-item-form');
  const dashAlert = document.getElementById('dashboard-alert');

  document.addEventListener('click', async (e) => {
    const editBtn = e.target.closest('.edit-item-btn');
    if (editBtn && editModal) {
      const item = myItems.find((i) => i.id === editBtn.dataset.id);
      if (!item) return;

      document.getElementById('edit-id').value = item.id;
      document.getElementById('edit-title').value = item.title;
      document.getElementById('edit-category').value = item.category;
      document.getElementById('edit-location').value = item.location;
      document.getElementById('edit-status').value = item.status;
      document.getElementById('edit-description').value = item.description;
      editModal.classList.add('open');
    }

    const delBtn = e.target.closest('.delete-item-btn');
    if (delBtn) {
      if (!window.confirm('Are you sure you want to permanently delete this item listing?')) return;
      try {
        const res = await apiRequest(`/api/items/${delBtn.dataset.id}`, { method: 'DELETE' });
        dashAlert.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message)}</div>`;
        await loadMyItems();
      } catch (error) {
        dashAlert.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    }

    const decisionBtn = e.target.closest('.claim-decision-btn');
    if (decisionBtn) {
      const claimId = decisionBtn.dataset.id;
      const status = decisionBtn.dataset.status;
      const note = window.prompt(
        `Optional note for ${status === 'approved' ? 'approving' : 'rejecting'} this claim:`,
        status === 'approved' ? 'Ownership details verified.' : 'Details did not match item.'
      );
      if (note === null) return;

      try {
        const res = await apiRequest(`/api/claims/${claimId}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status, reviewer_note: note })
        });
        dashAlert.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message)}</div>`;
        await Promise.all([loadMyItems(), loadMyClaims()]);
      } catch (error) {
        dashAlert.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      }
    }

    if (e.target.matches('.modal-close') || e.target.classList.contains('modal-backdrop')) {
      editModal?.classList.remove('open');
    }
  });

  editForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = document.getElementById('edit-id').value;
    const payload = {
      title: document.getElementById('edit-title').value.trim(),
      category: document.getElementById('edit-category').value,
      location: document.getElementById('edit-location').value,
      status: document.getElementById('edit-status').value,
      description: document.getElementById('edit-description').value.trim()
    };

    try {
      const res = await apiRequest(`/api/items/${id}`, {
        method: 'PUT',
        body: JSON.stringify(payload)
      });
      dashAlert.innerHTML = `<div class="alert alert-success">${escapeHtml(res.message)}</div>`;
      editModal?.classList.remove('open');
      await loadMyItems();
    } catch (error) {
      dashAlert.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
    }
  });
}

document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth();
  if (!user) return;

  const welcomeEl = document.getElementById('dashboard-welcome');
  if (welcomeEl) {
    welcomeEl.textContent = `Welcome back, ${user.full_name} (${user.email})`;
  }

  setupDashboardInteractions();
  loadMyItems();
  loadMyClaims();
});

import {
  apiRequest,
  getStoredUser,
  getToken,
  escapeHtml,
  formatDate
} from './api.js';

let currentItems = [];

/**
 * Loads campus statistics into the hero tiles on index.html
 */
async function loadCampusStats() {
  const statsContainer = document.getElementById('hero-stats');
  if (!statsContainer) return;

  try {
    const data = await apiRequest('/api/items/stats');
    const s = data.stats;
    statsContainer.innerHTML = `
      <div class="stat-tile">
        <span class="stat-num">${s.totalLost}</span>
        <span class="stat-label">Reported Lost Items</span>
      </div>
      <div class="stat-tile">
        <span class="stat-num">${s.totalFound}</span>
        <span class="stat-label">Found Items Logged</span>
      </div>
      <div class="stat-tile">
        <span class="stat-num">${s.resolvedItems}</span>
        <span class="stat-label">Items Reunited</span>
      </div>
      <div class="stat-tile">
        <span class="stat-num">${s.openItems}</span>
        <span class="stat-label">Active Open Listings</span>
      </div>
    `;
  } catch (error) {
    console.error('Failed to load stats:', error);
  }
}

/**
 * Builds HTML card for a single lost/found item
 */
function renderItemCard(item, currentUser) {
  const isOwner = currentUser && item.user_id === currentUser.id;
  const canClaim = item.status !== 'resolved' && !isOwner;

  const imageMarkup = item.image_url
    ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" loading="lazy" />`
    : `<div class="item-placeholder-img"><span>${escapeHtml(item.category)}</span></div>`;

  let actionButton = '';
  if (item.status === 'resolved') {
    actionButton = `<span class="badge badge-resolved">Resolved</span>`;
  } else if (isOwner) {
    actionButton = `<a href="/dashboard.html" class="btn btn-outline btn-sm">Manage Listing</a>`;
  } else if (canClaim) {
    actionButton = `<button type="button" class="btn btn-primary btn-sm claim-trigger-btn" data-id="${escapeHtml(item.id)}">Claim Item</button>`;
  }

  return `
    <article class="item-card">
      <div class="item-card-img-wrap">
        ${imageMarkup}
        <div class="card-badges">
          <span class="badge badge-${escapeHtml(item.listing_type)}">${escapeHtml(item.listing_type)}</span>
          <span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span>
        </div>
      </div>
      <div class="item-card-body">
        <div class="item-category">${escapeHtml(item.category)}</div>
        <h3 class="item-title">${escapeHtml(item.title)}</h3>
        <p class="item-desc">${escapeHtml(item.description)}</p>
        <div class="item-meta">
          <span><strong>Location:</strong> ${escapeHtml(item.location)}</span>
          <span><strong>Date:</strong> ${formatDate(item.item_date)}</span>
          <span><strong>Posted by:</strong> ${escapeHtml(item.reporter?.full_name || 'Campus Member')}</span>
        </div>
        <div class="item-card-footer">
          <button type="button" class="btn btn-outline btn-sm details-trigger-btn" data-id="${escapeHtml(item.id)}">Details</button>
          ${actionButton}
        </div>
      </div>
    </article>
  `;
}

/**
 * Fetches filtered and date-sorted items from /api/items
 */
async function fetchAndRenderItems() {
  const grid = document.getElementById('items-grid');
  const countLabel = document.getElementById('results-count');
  if (!grid) return;

  const search = document.getElementById('filter-search')?.value.trim() || '';
  const type = document.getElementById('filter-type')?.value || 'all';
  const category = document.getElementById('filter-category')?.value || 'all';
  const location = document.getElementById('filter-location')?.value || 'all';
  const sort = document.getElementById('filter-sort')?.value || 'newest';

  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (type !== 'all') params.set('type', type);
  if (category !== 'all') params.set('category', category);
  if (location !== 'all') params.set('location', location);
  params.set('sort', sort);

  grid.innerHTML = `<div class="empty-state">Loading campus listings...</div>`;

  try {
    const data = await apiRequest(`/api/items?${params.toString()}`);
    currentItems = data.items || [];

    if (countLabel) {
      countLabel.textContent = `Showing ${currentItems.length} ${currentItems.length === 1 ? 'item' : 'items'}`;
    }

    if (currentItems.length === 0) {
      grid.innerHTML = `
        <div class="empty-state" style="grid-column: 1 / -1;">
          <h3>No matching items found</h3>
          <p>Try clearing your search filters or report a new lost/found item.</p>
        </div>
      `;
      return;
    }

    const currentUser = getStoredUser();
    grid.innerHTML = currentItems.map((item) => renderItemCard(item, currentUser)).join('');
  } catch (error) {
    grid.innerHTML = `<div class="alert alert-error" style="grid-column: 1 / -1;">${escapeHtml(error.message)}</div>`;
  }
}

/**
 * Opens Item Details modal or Claim Submission modal
 */
function setupModals() {
  const claimModal = document.getElementById('claim-modal');
  const detailModal = document.getElementById('detail-modal');
  const claimForm = document.getElementById('claim-form');
  const claimAlert = document.getElementById('claim-alert');

  document.addEventListener('click', (e) => {
    const claimBtn = e.target.closest('.claim-trigger-btn');
    if (claimBtn) {
      const token = getToken();
      const user = getStoredUser();
      if (!token || !user) {
        window.location.href = `/login.html?redirect=${encodeURIComponent(window.location.pathname)}`;
        return;
      }

      const itemId = claimBtn.dataset.id;
      const item = currentItems.find((i) => i.id === itemId);
      if (!item || !claimModal) return;

      document.getElementById('claim-item-id').value = item.id;
      document.getElementById('claim-item-title').textContent = item.title;
      document.getElementById('claim-contact').value = `${user.email}${user.phone ? ' | ' + user.phone : ''}`;
      document.getElementById('claim-proof').value = '';
      if (claimAlert) claimAlert.innerHTML = '';
      claimModal.classList.add('open');
    }

    const detailBtn = e.target.closest('.details-trigger-btn');
    if (detailBtn && detailModal) {
      const itemId = detailBtn.dataset.id;
      const item = currentItems.find((i) => i.id === itemId);
      if (!item) return;

      const body = document.getElementById('detail-modal-body');
      body.innerHTML = `
        ${item.image_url ? `<img src="${escapeHtml(item.image_url)}" alt="${escapeHtml(item.title)}" style="width:100%; max-height:240px; object-fit:cover; border-radius:8px; margin-bottom:1rem;" />` : ''}
        <div style="display:flex; gap:0.5rem; margin-bottom:0.75rem;">
          <span class="badge badge-${escapeHtml(item.listing_type)}">${escapeHtml(item.listing_type)}</span>
          <span class="badge badge-${escapeHtml(item.status)}">${escapeHtml(item.status)}</span>
          <span class="badge" style="background:#f1f5f9; color:#334155;">${escapeHtml(item.category)}</span>
        </div>
        <h3 style="margin-bottom:0.5rem;">${escapeHtml(item.title)}</h3>
        <p style="color:var(--text-muted); margin-bottom:1rem;">${escapeHtml(item.description)}</p>
        <div style="background:#f8fafc; padding:0.85rem; border-radius:8px; font-size:0.9rem; display:grid; gap:0.4rem;">
          <div><strong>Campus Location:</strong> ${escapeHtml(item.location)}</div>
          <div><strong>Date Reported/Occurred:</strong> ${formatDate(item.item_date)}</div>
          <div><strong>Reported By:</strong> ${escapeHtml(item.reporter?.full_name || 'Campus Member')} (${escapeHtml(item.reporter?.student_id || 'Sai Univ')})</div>
        </div>
      `;
      detailModal.classList.add('open');
    }

    if (e.target.matches('.modal-close') || e.target.classList.contains('modal-backdrop')) {
      claimModal?.classList.remove('open');
      detailModal?.classList.remove('open');
    }
  });

  if (claimForm) {
    claimForm.addEventListener('submit', async (e) => {
      e.preventDefault();
      claimAlert.innerHTML = '';

      const submitBtn = claimForm.querySelector('button[type="submit"]');
      const item_id = document.getElementById('claim-item-id').value;
      const proof_details = document.getElementById('claim-proof').value.trim();
      const contact_info = document.getElementById('claim-contact').value.trim();

      try {
        submitBtn.disabled = true;
        submitBtn.textContent = 'Submitting Claim...';

        const data = await apiRequest('/api/claims', {
          method: 'POST',
          body: JSON.stringify({ item_id, proof_details, contact_info })
        });

        claimAlert.innerHTML = `<div class="alert alert-success">${escapeHtml(data.message)}</div>`;
        await fetchAndRenderItems();
        setTimeout(() => {
          claimModal.classList.remove('open');
        }, 1200);
      } catch (error) {
        claimAlert.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      } finally {
        submitBtn.disabled = false;
        submitBtn.textContent = 'Submit Claim';
      }
    });
  }
}

document.addEventListener('DOMContentLoaded', () => {
  loadCampusStats();
  fetchAndRenderItems();
  setupModals();

  const filterForm = document.getElementById('filter-form');
  const resetBtn = document.getElementById('reset-filters-btn');

  if (filterForm) {
    filterForm.addEventListener('submit', (e) => {
      e.preventDefault();
      fetchAndRenderItems();
    });

    ['filter-type', 'filter-category', 'filter-location', 'filter-sort'].forEach((id) => {
      document.getElementById(id)?.addEventListener('change', fetchAndRenderItems);
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener('click', () => {
      document.getElementById('filter-search').value = '';
      document.getElementById('filter-type').value = 'all';
      document.getElementById('filter-category').value = 'all';
      document.getElementById('filter-location').value = 'all';
      document.getElementById('filter-sort').value = 'newest';
      fetchAndRenderItems();
    });
  }
});

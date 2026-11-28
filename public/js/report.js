import { apiRequest, escapeHtml, formatDate } from './api.js';
import { requireAuth } from './auth.js';

let duplicateTimer = null;

/**
 * Custom Feature: Real-time Duplicate-Item Alert
 * Queries /api/items/duplicates when a user enters a title or category
 * so they are alerted immediately if a matching found/lost item already exists.
 */
async function checkDuplicateItems() {
  const alertContainer = document.getElementById('duplicate-alert-container');
  const listingType = document.getElementById('listing_type')?.value || 'lost';
  const category = document.getElementById('category')?.value || '';
  const title = document.getElementById('title')?.value.trim() || '';

  if (!alertContainer || !category) {
    if (alertContainer) alertContainer.innerHTML = '';
    return;
  }

  try {
    const params = new URLSearchParams({
      listing_type: listingType,
      category,
      title
    });

    const data = await apiRequest(`/api/items/duplicates?${params.toString()}`);
    const matches = data.matches || [];

    if (matches.length === 0) {
      alertContainer.innerHTML = '';
      return;
    }

    const oppositeLabel = listingType === 'lost' ? 'Found' : 'Lost';
    alertContainer.innerHTML = `
      <div class="duplicate-box">
        <h4>Potential Matching ${oppositeLabel} Item(s) Already Reported!</h4>
        <p style="font-size: 0.85rem; color: #78350f;">
          Before submitting a duplicate report, check if one of these existing campus listings matches your item:
        </p>
        <div class="duplicate-list">
          ${matches
            .map(
              (m) => `
              <div class="duplicate-match-item">
                <div>
                  <strong>${escapeHtml(m.title)}</strong>
                  <div style="color: var(--text-muted); font-size: 0.8rem;">
                    ${escapeHtml(m.location)} • ${formatDate(m.item_date)} • Status: <strong>${escapeHtml(m.status)}</strong>
                  </div>
                </div>
                <a href="/items.html" class="btn btn-outline btn-sm">View & Claim</a>
              </div>
            `
            )
            .join('')}
        </div>
      </div>
    `;
  } catch (error) {
    console.error('Duplicate check failed:', error);
  }
}

function scheduleDuplicateCheck() {
  clearTimeout(duplicateTimer);
  duplicateTimer = setTimeout(checkDuplicateItems, 350);
}

document.addEventListener('DOMContentLoaded', () => {
  const user = requireAuth();
  if (!user) return;

  const dateInput = document.getElementById('item_date');
  if (dateInput && !dateInput.value) {
    dateInput.value = new Date().toISOString().split('T')[0];
    dateInput.max = new Date().toISOString().split('T')[0];
  }

  document.getElementById('listing_type')?.addEventListener('change', scheduleDuplicateCheck);
  document.getElementById('category')?.addEventListener('change', scheduleDuplicateCheck);
  document.getElementById('title')?.addEventListener('input', scheduleDuplicateCheck);

  const fileInput = document.getElementById('image_file');
  const previewBox = document.getElementById('image-preview');
  if (fileInput && previewBox) {
    fileInput.addEventListener('change', () => {
      const file = fileInput.files[0];
      if (!file) {
        previewBox.innerHTML = '';
        return;
      }
      const reader = new FileReader();
      reader.onload = (e) => {
        previewBox.innerHTML = `<img src="${e.target.result}" alt="Preview" style="max-height:160px; border-radius:8px; margin-top:0.5rem; border:1px solid var(--border);" />`;
      };
      reader.readAsDataURL(file);
    });
  }

  const reportForm = document.getElementById('report-form');
  const alertBox = document.getElementById('report-alert');

  reportForm?.addEventListener('submit', async (e) => {
    e.preventDefault();
    alertBox.innerHTML = '';

    const submitBtn = reportForm.querySelector('button[type="submit"]');
    const formData = new FormData();
    formData.append('title', document.getElementById('title').value.trim());
    formData.append('listing_type', document.getElementById('listing_type').value);
    formData.append('category', document.getElementById('category').value);
    formData.append('location', document.getElementById('location').value);
    formData.append('item_date', document.getElementById('item_date').value);
    formData.append('description', document.getElementById('description').value.trim());

    const imageUrl = document.getElementById('image_url')?.value.trim();
    const hasFile = Boolean(fileInput && fileInput.files[0]);

    // The server prefers an uploaded file, so only send the URL when there is no file
    if (imageUrl && !hasFile) {
      formData.append('image_url', imageUrl);
    }

    if (hasFile) {
      formData.append('image', fileInput.files[0]);
    }

    try {
      submitBtn.disabled = true;
      submitBtn.textContent = 'Submitting Report...';

      const data = await apiRequest('/api/items', {
        method: 'POST',
        body: formData
      });

      alertBox.innerHTML = `<div class="alert alert-success">${escapeHtml(data.message)} Redirecting to your dashboard...</div>`;
      setTimeout(() => {
        window.location.href = '/dashboard.html';
      }, 1100);
    } catch (error) {
      alertBox.innerHTML = `<div class="alert alert-error">${escapeHtml(error.message)}</div>`;
      submitBtn.disabled = false;
      submitBtn.textContent = 'Submit Report';
    }
  });
});

const express = require('express');
const multer = require('multer');
const supabase = require('../config/supabase');
const { authenticateToken } = require('../middleware/authMiddleware');

const router = express.Router();

const ALLOWED_CATEGORIES = [
  'Electronics',
  'ID Cards/Wallets',
  'Books/Stationery',
  'Accessories',
  'Clothing',
  'Other'
];

// Configure multer memory storage (max 5MB image)
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      const err = new Error('Only image files (JPG, PNG, WEBP) are allowed.');
      err.statusCode = 400;
      return cb(err);
    }
    cb(null, true);
  }
});

/**
 * Uploads an image buffer to Supabase Storage if bucket exists,
 * or converts to a compact data URL fallback so images always render cleanly.
 */
async function handleImageUpload(file, fallbackUrl) {
  if (!file) {
    return fallbackUrl && fallbackUrl.trim() ? fallbackUrl.trim() : null;
  }

  const bucketName = process.env.SUPABASE_STORAGE_BUCKET || 'item-images';
  const safeExt = file.originalname.split('.').pop().replace(/[^a-zA-Z0-9]/g, '') || 'jpg';
  const filePath = `items/${Date.now()}-${Math.round(Math.random() * 1e6)}.${safeExt}`;

  try {
    const { error: uploadError } = await supabase.storage
      .from(bucketName)
      .upload(filePath, file.buffer, {
        contentType: file.mimetype,
        upsert: false
      });

    if (!uploadError) {
      const { data: publicUrlData } = supabase.storage
        .from(bucketName)
        .getPublicUrl(filePath);

      if (publicUrlData && publicUrlData.publicUrl) {
        return publicUrlData.publicUrl;
      }
    }
  } catch (_) {
    // Fall back to base64 data URI if Supabase Storage bucket is not yet created
  }

  const base64String = file.buffer.toString('base64');
  return `data:${file.mimetype};base64,${base64String}`;
}

/**
 * GET /api/items/stats
 * Returns overall campus statistics (used on Home & Admin Dashboard)
 */
router.get('/stats', async (req, res, next) => {
  try {
    const { data: items, error: itemsError } = await supabase
      .from('items')
      .select('listing_type, status');

    if (itemsError) throw itemsError;

    const { count: pendingClaimsCount, error: claimsError } = await supabase
      .from('claims')
      .select('id', { count: 'exact', head: true })
      .eq('status', 'pending');

    if (claimsError) throw claimsError;

    const stats = {
      totalItems: items.length,
      totalLost: items.filter((i) => i.listing_type === 'lost').length,
      totalFound: items.filter((i) => i.listing_type === 'found').length,
      openItems: items.filter((i) => i.status === 'open').length,
      claimedItems: items.filter((i) => i.status === 'claimed').length,
      resolvedItems: items.filter((i) => i.status === 'resolved').length,
      pendingClaims: pendingClaimsCount || 0
    };

    return res.status(200).json({ success: true, stats });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/items/duplicates
 * Custom Value-Add Feature:
 * Checks for existing opposite-type items (e.g., 'found' when reporting 'lost')
 * in the same category and optional keyword overlap.
 */
router.get('/duplicates', async (req, res, next) => {
  try {
    const { category, title = '', listing_type = 'lost' } = req.query;

    if (!category) {
      return res.status(200).json({ success: true, matches: [] });
    }

    const targetType = listing_type === 'lost' ? 'found' : 'lost';

    const { data: candidates, error } = await supabase
      .from('items')
      .select('id, title, listing_type, category, location, item_date, status, image_url, description')
      .eq('listing_type', targetType)
      .eq('category', category)
      .in('status', ['open', 'claimed'])
      .order('created_at', { ascending: false })
      .limit(10);

    if (error) throw error;

    const keywords = title
      .toLowerCase()
      .split(/\s+/)
      .filter((w) => w.length >= 3);

    let matches = candidates || [];

    if (keywords.length > 0) {
      const scored = matches
        .map((item) => {
          const text = `${item.title} ${item.description} ${item.location}`.toLowerCase();
          const score = keywords.reduce((acc, kw) => (text.includes(kw) ? acc + 1 : acc), 0);
          return { ...item, _score: score };
        })
        .sort((a, b) => b._score - a._score);

      const strongMatches = scored.filter((m) => m._score > 0);
      matches = (strongMatches.length > 0 ? strongMatches : scored).slice(0, 3);
    } else {
      matches = matches.slice(0, 3);
    }

    return res.status(200).json({
      success: true,
      matches
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/items/my
 * Returns all items reported by the currently authenticated user
 */
router.get('/my', authenticateToken, async (req, res, next) => {
  try {
    const { data: items, error } = await supabase
      .from('items')
      .select(`
        *,
        claims (
          id,
          claimant_id,
          proof_details,
          contact_info,
          status,
          reviewer_note,
          created_at,
          users:claimant_id (id, full_name, email, student_id)
        )
      `)
      .eq('user_id', req.user.id)
      .order('created_at', { ascending: false });

    if (error) throw error;

    return res.status(200).json({
      success: true,
      items: items || []
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/items
 * Retrieves items with keyword search, category/location/type/status filters, and date sorting
 */
router.get('/', async (req, res, next) => {
  try {
    const {
      search,
      type,
      category,
      location,
      status,
      sort = 'newest',
      limit
    } = req.query;

    let query = supabase
      .from('items')
      .select(`
        *,
        reporter:user_id (id, full_name, email, student_id)
      `);

    if (type && ['lost', 'found'].includes(type)) {
      query = query.eq('listing_type', type);
    }

    if (category && category !== 'all') {
      query = query.eq('category', category);
    }

    if (location && location !== 'all') {
      query = query.ilike('location', `%${location}%`);
    }

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    if (search && search.trim()) {
      // Strip characters that would break PostgREST's .or() filter grammar
      const term = search.trim().replace(/[,()*%]/g, ' ').trim();
      query = query.or(
        `title.ilike.%${term}%,description.ilike.%${term}%,location.ilike.%${term}%`
      );
    }

    const ascending = sort === 'oldest';
    query = query
      .order('item_date', { ascending })
      .order('created_at', { ascending });

    if (limit && !Number.isNaN(parseInt(limit, 10))) {
      query = query.limit(parseInt(limit, 10));
    }

    const { data: items, error } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      count: items ? items.length : 0,
      items: items || []
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/items/:id
 * Retrieves a single item by ID
 */
router.get('/:id', async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: item, error } = await supabase
      .from('items')
      .select(`
        *,
        reporter:user_id (id, full_name, email, student_id)
      `)
      .eq('id', id)
      .maybeSingle();

    if (error) throw error;

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.'
      });
    }

    return res.status(200).json({
      success: true,
      item
    });
  } catch (error) {
    next(error);
  }
});

/**
 * POST /api/items
 * Creates a new lost or found item report (supports multipart/form-data or JSON)
 */
router.post('/', authenticateToken, upload.single('image'), async (req, res, next) => {
  try {
    const {
      title,
      listing_type,
      category,
      description,
      location,
      item_date,
      image_url
    } = req.body;

    if (!title || !listing_type || !category || !description || !location || !item_date) {
      return res.status(400).json({
        success: false,
        message: 'All required fields (title, listing_type, category, description, location, item_date) must be provided.'
      });
    }

    if (!['lost', 'found'].includes(listing_type)) {
      return res.status(400).json({
        success: false,
        message: 'Listing type must be either "lost" or "found".'
      });
    }

    if (!ALLOWED_CATEGORIES.includes(category)) {
      return res.status(400).json({
        success: false,
        message: `Invalid category. Allowed categories: ${ALLOWED_CATEGORIES.join(', ')}`
      });
    }

    const finalImageUrl = await handleImageUpload(req.file, image_url);

    const { data: createdItem, error } = await supabase
      .from('items')
      .insert([
        {
          user_id: req.user.id,
          title: title.trim(),
          listing_type,
          category,
          description: description.trim(),
          location: location.trim(),
          item_date,
          image_url: finalImageUrl,
          status: 'open'
        }
      ])
      .select(`
        *,
        reporter:user_id (id, full_name, email, student_id)
      `)
      .single();

    if (error) throw error;

    return res.status(201).json({
      success: true,
      message: `${listing_type === 'lost' ? 'Lost' : 'Found'} item reported successfully.`,
      item: createdItem
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PUT /api/items/:id
 * Updates an item (permitted for the item owner or an admin)
 */
router.put('/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: existingItem, error: fetchError } = await supabase
      .from('items')
      .select('*')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!existingItem) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.'
      });
    }

    const isOwner = existingItem.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to edit this item.'
      });
    }

    const updates = {};
    const {
      title,
      listing_type,
      category,
      description,
      location,
      item_date,
      status,
      image_url
    } = req.body;

    if (title !== undefined) updates.title = title.trim();
    if (listing_type !== undefined) {
      if (!['lost', 'found'].includes(listing_type)) {
        return res.status(400).json({ success: false, message: 'Invalid listing type.' });
      }
      updates.listing_type = listing_type;
    }
    if (category !== undefined) {
      if (!ALLOWED_CATEGORIES.includes(category)) {
        return res.status(400).json({ success: false, message: 'Invalid category.' });
      }
      updates.category = category;
    }
    if (description !== undefined) updates.description = description.trim();
    if (location !== undefined) updates.location = location.trim();
    if (item_date !== undefined) updates.item_date = item_date;
    if (image_url !== undefined) updates.image_url = image_url ? image_url.trim() : null;
    if (status !== undefined) {
      if (!['open', 'claimed', 'resolved'].includes(status)) {
        return res.status(400).json({ success: false, message: 'Invalid item status.' });
      }
      updates.status = status;
    }

    const { data: updatedItem, error: updateError } = await supabase
      .from('items')
      .update(updates)
      .eq('id', id)
      .select()
      .single();

    if (updateError) throw updateError;

    return res.status(200).json({
      success: true,
      message: 'Item updated successfully.',
      item: updatedItem
    });
  } catch (error) {
    next(error);
  }
});

/**
 * DELETE /api/items/:id
 * Deletes an item (permitted for the item owner or an admin)
 */
router.delete('/:id', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;

    const { data: existingItem, error: fetchError } = await supabase
      .from('items')
      .select('id, user_id')
      .eq('id', id)
      .maybeSingle();

    if (fetchError) throw fetchError;

    if (!existingItem) {
      return res.status(404).json({
        success: false,
        message: 'Item not found.'
      });
    }

    const isOwner = existingItem.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'You are not authorized to delete this item.'
      });
    }

    const { error: deleteError } = await supabase
      .from('items')
      .delete()
      .eq('id', id);

    if (deleteError) throw deleteError;

    return res.status(200).json({
      success: true,
      message: 'Item deleted successfully.'
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

const express = require('express');
const supabase = require('../config/supabase');
const { authenticateToken, requireAdmin } = require('../middleware/authMiddleware');

const router = express.Router();

/**
 * POST /api/claims
 * Submits a new ownership/recovery claim on a lost or found item
 */
router.post('/', authenticateToken, async (req, res, next) => {
  try {
    const { item_id, proof_details, contact_info } = req.body;

    if (!item_id || !proof_details || !contact_info) {
      return res.status(400).json({
        success: false,
        message: 'Item ID, proof of ownership details, and contact information are required.'
      });
    }

    if (proof_details.trim().length < 10) {
      return res.status(400).json({
        success: false,
        message: 'Please provide at least 10 characters describing proof of ownership or recovery details.'
      });
    }

    // Verify item exists and is open for claims
    const { data: item, error: itemError } = await supabase
      .from('items')
      .select('id, user_id, title, status')
      .eq('id', item_id)
      .maybeSingle();

    if (itemError) throw itemError;

    if (!item) {
      return res.status(404).json({
        success: false,
        message: 'The requested item does not exist.'
      });
    }

    if (item.user_id === req.user.id) {
      return res.status(400).json({
        success: false,
        message: 'You cannot submit a claim on your own reported item.'
      });
    }

    if (item.status === 'resolved') {
      return res.status(400).json({
        success: false,
        message: 'This item has already been resolved and is closed for new claims.'
      });
    }

    // Check if user already submitted a claim for this item
    const { data: existingClaim, error: dupError } = await supabase
      .from('claims')
      .select('id')
      .eq('item_id', item_id)
      .eq('claimant_id', req.user.id)
      .maybeSingle();

    if (dupError) throw dupError;

    if (existingClaim) {
      return res.status(409).json({
        success: false,
        message: 'You have already submitted a claim for this item. Track its status in your Dashboard.'
      });
    }

    const { data: createdClaim, error: insertError } = await supabase
      .from('claims')
      .insert([
        {
          item_id,
          claimant_id: req.user.id,
          proof_details: proof_details.trim(),
          contact_info: contact_info.trim(),
          status: 'pending'
        }
      ])
      .select()
      .single();

    if (insertError) throw insertError;

    // Move item status from 'open' -> 'claimed' when a claim is submitted
    if (item.status === 'open') {
      await supabase
        .from('items')
        .update({ status: 'claimed' })
        .eq('id', item_id);
    }

    return res.status(201).json({
      success: true,
      message: 'Claim submitted successfully! Track approval updates in your dashboard.',
      claim: createdClaim
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/claims/my
 * Lists claims submitted by the logged-in user AND claims received on their reported items
 */
router.get('/my', authenticateToken, async (req, res, next) => {
  try {
    // 1. Claims submitted by this user
    const { data: submittedClaims, error: subError } = await supabase
      .from('claims')
      .select(`
        *,
        item:item_id (
          id,
          title,
          listing_type,
          category,
          location,
          item_date,
          status,
          image_url
        )
      `)
      .eq('claimant_id', req.user.id)
      .order('created_at', { ascending: false });

    if (subError) throw subError;

    // 2. Claims received on items owned by this user
    const { data: userItems, error: itemsError } = await supabase
      .from('items')
      .select('id')
      .eq('user_id', req.user.id);

    if (itemsError) throw itemsError;

    const itemIds = (userItems || []).map((i) => i.id);
    let receivedClaims = [];

    if (itemIds.length > 0) {
      const { data: recData, error: recError } = await supabase
        .from('claims')
        .select(`
          *,
          item:item_id (id, title, listing_type, category, location, status),
          claimant:claimant_id (id, full_name, email, student_id)
        `)
        .in('item_id', itemIds)
        .order('created_at', { ascending: false });

      if (recError) throw recError;
      receivedClaims = recData || [];
    }

    return res.status(200).json({
      success: true,
      submittedClaims: submittedClaims || [],
      receivedClaims
    });
  } catch (error) {
    next(error);
  }
});

/**
 * GET /api/claims
 * Admin-only endpoint to inspect all claims across the campus
 */
router.get('/', authenticateToken, requireAdmin, async (req, res, next) => {
  try {
    const { status } = req.query;

    let query = supabase
      .from('claims')
      .select(`
        *,
        item:item_id (
          id,
          title,
          listing_type,
          category,
          location,
          status,
          user_id
        ),
        claimant:claimant_id (
          id,
          full_name,
          email,
          student_id,
          phone
        )
      `)
      .order('created_at', { ascending: false });

    if (status && status !== 'all') {
      query = query.eq('status', status);
    }

    const { data: claims, error } = await query;

    if (error) throw error;

    return res.status(200).json({
      success: true,
      claims: claims || []
    });
  } catch (error) {
    next(error);
  }
});

/**
 * PATCH /api/claims/:id/status
 * Approve or reject a claim (allowed for item owner or admin).
 * Automatically updates item status:
 *   - approved -> item becomes 'resolved' (and other pending claims are rejected)
 *   - rejected -> if no other pending/approved claims remain, item reverts to 'open'
 */
router.patch('/:id/status', authenticateToken, async (req, res, next) => {
  try {
    const { id } = req.params;
    const { status, reviewer_note } = req.body;

    if (!['approved', 'rejected'].includes(status)) {
      return res.status(400).json({
        success: false,
        message: 'Status must be either "approved" or "rejected".'
      });
    }

    const { data: claim, error: claimError } = await supabase
      .from('claims')
      .select(`
        *,
        item:item_id (id, user_id, title, status)
      `)
      .eq('id', id)
      .maybeSingle();

    if (claimError) throw claimError;

    if (!claim) {
      return res.status(404).json({
        success: false,
        message: 'Claim not found.'
      });
    }

    const isItemOwner = claim.item && claim.item.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin';

    if (!isItemOwner && !isAdmin) {
      return res.status(403).json({
        success: false,
        message: 'Only the item reporter or a campus administrator can review this claim.'
      });
    }

    const { data: updatedClaim, error: updateClaimError } = await supabase
      .from('claims')
      .update({
        status,
        reviewer_note: reviewer_note ? reviewer_note.trim() : null
      })
      .eq('id', id)
      .select()
      .single();

    if (updateClaimError) throw updateClaimError;

    if (status === 'approved') {
      await supabase
        .from('items')
        .update({ status: 'resolved' })
        .eq('id', claim.item_id);

      await supabase
        .from('claims')
        .update({
          status: 'rejected',
          reviewer_note: 'Another ownership claim was verified and approved for this item.'
        })
        .eq('item_id', claim.item_id)
        .neq('id', id)
        .eq('status', 'pending');
    } else if (status === 'rejected') {
      const { data: remainingClaims } = await supabase
        .from('claims')
        .select('id, status')
        .eq('item_id', claim.item_id)
        .in('status', ['pending', 'approved']);

      if (!remainingClaims || remainingClaims.length === 0) {
        await supabase
          .from('items')
          .update({ status: 'open' })
          .eq('id', claim.item_id);
      }
    }

    return res.status(200).json({
      success: true,
      message: `Claim has been ${status}.`,
      claim: updatedClaim
    });
  } catch (error) {
    next(error);
  }
});

module.exports = router;

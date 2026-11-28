-- ============================================================================
-- Sai University Campus Lost and Found Portal - Seed Data
-- ============================================================================
-- Demo Credentials:
--   Admin:     admin@saiuniversity.edu.in                  / Admin@123
--   Student 1: ujwalthoufidhsk@gmail.com                   / Student@123
--   Student 2: ananya.r-29@scds.saiuniversity.edu.in     / Student@123
-- ============================================================================

INSERT INTO users (id, full_name, email, password_hash, student_id, phone, role)
VALUES
    (
        '11111111-1111-1111-1111-111111111111',
        'Campus Security & Admin',
        'admin@saiuniversity.edu.in',
        '$2a$10$kqLadvACLjkzGrHSyhzLqenvpiqHzclor48XJ2s6QxXgrROV2cEqG',
        'ADMIN-001',
        '+91-9840011001',
        'admin'
    ),
    (
        '22222222-2222-2222-2222-222222222222',
        'Khadar Ujwal Thoufidh Shaik',
        'ujwalthoufidhsk@gmail.com',
        '$2a$10$2gMks//NMhF9IbVI1Vo1qex6UotepHQLVU5/ljnIqZk/lLByNTZdi',
        'SCDS2025031',
        '+91-9840022002',
        'student'
    ),
    (
        '33333333-3333-3333-3333-333333333333',
        'Ananya Ramanathan',
        'ananya.r-29@scds.saiuniversity.edu.in',
        '$2a$10$2gMks//NMhF9IbVI1Vo1qex6UotepHQLVU5/ljnIqZk/lLByNTZdi',
        'SCDS2025014',
        '+91-9840033003',
        'student'
    )
ON CONFLICT (email) DO NOTHING;

-- Insert 14 realistic Sai University campus lost & found items
INSERT INTO items (id, user_id, title, listing_type, category, description, location, item_date, image_url, status)
VALUES
    (
        'aaaaaaaa-0001-0001-0001-000000000001',
        '22222222-2222-2222-2222-222222222222',
        'Sony WH-1000XM4 Wireless Headphones (Black)',
        'lost',
        'Electronics',
        'Matte black over-ear noise-canceling headphones inside a dark grey hard carrying case with a short USB-C charging cable. Left after the Web Technology lecture.',
        'Academic Block A - Room 204',
        CURRENT_DATE - INTERVAL '1 day',
        'https://images.unsplash.com/photo-1505740420928-5e560c06d30e?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000002',
        '33333333-3333-3333-3333-333333333333',
        'Black Over-Ear Sony Headphones in Grey Case',
        'found',
        'Electronics',
        'Found a pair of black Sony wireless headphones in a zippered grey travel pouch on the second-row desk in Academic Block A.',
        'Academic Block A - Room 204',
        CURRENT_DATE - INTERVAL '1 day',
        'https://images.unsplash.com/photo-1583394838336-acd977736f90?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000003',
        '33333333-3333-3333-3333-333333333333',
        'Sai University Student ID Card & Blue Lanyard',
        'found',
        'ID Cards/Wallets',
        'Found a Sai University SCDS student smart ID card attached to a navy blue campus lanyard near the central checkout desk.',
        'Central Library - Ground Floor',
        CURRENT_DATE - INTERVAL '2 days',
        'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000004',
        '22222222-2222-2222-2222-222222222222',
        'Tan Leather Bi-Fold Wallet',
        'lost',
        'ID Cards/Wallets',
        'Slim tan leather wallet containing metro card, bank debit card, and library slip. Dropped around lunch hour.',
        'Campus Cafeteria & Dining Hall',
        CURRENT_DATE - INTERVAL '2 days',
        'https://images.unsplash.com/photo-1627123424574-724758594e93?auto=format&fit=crop&w=800&q=80',
        'claimed'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000005',
        '11111111-1111-1111-1111-111111111111',
        'Apple AirPods Pro (2nd Gen) Charging Case',
        'found',
        'Electronics',
        'White AirPods Pro case with a clear silicone protective cover and a small carabiner clip. Handed over to security desk.',
        'Computer Science Lab 2',
        CURRENT_DATE - INTERVAL '3 days',
        'https://images.unsplash.com/photo-1600294037681-c80b4cb5b434?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000006',
        '22222222-2222-2222-2222-222222222222',
        'Computer Networking: A Top-Down Approach (8th Ed.)',
        'lost',
        'Books/Stationery',
        'Hardcover textbook by Kurose and Ross with blue sticky tabs on Chapters 3 and 4 and name written on the inside cover.',
        'Central Library - Reading Hall',
        CURRENT_DATE - INTERVAL '4 days',
        'https://images.unsplash.com/photo-1544716278-ca5e3f4abd8c?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000007',
        '33333333-3333-3333-3333-333333333333',
        'Casio fx-991EX ClassWiz Scientific Calculator',
        'found',
        'Books/Stationery',
        'Black Casio scientific calculator with slide-on hard cover found near the seminar podium after the algorithms quiz.',
        'Auditorium & Seminar Hall',
        CURRENT_DATE - INTERVAL '4 days',
        'https://images.unsplash.com/photo-1587145820266-a5951ee6f620?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000008',
        '22222222-2222-2222-2222-222222222222',
        'Hydro Flask 32oz Insulated Steel Bottle (Olive Green)',
        'lost',
        'Accessories',
        'Olive green stainless steel water bottle with a black straw lid and two hexagonal developer stickers near the base.',
        'Sports Complex & Indoor Court',
        CURRENT_DATE - INTERVAL '5 days',
        'https://images.unsplash.com/photo-1602143407151-7111542de6e8?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000009',
        '11111111-1111-1111-1111-111111111111',
        'Navy Blue Zip-Up Hoodie (Size L)',
        'found',
        'Clothing',
        'Cotton navy blue zip hoodie left on the spectator bleachers during the evening basketball practice.',
        'Sports Complex & Indoor Court',
        CURRENT_DATE - INTERVAL '6 days',
        'https://images.unsplash.com/photo-1556821840-3a63f95609a7?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000010',
        '33333333-3333-3333-3333-333333333333',
        'Silver Rimless Prescription Eyeglasses in Hard Case',
        'found',
        'Accessories',
        'Lightweight titanium rimless glasses inside a dark blue velvet clamshell case with a microfiber cleaning cloth.',
        'Academic Block B - Lounge',
        CURRENT_DATE - INTERVAL '7 days',
        'https://images.unsplash.com/photo-1574258495973-f010dfbb5371?auto=format&fit=crop&w=800&q=80',
        'resolved'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000011',
        '22222222-2222-2222-2222-222222222222',
        'Dell 65W USB-C Laptop Charger',
        'lost',
        'Electronics',
        'Black Dell USB-C power adapter with Velcro cable strap. Left plugged into the wall socket near Workstation 12.',
        'Computer Science Lab 1',
        CURRENT_DATE - INTERVAL '8 days',
        'https://images.unsplash.com/photo-1583863788434-e58a36330cf0?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000012',
        '33333333-3333-3333-3333-333333333333',
        'Keychain with Two Brass Keys & Red Tag',
        'found',
        'Other',
        'Set of two brass hostel/locker keys on a silver ring with a rectangular red plastic tag labeled "B-14".',
        'Student Hostel Block',
        CURRENT_DATE - INTERVAL '9 days',
        'https://images.unsplash.com/photo-1582139329536-e7284fece509?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000013',
        '22222222-2222-2222-2222-222222222222',
        'Grey Canvas Laptop Backpack (15.6 inch)',
        'lost',
        'Accessories',
        'Charcoal grey water-resistant backpack containing two spiral notebooks and a stainless steel ruler.',
        'Main Gate & Shuttle Stop',
        CURRENT_DATE - INTERVAL '10 days',
        'https://images.unsplash.com/photo-1553062407-98eeb64c6a62?auto=format&fit=crop&w=800&q=80',
        'open'
    ),
    (
        'aaaaaaaa-0001-0001-0001-000000000014',
        '11111111-1111-1111-1111-111111111111',
        'Sandisk 128GB Dual Drive USB-C Flash Drive',
        'found',
        'Electronics',
        'Silver swivel metal flash drive found plugged into the smart lectern PC after morning presentations.',
        'Academic Block B - Room 105',
        CURRENT_DATE - INTERVAL '11 days',
        'https://images.unsplash.com/photo-1597872200969-2b65d56bd16b?auto=format&fit=crop&w=800&q=80',
        'resolved'
    )
ON CONFLICT (id) DO NOTHING;

-- Insert sample claims to demonstrate claim lifecycle
INSERT INTO claims (id, item_id, claimant_id, proof_details, contact_info, status, reviewer_note)
VALUES
    (
        'bbbbbbbb-0001-0001-0001-000000000001',
        'aaaaaaaa-0001-0001-0001-000000000004',
        '33333333-3333-3333-3333-333333333333',
        'I found this tan wallet near Table 6 in the cafeteria and turned it in at the reception desk. Inside is a Chennai Metro card ending in 4821.',
        'ananya.r-29@scds.saiuniversity.edu.in | +91-9840033003',
        'pending',
        NULL
    ),
    (
        'bbbbbbbb-0001-0001-0001-000000000002',
        'aaaaaaaa-0001-0001-0001-000000000010',
        '22222222-2222-2222-2222-222222222222',
        'My prescription is -2.25 cylindrical in the left eye and -2.00 in the right eye; the blue case has my initials S.H. written inside the hinge.',
        'sivaharsha.s-29@scds.saiuniversity.edu.in | +91-9840022002',
        'approved',
        'Verified prescription and initials with campus security.'
    )
ON CONFLICT (item_id, claimant_id) DO NOTHING;

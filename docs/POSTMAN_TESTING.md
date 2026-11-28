# Postman API Testing Evidence

The assignment requires at least **eight** tested API cases covering successful requests, invalid input, item retrieval and updates, claim submission and unauthorised access. This collection contains **31** requests and **70 automated assertions** across five folders. The collection was verified with Newman against the running app: 31 requests, 70 assertions, 0 failures.

## How to run it

1. Start the backend (`npm start`) or use your Render URL.

2. In Postman: **Import** → select `docs/postman_collection.json`.

3. Click the collection → **Variables** tab → set `baseUrl`:
   - local: `http://localhost:3000`
   - deployed: `https://your-app.onrender.com`
4. Click **Run** on the collection, keep the folder order 01 → 05, and press **Run Campus Lost and Found API**.

Run the folders **in order** — requests capture `token`, `claimantToken`, `adminToken`, `itemId` and `claimId` into collection variables as they execute, so later folders depend on earlier ones.

**Important:** folder 02 registers `ananya.r-29@scds.saiuniversity.edu.in`. On a second run against the same database that email already exists, so the *Register student (valid)* request will return `409` instead of `201` and `{{token}}` will not be refreshed. Either log in first (request *Login (valid credentials)*) or re-run `seed.sql` before a fresh recording.

## Capturing evidence for the report

You need screenshots showing the request, the response and the passing tests. For each folder:

1. Click a request, hit **Send**.

2. In the lower pane open the **Test Results** tab (green *PASS* rows).

3. Screenshot the whole Postman window: method + URL on top, response body in the middle, test results at the bottom.

4. Save as `postman-01-auth.png`, `postman-02-items.png`, … and put them in the *Testing* chapter of the report.

A single **Collection Runner** summary screenshot (all 31 requests, pass count) is the strongest single piece of evidence — include that first.


## Test case register

| # | Folder | Method | Endpoint | Auth | Expected | Case name |
|---|---|---|---|---|---|---|
| 1 | 01 | GET | `/api/health` | — | 200 | Health check |
| 2 | 01 | GET | `/api/items` | — | 200 | Browse items (public) |
| 3 | 02 | POST | `/api/auth/register` | — | 201 | Register student (valid) |
| 4 | 02 | POST | `/api/auth/register` | — | 409 | Register duplicate email |
| 5 | 02 | POST | `/api/auth/register` | — | 400 | Register invalid email |
| 6 | 02 | POST | `/api/auth/register` | — | 201 | Register second student (claimant) |
| 7 | 02 | POST | `/api/auth/login` | — | 200 | Login (valid credentials) |
| 8 | 02 | POST | `/api/auth/login` | — | 401 | Login (wrong password) |
| 9 | 02 | POST | `/api/auth/login` | — | 200 | Login as admin |
| 10 | 02 | GET | `/api/auth/me` | `{{token}}` | 200 | Current profile (protected) |
| 11 | 03 | POST | `/api/items` | `{{token}}` | 201 | Create lost item (valid) |
| 12 | 03 | POST | `/api/items` | `{{token}}` | 400 | Create item with invalid category |
| 13 | 03 | POST | `/api/items` | `{{token}}` | 400 | Create item with missing fields |
| 14 | 03 | GET | `/api/items?search=casio` | — | 200 | Search by keyword |
| 15 | 03 | GET | `/api/items?type=found&category=Electronics&sort=oldest` | — | 200 | Filter by type, category and sort |
| 16 | 03 | GET | `/api/items/{{itemId}}` | — | 200 | Get single item by id |
| 17 | 03 | GET | `/api/items/99999999-9999-4999-8999-999999999999` | — | 404 | Get unknown item id |
| 18 | 03 | PUT | `/api/items/{{itemId}}` | `{{token}}` | 200 | Update own item |
| 19 | 03 | GET | `/api/items/stats` | — | 200 | Dashboard statistics |
| 20 | 03 | GET | `/api/items/duplicates?category=Accessories&listing_type=lost&title=watch` | — | 200 | Duplicate-item check (custom feature) |
| 21 | 04 | POST | `/api/claims` | `{{claimantToken}}` | 201 | Submit claim (valid) |
| 22 | 04 | POST | `/api/claims` | `{{token}}` | 400 | Claim your own item |
| 23 | 04 | POST | `/api/claims` | `{{claimantToken}}` | 400 | Claim with too-short proof |
| 24 | 04 | GET | `/api/claims/my` | `{{token}}` | 200 | My claims (submitted + received) |
| 25 | 04 | PATCH | `/api/claims/{{claimId}}/status` | `{{token}}` | 200 | Approve claim (item owner) |
| 26 | 04 | GET | `/api/claims` | `{{adminToken}}` | 200 | All claims (admin only) |
| 27 | 05 | POST | `/api/items` | — | 401 | Create item without token |
| 28 | 05 | GET | `/api/auth/me` | — | 401 | Profile with tampered token |
| 29 | 05 | GET | `/api/claims` | `{{claimantToken}}` | 403 | All claims as a student |
| 30 | 05 | DELETE | `/api/items/{{itemId}}` | `{{claimantToken}}` | 403 | Delete someone else's item |
| 31 | 05 | GET | `/api/does-not-exist` | — | 404 | Unknown API route |

### Coverage against the marking scheme

| Required case type | Covered by request # |
|---|---|
| Successful requests | 1, 2, 3, 7, 9, 10, 11, 16, 18, 19, 21, 24, 25, 26 |
| Invalid input | 5, 12, 13, 22, 23 |
| Item retrieval | 2, 14, 15, 16, 17 |
| Item updates | 18 |
| Claim submission | 21 |
| Unauthorised access | 27, 28, 29, 30 |
| Duplicate handling | 4 (duplicate email), 22 (duplicate claim) |
| Search, filters and date sorting | 14, 15 |
| Statistics and the custom duplicate-item feature | 19, 20 |
| Full claim lifecycle (submit → approve → item resolved) | 21 → 25 |
| Centralised error handling | 17, 31 |

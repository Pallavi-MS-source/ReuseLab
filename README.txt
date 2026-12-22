REUSELAB - ADMIN / STUDENT WORKFLOW
===================================

This project keeps the existing reuselab folder and existing file names. New pages:
- admin-login.html : separate Admin sign-in
- admin.html : Admin booking, issue and return dashboard

DATABASE SETUP (WAMP / MySQL)
1. Start WAMP and make sure MySQL is running.
2. Open VS Code terminal in the folder containing n1.js and db1.js.
3. Run: npm install
4. Run: node db1.js
   This creates the reuse database and users, components, reservations and returns tables.
   It also creates the predefined Admin account if missing.
5. Run: node n1.js
6. Open http://localhost:9000

PREDEFINED ADMIN LOGIN
Email: admin@reuselab.com
Password: Admin@123

Change this demo password before real use. db1.js can also take environment variables
REUSELAB_ADMIN_EMAIL and REUSELAB_ADMIN_PASSWORD when creating/updating the Admin account.
MySQL defaults in db1.js and n1.js are localhost / root / blank password / port 3306.
Change both files if your WAMP MySQL settings differ.

USER RULES
- Student registration always writes role='student'. There is no role selector.
- Admin is seeded by db1.js and signs in only through admin-login.html.
- Only Admin API access can add components, approve/reject requests, issue items and confirm returns.
- Student booking requests are Pending and do not reduce inventory.
- Admin approves a request. When the student physically collects the item, Admin clicks
  "Mark Collected / Issue"; this reduces available stock.
- When the student physically returns the item, Admin clicks "Confirm Return"; this
  records the return and restores available stock.
- Student My Bookings displays request and issue/return statuses.

IMPORTANT
- Run db1.js once for initial setup (or after adding a fresh database). It does not drop existing data.
- Run only n1.js to start the website.
- The MySQL database itself is stored in your WAMP/MySQL server; database.sql is also included
  as a manual schema script.
- Existing old bookings may retain their old status values. New requests use Pending/Approved/
  Rejected/Issued/Returned.
- The default Admin password is for local development only. Use a unique password and a strong
  SESSION_SECRET before deployment.

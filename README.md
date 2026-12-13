# AUNV Loans

A clean, responsive loan-management dashboard built with HTML, CSS and vanilla JavaScript.

## Features
- Overview cards for total principal, outstanding balance, interest received and active loans
- Create and edit borrower loan records
- Monthly or flat interest calculation
- Record payments and automatically close a fully paid loan
- Extend loan duration by months
- Reopen, close or delete a loan
- Search and filter loan records
- Payment history
- Export loan and payment registers as CSV
- Responsive desktop and mobile layout
- Local browser persistence using localStorage

## Run locally
Open `index.html` in a browser, or use the VS Code Live Server extension.

## Important data and security note
This repository currently contains a **front-end prototype**. Records are stored in the current browser using localStorage. They do not sync between devices, are not backed up to a server, and are not protected by a real administrator login. Do not use it as the sole store for real customer or financial records.

Before production use, connect a backend such as Supabase (PostgreSQL + Auth + Storage), enable row-level security, add a verified administrator role, validate all calculations server-side, and configure backups. Never put service-role keys or passwords in browser code.

## Deploy
This is a static site and can be deployed using GitHub Pages or Vercel. The entry point is `index.html`.

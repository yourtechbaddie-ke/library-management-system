# Midnight Library — 5–7 Minute Capstone Demo Script

## 0:00–0:40 — Introduction
Introduce Midnight Library as a single Next.js/React application with a NestJS API and Firebase Cloud Firestore. Explain that the catalogue retrieves real published works from Project Gutenberg metadata through Gutendex and does not use a seeded demo catalogue.

## 0:40–1:40 — Live catalogue and book detail
- Open the homepage and show the live titles and subject filters.
- Search for a known published title.
- Open a book detail page.
- Explain the source attribution and conservative public-domain-candidate label.
- Open the official Project Gutenberg book landing page.

## 1:40–2:30 — Patron account and reading list
- Register or sign in as a patron.
- Save a title to the reading list.
- Refresh and show that the reading list persists in the browser.
- Remove a saved title.

## 2:30–3:30 — Borrow tracking
- Submit a book access request.
- Open My Library and show the request status.
- Explain that the API derives the member identity from the verified JWT.

## 3:30–4:20 — Study-space booking
- Show active study spaces.
- Create a valid reservation.
- Explain that overlapping reservations are rejected by a Firestore transaction and adjacent slots are allowed.

## 4:20–5:30 — Librarian operations
- Sign in as the librarian.
- Show the book request queue and update a request status.
- Show bookings.
- Add a study space and a subject label.

## 5:30–6:30 — Advanced feature: reviews and star ratings
- Open a book detail page.
- Submit a one-to-five-star rating and optional comment.
- Refresh and show the persisted review and average rating.
- Explain that each patron has one review per book and can update it.

## 6:30–7:00 — Architecture and quality
Briefly show the system design, Firestore collections, security rules, CI and Firestore Emulator tests. Close with the live website and API health endpoint.

Only demonstrate flows tested on the deployed version. If a service is unavailable, state that clearly and do not substitute mock data.
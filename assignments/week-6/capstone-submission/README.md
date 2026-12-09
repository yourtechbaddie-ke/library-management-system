# Week 6 — Capstone Submission

**Official application:** Midnight Library  
**Frontend:** one official Next.js 16 / React 19 application in the repository root (`app/`)  
**Backend:** NestJS REST API in `api/`  
**Database:** Firebase Cloud Firestore  
**Live catalogue:** Project Gutenberg metadata through Gutendex  
**Advanced feature:** Book reviews and star ratings  
**Completion arrangement:** Individual submission, with lecturer approval.

## Submission documents

- [System design](SYSTEM_DESIGN.md)\n- [Public-domain book rights research](BOOK_RIGHTS.md)
- [Deployment and verification](DEPLOYMENT.md)
- [Individual contribution record](CONTRIBUTIONS.md)
- [5–7 minute demo script](DEMO_SCRIPT.md)
- [Testing strategy and coverage map](TESTING.md)\n- [Assignment requirements traceability](REQUIREMENTS_TRACEABILITY.md)
- [Root project README](../../../README.md)

## Implementation source

The actual application source remains in the repository root and the `api/` directory. This folder is the Week 6 submission documentation and evidence index; it does not duplicate application source code.

## Required evidence checklist

- [ ] Passing GitHub Actions CI run for the final capstone commit.
- [ ] Firestore-backed API deployed and `GET /api/health` returns healthy.
- [ ] Official Next.js frontend deployed and accessible.
- [ ] Live catalogue search shows actual published titles, not seeded sample data.
- [ ] Patron registration/login and reading list checked.
- [ ] Borrow request and librarian status update checked.
- [ ] Study-space booking and overlap rejection checked.
- [ ] Book review and star-rating persistence checked.
- [ ] Patron access to librarian-only routes rejected.
- [ ] Genuine screenshots saved in [screenshots/](screenshots/README.md).
- [ ] Final demo rehearsed using DEMO_SCRIPT.md.

Do not mark a checkbox complete until the corresponding deployed flow has been manually tested.

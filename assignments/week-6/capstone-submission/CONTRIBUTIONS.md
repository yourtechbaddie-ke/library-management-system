# Individual Contribution Record — Week 6 Capstone

## Completion arrangement

This capstone is completed individually with the lecturer's approval. The repository therefore records one author and does not claim multiple contributors, teammate reviews or collaboration that did not occur. The lecturer-approved individual arrangement is documented as an exception to the group-work guidance in the assignment brief.

## Work areas

| Area | Individual contribution |
|---|---|
| Requirements and planning | Reviewed the capstone brief, selected the single official Next.js frontend and confirmed book reviews/star ratings as the advanced feature. |
| System design | Defined the Next.js → NestJS → Firebase Firestore architecture, collection model, trust boundaries and deployment topology. |
| Frontend | Integrated the official Next.js/React patron catalogue, book details, reading list, authentication views, member activity, study-space booking and librarian workspace. |
| Backend | Implemented NestJS services and REST endpoints for accounts, live catalogue access, borrow requests, bookings, spaces, reviews and librarian operations. |
| Database | Migrated the capstone API's persistence layer to Firebase Cloud Firestore; configured Firestore rules, indexes and emulator-based testing. |
| Live catalogue | Integrated Gutendex metadata from Project Gutenberg; removed the seeded demonstration catalogue from the capstone runtime and added conservative public-domain screening. |
| Security | Implemented bcrypt password hashing, JWT authentication, API-side role guards, HTTP-only sessions and server-only Firebase credentials. |
| Testing | Added unit tests for live catalogue filtering, borrow request safeguards, review persistence, booking overlap and fine calculation; added Firestore Emulator e2e coverage. |
| Documentation | Authored README, system design, deployment guide, test strategy, demo script and submission evidence. |

## Git workflow

A dedicated capstone branch and pull request are used to isolate changes from the earlier weekly folders. Automated CI provides repeatable build and test evidence. The Week 5 snapshot is verified independently against the base branch.

## Evidence and honesty

The final submission must include the actual GitHub pull request, passing CI run, deployed frontend and API URLs, real screenshots and completed manual smoke-test record. A pending Firebase project setup or an unverified deployment must be recorded as pending rather than described as complete.

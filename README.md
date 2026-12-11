# Interview Prep Tracker

Interview Prep Tracker is a local React app for organizing upcoming interviews and practicing
questions selected for each interview. It uses a Node/Express server and a file-backed SQLite
database.

## Setup and start

From the repository root, install the dependencies:

```sh
npm install
```

Start the server and front end together:

```sh
npm start
```

Open the local app at [http://localhost:5173](http://localhost:5173). The front end uses the
local API server on port 3001. Stop the running app with `Ctrl+C`.

## Main flow

1. Open **Interviews** and create an interview with its company, role, interview type, date and
   time. Job description and personal notes can provide more context for recommendations.
2. Open **Questions** to add a custom question and choose its category. Custom questions can be
   edited or deleted; the built-in starter questions remain available.
3. Return to the dashboard and choose **Start practice** for an upcoming interview. The app
   recommends a question using the interview context, practice history, confidence, and whether
   the question has gone stale.
4. Write an answer, choose a confidence rating from 1 to 5, and select **Save practice**. The
   answer and rating become a practice attempt for that interview and question.
5. Read the dashboard to see upcoming interviews, questions needing practice, recommendation
   reasons, and category progress showing how many questions have been practiced.

Interviews and custom questions can also be edited or deleted from their management views.

## Final project rounds

### Interview readiness plan and answer quality

Round 1 adds an interview readiness plan with preparation milestones and a separate answer-quality
review. After saving a practice answer, use the rubric beside the example strong answer to score
whether the response answers directly, uses a specific example, explains ownership, includes a
result, and stays clear and concise. The dashboard shows milestone completion, reviewed-answer
quality, and a combined readiness estimate. Confidence remains a separate self-reported score.

### Company research workspace

Round 2 adds a Companies page with reusable company facts, talking points, and questions to ask,
plus separate role-specific research sections. Adding interviews for the same company reuses one
workspace, and the dashboard reminds you when the next interview still needs required company or
role research.

## Persistence and restart check

The server stores interviews, questions, and practice attempts in SQLite at
`data/interview-prep.db`. The database is created automatically when the server starts, and the
starter questions are seeded if they are not already present. The database file is local and is
ignored by Git.

The restart test writes an interview and a practice attempt through the app's HTTP API, stops the
server process, starts a new server process against the same SQLite file, and reads both records
back through the HTTP API. This verifies that app data and recorded practice activity survive a
server restart rather than only existing in memory.

## Tests and build

Run all tests from this folder:

```sh
npm test
```

Create a production front-end build:

```sh
npm run build
```

The test suite covers the health and CRUD API routes, validation and error responses,
recommendation ranking, dashboard progress, server startup, and the HTTP-API SQLite restart test.

## Deployment

Production settings, required secrets, Render configuration, and verification steps are documented
in [DEPLOYMENT.md](DEPLOYMENT.md). Local development continues to use `npm start` and the ignored
SQLite file under `data/`.

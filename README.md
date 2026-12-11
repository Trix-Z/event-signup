# Event Signup

A one-page event signup: visitors create an account, reserve a spot, and see only their own reservation.

Built with Vite + React and an [AWS Amplify Gen 3](https://aws.amazon.com/amplify/) backend (Postgres with email/password sign-in).

## How privacy works

The `reservations` table ([migrations/](migrations/)) has row-level security: each signed-in user can read, add, change and cancel only their own row, and a unique constraint allows one reservation per user. Visitors who aren't signed in can't read anything.

## Run locally

Needs Node.js 22.12+, the AWS CLI v2 and Docker.

```bash
npm install
aws amplifygen3 local run      # starts the local backend and the dev server
```

## Edit the event

Event name, date, place and description are in [src/event.ts](src/event.ts).

## Deploy

```bash
aws amplifygen3 deploy                 # preview environment
aws amplifygen3 deploy -e production   # production
```

## Check the access rules

[scripts/check-login.mjs](scripts/check-login.mjs) signs up two test users and checks that each sees only their own reservation. Run it against local or preview only, and delete the test users afterwards.

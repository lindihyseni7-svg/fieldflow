# FieldFlow

**The job list for people who work outside, also where there is no signal.**

A plumber works in a cellar, and an app that needs the internet is useless there. FieldFlow keeps the jobs on the phone. The worker starts a job, ticks points, writes notes, takes photos and lets the customer sign. When the signal is back, the phone sends everything to the office.

![The start page of FieldFlow](docs/images/start.webp)

## What it does

**The worker**, on a phone:

- sees the jobs of the day, with the way there and the phone number of the customer
- starts and finishes a job, and the time and place are saved
- ticks a checklist, writes notes and takes photos
- gets the signature of the customer with a finger

**The office**, on a computer or a phone:

- plans jobs and gives them to workers
- sees who works where, with every note and photo
- sends the customer a report that can be printed

<details><summary><b>Show picture: the phone without a signal</b></summary><br>

![The list, a job that waits for the connection, and the signature](docs/images/phone.webp)

</details>
<details><summary><b>Show picture: the office</b></summary><br>

![The list of all jobs beside one job](docs/images/office.webp)

</details>
<details><summary><b>Show picture: the report for the customer</b></summary><br>

![The report with times and signature](docs/images/report.webp)

</details>

The company and the customers in the pictures are made up.

## How it works without a signal

```mermaid
sequenceDiagram
  participant P as Phone
  participant S as Server
  Note over P: No signal
  P->>P: Start, Note, Photo wait in a queue
  Note over P,S: The signal is back
  P->>S: The photos themselves
  P->>S: The queue, and "I know version 41"
  S->>P: Version 44, the changed jobs, and what was refused
```

The phone doesn't send a changed job. It sends **what somebody did**: "started at 9:40", "ticked this point". So a worker can write a note while the office changes the address, and both stay.

| Problem | Answer |
|---|---|
| The answer gets lost and the phone sends again | The phone gives every action an id. The server does each id only once |
| The phone has to know what is new | Each team has a version number that grows with every change. The phone asks for everything after its last one |
| Two changes at the same moment | The number is taken with a lock on the team, so no phone can miss a change |
| The office cancelled the job in the meantime | The server refuses the action and says why. The phone shows it, with the words that were written |
| The phone is switched off | The queue is saved after every tap, before anything is sent |

The rules are in [`Actions.cs`](server/FieldFlow.Api/Jobs/Actions.cs), and the memory of the phone is in [`memory.ts`](app/src/core/memory.ts). Both work without a database or a screen, so they are easy to test.

## Security

- A worker gets only their own jobs from the server. The app doesn't have to hide anything.
- The token is kept in the keychain of the phone. The server saves only its hash. In a browser it is in the local storage, and a strict content security policy allows no foreign scripts.
- Photos and reports have long random addresses, because the customer has no account.
- The place is saved only when a job starts and ends, if the worker allows it. Nobody is followed in between.
- Passwords are hashed, and sign-ins are limited per minute.

## Built with

React Native, Expo, TypeScript, C#, ASP.NET Core 10, Entity Framework Core, PostgreSQL, xUnit, Vitest, Playwright, axe, Docker, GitHub Actions

| Folder | Content |
|---|---|
| `app/src/core` | The queue and the days, without a screen |
| `app/src/platform` | What a phone and a browser do differently: photos, token, place |
| `app/src/app`, `app/src/parts` | The pages and their parts |
| `server/FieldFlow.Api` | Accounts, jobs, sync and the report |

## Run it

```bash
docker compose up --build
```

Open http://localhost:5070 and choose one of the two demo buttons.

To work on the code, with .NET 10 and Node.js 22:

```bash
docker compose up -d db
dotnet run --project server/FieldFlow.Api --urls http://0.0.0.0:5070
npm --prefix app install && EXPO_PUBLIC_API_URL=http://localhost:5070 npm --prefix app run web
```

**On your phone:** copy `app/.env.example` to `app/.env`, write the address of your computer in it, run `npm --prefix app start` and scan the code with Expo Go.

Tests: `dotnet test server/FieldFlow.Tests` needs PostgreSQL (`TEST_DATABASE`), `npm --prefix app test` needs nothing, and `npm --prefix app run e2e` needs the app on port 5070.

| Setting | What it is for |
|---|---|
| `ConnectionStrings__Database` | For example `Host=…;Database=fieldflow;Username=…;Password=…;SSL Mode=Require` |
| `App__BehindProxy` | `true` behind a proxy, for example on Render |

## Limits

The app sends its queue while it is open, not in the background. Photos are made smaller, to 1400 pixels, and are stored in the database, which is enough for small teams. A forgotten password can't be reset yet, because the server sends no emails. The browser tests use the web version. For iOS and Android, the tests only check that the app can be built.

---

Created by [Arlind Hyseni](https://arlindhyseni.online)

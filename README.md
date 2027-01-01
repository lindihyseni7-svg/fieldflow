# FieldFlow

**The job list for people who work outside, also where there is no signal.**

A plumber works in a cellar, and an app that needs the internet is useless there. FieldFlow keeps the jobs on the phone. When the signal is back, the phone sends everything to the office. The office plans the day on a board or a map, and the customer sees who comes.

<a href="https://fieldflow-g0ja.onrender.com"><img src="docs/live.svg" alt="Open the live site" width="330"></a>

*The free server sleeps when nobody uses it, so the first page can need up to a minute to load. After that it is fast. Try it as the office or as a worker, without an account.*

![The start page of FieldFlow](docs/images/start.webp)

## What it does

**The worker**, on a phone:

- accepts a job, drives, arrives, works, waits for parts and finishes, with every time saved
- ticks points, writes notes, takes photos and writes down the material
- gets the signature of the customer with a finger
- does all of this without a signal too

**The office**, on a computer or a phone:

- pulls jobs to a person and a time, for a day or a week, and sees when two of them overlap
- sees the jobs on the map, and the worker who is on the way, if they allow it
- gets a recommendation for the best person, **with the reasons**. The office always decides
- gets news about the work a moment later, without reloading the page
- keeps devices with their history, warranty, next service and a QR code
- sees reports about time, stars and jobs, and saves them as a table

**The customer**, without an account:

- asks for a visit on the page of the company
- follows the visit, writes to the team and reads the answer
- gets the report with photos, material and signature, and gives stars

![Four steps on a phone: the day, what the customer sees, the work, and the signature](docs/images/phone.webp)

<details><summary><b>Show picture: the board for a day</b></summary><br>

![A column for each worker, with the jobs at their hours](docs/images/board.webp)

</details>
<details><summary><b>Show picture: who fits best, and why</b></summary><br>

![Two workers with the reasons for and against them](docs/images/advice.webp)

</details>
<details><summary><b>Show picture: the map</b></summary><br>

![The jobs of the day on the map of Prishtina](docs/images/map.webp)

</details>
<details><summary><b>Show picture: the start page of the office</b></summary><br>

![What needs a look, the team, the map and the news](docs/images/office.webp)

</details>
<details><summary><b>Show picture: a device with its code</b></summary><br>

![A boiler with its warranty, service and QR code](docs/images/device.webp)

</details>
<details><summary><b>Show picture: reports</b></summary><br>

![Numbers, bars for each day, and a table with each person](docs/images/reports.webp)

</details>
<details><summary><b>Show picture: the report for the customer</b></summary><br>

![The report with times and material](docs/images/report.webp)

</details>

The company, the customers and the numbers in the pictures are made up.

## The parts

```mermaid
flowchart LR
  subgraph App["One app: iOS, Android, browser"]
    Q[Queue on the phone] --- V[Pages]
    R[Recommendation] --- V
  end
  C[Page for the customer] -->|form| API
  Q -->|what somebody did| API[ASP.NET Core API]
  API -->|changes since version 41| Q
  API --> DB[(PostgreSQL)]
  API -->|address to place| N[OpenStreetMap search]
  V -->|map pictures| T[OpenStreetMap tiles]
```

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

**News without reloading.** The app asks "is there anything after version 41?" and the server waits with its answer until something happens, or for 25 seconds. That needs no second connection and works behind every proxy.

**The recommendation** is a short function, [`advice.ts`](app/src/core/advice.ts), not an AI. It gives points for skills, tools, free hours and a short way, and takes points for a clash or a day off. The page shows each reason, so nobody has to believe a number.

The rules for actions are in [`Actions.cs`](server/FieldFlow.Api/Jobs/Actions.cs), and the memory of the phone is in [`memory.ts`](app/src/core/memory.ts). Both work without a database or a screen, so they are easy to test.

## Security

- A worker gets only their own jobs from the server. The app doesn't have to hide anything.
- The token is kept in the keychain of the phone. The server saves only its hash. In a browser it is in the local storage, and a strict content security policy allows no foreign scripts.
- Photos and reports have long random addresses, because the customer has no account.
- The place is saved when a worker leaves, arrives, starts and finishes, if they allow it. The office can follow them only between “I’m on my way” and “I’m here”, only if the worker switches it on in that job, and only the last place is kept.
- The form for customers has a trap for spam programs and a limit per minute.
- Passwords are hashed, and sign-ins are limited per minute.

## Built with

React Native, Expo, TypeScript, C#, ASP.NET Core 10, Entity Framework Core, PostgreSQL, xUnit, Vitest, Playwright, axe, Docker, GitHub Actions

| Folder | Content |
|---|---|
| `app/src/core` | The queue, the recommendation, clashes, reports and the map, without a screen |
| `app/src/platform` | What a phone and a browser do differently: photos, token, place, pulling jobs |
| `app/src/app`, `app/src/parts` | The pages and their parts |
| `server/FieldFlow.Api` | Accounts, jobs, sync, devices and the pages for customers |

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
| `ConnectionStrings__Database` | The address of the database, as `postgresql://…` or `Host=…` |
| `App__BehindProxy` | `true` behind a proxy, for example on Render |

## Limits

- The app sends its queue and its place while it is open, not in the background. There are no push messages to a closed phone.
- Drive times are a guess from the distance, not from the streets or the traffic.
- Waiting requests are kept in the memory of one server. More servers would need PostgreSQL `LISTEN/NOTIFY` for that.
- Photos are made smaller, to 1400 pixels, and are stored in the database, which is enough for small teams.
- A forgotten password can't be reset yet, because the server sends no emails.
- Dates on the page for the customer are in UTC.
- The browser tests use the web version. For iOS and Android, the tests only check that the app can be built.
- The public map and address search of OpenStreetMap are made for light use. A big company needs its own.

## Photos and maps

The photos are from Flickr under [CC BY 2.0](https://creativecommons.org/licenses/by/2.0/), cut and made smaller: [technician](https://www.flickr.com/photos/dertrauringjuwelier/5182170712) by trauringjuwelier, [workshop](https://www.flickr.com/photos/navcent/17642884896) by U.S. Naval Forces Central Command, [drop](https://www.flickr.com/photos/pshan427/764271537) by pshutterbug, [van](https://www.flickr.com/photos/kelvynskee/9680000510) by Kelvyn Skee, [boiler](https://www.flickr.com/photos/archiefalkmaar/21664912662) by Regionaal Archief Alkmaar, [hands](https://www.flickr.com/photos/icpigallery/8169582170) by Interlocking Concrete Pavement Institute, [sink](https://www.flickr.com/photos/hanataro/689823158) by Lonnie and [kitchen](https://www.flickr.com/photos/homesower/8394124620) by Joffre Essley. Maps: © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

---

Created by [Arlind Hyseni](https://arlindhyseni.online)

[MIT License](LICENSE). The photos keep their own licence, CC BY 2.0.

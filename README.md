# AgileGamifAI

**Interactive games for Agile teams — AI-generated, human-experimented.**

## ▶ Try it live: [agile-gamifai.netlify.app](https://agile-gamifai.netlify.app/)

AgileGamifAI is a playground and library of games and activities for Agile
teams: retrospectives, team building, estimation, planning, prioritisation
and more. Browse the library, find a game that fits your team and the time
you have, open its facilitation guidance, or create a game of your own —
with optional AI help to fill in the gaps.

## What you can do

### 📚 Browse the game library

- Search by title and filter by framework (Scrum, Kanban, XP, Lean, LeSS,
  Nexus or general Agile), purpose, team size, duration, complexity,
  required Agile knowledge level, and accessibility.
- Saved games are loaded most popular first. If the library database is
  empty or unavailable, a built-in set of sample games is shown instead,
  so there is always something to explore.
- Each game page shows participants, duration, complexity, learning
  outcomes, materials, accessibility notes where provided, step-by-step
  instructions and facilitation tips — and a **Start Game** view to run
  the session from.

### ❤️ Keep favourites

Mark games as favourites and revisit them in the **Favorites** view during
your visit.

### ✨ Create your own game

- Fill in as much or as little as you like — title, framework, purpose,
  participants, duration, materials, learning outcomes, instructions and
  facilitation tips — then save it to the library for your visit.
- Or use **Generate Missing Details with AI**: the fields you have filled
  in are sent to an AI model, which completes the missing ones and
  returns a full game for you to review and edit before saving. If the
  AI service is unavailable, manual creation still works as normal.

The site is responsive, so it works on a phone or tablet in the room as
well as on a desktop.

## How it works

AgileGamifAI is a React 19 + TypeScript single-page app built with Vite 7
and styled with Tailwind CSS v4. It is hosted on
[Netlify](https://www.netlify.com/), where serverless functions handle
the database and AI calls so that no credentials ever reach the browser:
saved games live in a [Neon](https://neon.tech/) serverless Postgres
database (accessed server-side only), and AI generation runs through
Hugging Face from the same functions.

[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5-3178C6?logo=typescript)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind%20CSS-4-06B6D4?logo=tailwindcss)](https://tailwindcss.com/)
[![License: MIT](https://img.shields.io/badge/License-MIT-blue)](LICENSE)

## About this repository

This repository holds the source of the live site for transparency. The
project is not offered for installation or collaboration — please use the
[live site](https://agile-gamifai.netlify.app/) instead.

## Support

If AgileGamifAI helps your team, you can
[buy me a book 📚](https://coff.ee/AgileGamifAI) or star this repository.

## License

MIT — see [LICENSE](LICENSE).

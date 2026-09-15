# Phase 13 — Design audit

**Estimate:** 40–80K tokens · 20–35 min · two sub-phases
**Depends on:** everything · **Unlocks:** the dashboard.html port

## Goal

Make the checks mechanical so drift cannot creep back, and close the two things phase 0 left open.

## Why now

This is the last point before the `dashboard.html` port roughly doubles the surface area. Every
check added here applies to that work for free.

## Sub-phases

| # | What | Tokens | Depends on |
|---|---|---|---|
| [13a](phase-13a.md) | Checks 18–27 as scripts and lint rules | 20–40K | — |
| [13b](phase-13b.md) | Accessibility, dark mode, screenshot pass | 20–40K | 13a |

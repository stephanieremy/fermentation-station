# Fermentation Station

A mobile app concept for tracking home fermentation and seeing which batch needs attention next.

Home fermenters can have several batches going at once, from sourdough and kefir to kombucha and fermented vegetables. Each batch has its own stages and timing. Fermentation Station brings the batches and their next checks into one place.

## Product discovery

Discovery began with everyday fermentation routines. The work identified three moments worth supporting: starting a batch, knowing when to check it, and keeping track of its current stage. These needs informed the user flows and mobile mockups.

The home screen was designed around one question: **Which batch should I check next, and when?** Usability testing will help determine whether people can answer that question at a glance and find the right batch from a reminder.

## What the prototype covers

- **Create a batch.** Choose a ferment type, name the batch, and optionally schedule a first reminder with a date and time.
- **See what to check next.** Pending checks from previous days appear first, followed by today's checks in time order. Both groups use the same neutral status so the date and time communicate priority without an overdue warning.
- **Open a batch from a reminder.** Each scheduled reminder is designed to send one notification with the batch name and the check to perform. In the interactive Figma prototype, tapping the notification opens the batch detail.

The Figma design system defines color and typography styles, reusable form controls, status labels, and illustrated ferment icons. A single form field component supports text, date, and time controls, with a persistent label and optional help or error text.

## Project status

**Product discovery and interactive Figma prototype.** App implementation for iOS and Android is planned. The next usability question is whether people can mark a check as complete and recognize that it has been cleared from their to-do list.

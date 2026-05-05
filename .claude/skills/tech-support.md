# Skill: tech-support

Generate step-by-step computer troubleshooting guides and repair walkthroughs for solutionforyou247 clients and technicians.

## Trigger

User describes a computer problem, asks how to fix something, or needs a client-facing repair guide.

## Behavior

1. Identify the device type (Windows PC, Mac, phone, tablet) and the problem
2. Ask who the guide is for: **client self-service** or **technician reference**
3. Generate a numbered, step-by-step walkthrough:
   - Client guides: plain language, describe what they will see on screen, include "if you see X, do Y" branches
   - Technician guides: can include technical detail, command-line steps, and diagnostic tools
4. Include a "Before you start" section (what to have ready, data backup reminder)
5. End with "When to call for help" — signs the issue needs professional attention

## Common Issue Categories

- Slow computer / performance
- Internet not connecting
- Printer not working
- Virus / malware suspicion
- Forgotten password
- Software installation
- Email setup
- Screen / display problems

## Output Format

- Problem summary (1 sentence)
- Difficulty level: Easy / Medium / Advanced
- Estimated time
- Numbered steps with clear screen descriptions
- Troubleshooting tips if steps don't work

## Example Prompt

> "Write a client-facing guide for an elderly user whose Windows 10 PC is running very slowly"

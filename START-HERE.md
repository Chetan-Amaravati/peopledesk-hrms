# START HERE: PeopleDesk HRMS

You already have a complete, checked Excel submission in `data/`. The web app is the extra layer that makes you stand out. Do things in this order.

## Step 1 (1.5 h): Understand the Excel workbook
Open `data/PeopleDesk_HRMS_Workbook.xlsx`.
1. Read the Guide and Assumptions sheets.
2. In Attendance, change one code (for example make EMP005 "A" on one day). Watch Attendance %, then Payroll for EMP005, change. Change it back.
3. Click the formula cells in Payroll (PF, ESI, Net Pay) and read each formula aloud.
4. Read `docs/hr-formulas-cheatsheet.md` with the Karthik worked example.
You must be able to explain these numbers. This is what the assessment grades most.

## Step 2 (1 h): Learn the five answers
Read `docs/task7-answers.md` and say each answer aloud in your own words. Read `docs/workflow-explanation.md` once.

## Step 3 (4-5 h): Build the web app in Antigravity
1. Open this whole folder in Antigravity (the folder that contains AGENTS.md).
2. Install Node.js if needed (`node -v` should work).
3. Open `docs/antigravity-master-prompt.md`, copy the prompt, Planning mode, paste.
4. The agent builds in 4 milestones and stops after each. Run it, check it, then type: `Milestone approved. Continue.`
5. After each milestone, ask: "Explain the main files and how data flows, like I am a beginner."

## Step 4 (1 h): Export and package
- Use the app's Export buttons to save report files into `exports/`.
- Take 6 screenshots into `screenshots/` (dashboard, employees, attendance, payroll, payslip, reports).
- Submit the workbook, the exports and a link or zip of the app.

## Step 5 (1 h): Practise the explanation
Open the app and the workbook side by side. Show that the same employee has the same net pay in both. Then practise the five answers.

## If you are short on time
Submit the workbook plus `docs/` first, because it already covers every deliverable. Then build the app as far as you can and describe the rest as "planned".

## Honesty note
Say that you used AI tools to speed up the setup and then reviewed and tested the numbers yourself. Only claim what you can explain.

# Cron Jobs

This directory contains cron jobs for the Mindefy Management system.

## Current Cron Jobs

### Checkout Reminder (`checkoutReminder.js`)

**Schedule:** Runs daily at 6:00 AM Indian Standard Time (00:30 AM UTC)

**Purpose:** This cron job checks for employees who forgot to check out the previous day and sends an email notification to HR and Admin staff.

**Functionality:**
1. Searches for attendance records from the previous day with 'ongoing' status
2. Generates a list of employees who didn't check out
3. Sends an email to HR and Admin staff with the list of employees who forgot to check out

**Email Template:** The email uses the `forgot-checkout.js` template in the templates directory.

### Monthly Attendance Report (`attendanceReport.js`)

**Schedule:** Runs on the 1st day of each month at 01:00 AM UTC (06:30 AM IST)

**Purpose:** This cron job generates a comprehensive Excel report of employee attendance and leave data for the previous month and emails it to HR staff.

**Functionality:**
1. Generates an Excel report with three worksheets:
   - Summary: Overall attendance statistics for each employee
   - Attendance Details: Daily attendance records with check-in/out times
   - Leave Records: Details of all leave requests
2. Applies professional formatting with the company's branding colors
3. Emails the report as an attachment to all HR staff

**Email Template:** The email uses the `attendance-report.js` template in the templates directory.

## Adding New Cron Jobs

To add a new cron job:

1. Create a new file in this directory with your cron job implementation
2. Export a function that schedules the cron job
3. Import and call your function in `index.js`

## Cron Schedule Syntax

Cron schedules use the following format:

```
* * * * *
│ │ │ │ │
│ │ │ │ └── Day of the Week (0-7, where 0 and 7 are Sunday)
│ │ │ └──── Month (1-12)
│ │ └────── Day of the Month (1-31)
│ └──────── Hour (0-23)
└────────── Minute (0-59)
```

Example:
- `30 0 * * *` - Runs at 00:30 UTC every day
- `0 1 1 * *` - Runs at 01:00 UTC on the 1st day of each month
- `0 */2 * * *` - Runs every 2 hours
- `0 0 1 * *` - Runs at midnight on the first day of each month

For more complex scheduling needs, refer to the [node-cron documentation](https://github.com/node-cron/node-cron#cron-syntax).

## Timezone Considerations

All cron jobs use UTC timezone by default. The checkout reminder is scheduled to run at 00:30 UTC, which is 6:00 AM Indian Standard Time (IST is UTC+5:30). 
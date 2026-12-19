PROJECT HANDOFF: Personal Time Tracker & Invoice Manager
1. Project Overview
Build a polished, mobile-first personal time-tracking and invoicing application.

The application is intended for one user, who currently works for a client named Dominique.

The user currently:

Tracks working hours mentally.
Has no reliable clock-in/clock-out system.
Manually creates invoices in Canva.
Struggles to consistently send invoices every Friday.
Needs a simple way to record work sessions and generate professional weekly invoices.
The objective is to replace this manual workflow with a single application that handles time tracking, timesheets and invoice generation.

2. Core Technical Requirements
Build the application as a Progressive Web App (PWA).

Preferred technology stack:

React
Vite
TypeScript
Tailwind CSS
IndexedDB for persistent local data storage
jsPDF for PDF invoice generation
Service worker for offline functionality
IMPORTANT:

This application must NOT require:

A backend server.
A paid hosting service.
A database subscription.
User authentication through an external provider.
A paid API.
All application data should be stored locally on the user's device.

The application should work offline after the initial installation.

It should be installable on iPhone and Android through the browser's Add to Home Screen functionality.

3. Design Requirements
The application should look like a polished, premium mobile application.

Design direction:

Minimalist.
Modern.
Professional.
Clean typography.
Intuitive navigation.
Plenty of whitespace.
Rounded cards and buttons.
Subtle animations.
Professional neutral colour palette with a restrained green accent.
Avoid making the application look like a generic spreadsheet or administrative dashboard.

Prioritise mobile usability.

The interface should be designed for someone who wants to open the app, clock in, and get back to work within seconds.

Use a responsive layout that also works on desktop.

Bottom navigation should contain:

Home
Timesheet
Invoices
Settings
4. Home Dashboard
The home screen should display:

Current Status
Whether the user is currently clocked in.
Current session start time.
Live elapsed session timer.
Large clock-in or clock-out button.
Today's Summary
Total hours worked today.
Number of sessions today.
Most recent work description.
Weekly Summary
Total hours worked this week.
Estimated weekly earnings.
Number of recorded sessions.
Invoice status.
Quick Actions
Clock in.
Clock out.
Add manual session.
View current week's timesheet.
Generate invoice.
5. Clock-In / Clock-Out System
This is the primary functionality.

When the user presses Clock In:

Record the current local date and time.
Create a new work session.
Change the application status to CLOCKED IN.
Display a running timer.
When the user presses Clock Out:

Record the current local date and time.
Calculate the session duration.
Save the completed session.
Change the application status to CLOCKED OUT.
Prompt the user to enter or confirm a work description.
Each session should contain:

Unique session ID.
Start timestamp.
End timestamp.
Duration in minutes.
Work description.
Date.
Optional notes.
Creation timestamp.
Last modified timestamp.
Allow users to:

Edit a session.
Delete a session with confirmation.
Manually add a session.
Correct forgotten clock-in or clock-out times.
Add notes to an existing session.
Prevent multiple simultaneous active sessions.

If the application is closed while the user is clocked in, the session must remain active and recover correctly when the application is reopened.

The timer must calculate elapsed time using timestamps rather than relying on a continuously running JavaScript timer.

Include a warning if the user has an active session that appears unusually long.

6. Timesheet
Create a dedicated weekly timesheet screen.

Features:

Weekly calendar navigation.
Previous and next week buttons.
List all work sessions.
Group sessions by day.
Display start and end times.
Display individual session durations.
Display work descriptions.
Display daily totals.
Display weekly totals.
Allow manual editing and deletion.

The weekly timesheet should be the source of truth for invoice calculations.

Use Monday as the default start of the working week.

Allow the user to select a different billing period when generating an invoice.

7. Invoice Generator
Create a professional PDF invoice generator.

The invoice should automatically retrieve all completed work sessions from the selected billing period.

Invoice information:

Sender Information
Full name.
Business name (optional).
Address.
Email.
Phone number.
Payment/bank details.
Client Information
Client name: Dominique.
Company name (optional).
Billing address.
Email.
All information should be editable through Settings.

Invoice Information
Unique invoice number.
Invoice date.
Due date.
Billing period.
Payment terms.
Invoice Line Items
Display the individual work sessions with:

Date.
Description.
Hours worked.
Hourly rate.
Line total.
At the bottom, calculate:

Total hours.
Hourly rate.
Subtotal.
Additional charges (optional).
Total amount due.
Use accurate decimal calculations and store time durations as integer minutes to avoid rounding errors.

PDF Design
The generated PDF should look professional and suitable for sending to a business client.

Design should include:

Clear invoice heading.
Professional sender and client information.
Structured line-item table.
Clearly visible total amount.
Payment instructions.
Clean typography.
Consistent spacing.
Create a PDF preview before allowing the user to download or share it.

8. Invoice History
Create an invoice history screen.

Display:

Invoice number.
Invoice date.
Billing period.
Total hours.
Total amount.
Invoice status.
Statuses:

Draft.
Ready to Send.
Sent.
Paid.
Allow the user to:

Open an old invoice.
Download an old PDF.
Regenerate an invoice.
Mark an invoice as sent.
Mark an invoice as paid.
IMPORTANT: Once an invoice is marked as sent, preserve a snapshot of the invoiced sessions and financial calculations.

Do not silently change historical invoices when timesheet entries are edited later.

If an already invoiced session is changed, clearly notify the user that the invoice may need revision.

9. Email Integration
Add a Send Invoice button.

The ideal workflow:

Generate invoice.
Preview invoice.
Press Send Invoice.
Open the device's native sharing interface.
Allow the user to share the PDF through their email application.
Where supported, prepopulate:

Recipient.
Email subject.
Email body.
Suggested subject:

Weekly Invoice - [Invoice Number] - [Billing Period]

Suggested email:

Hi Dominique,

Please find attached my invoice for the week of [start date] to [end date].

The invoice includes a breakdown of the hours worked and the associated descriptions.

Thank you!

Best regards, [User Name]

Do not claim that an email has been sent automatically.

The user must confirm and send the email through their email application.

10. Settings
Create a settings page with the following sections.

Personal Information
Name.
Business name.
Email.
Phone.
Address.
Client Information
Client name.
Company.
Email.
Billing address.
Payment Information
Hourly rate.
Bank name.
Account holder.
Routing/account details or other preferred payment instructions.
Payment terms.
Invoice Settings
Invoice prefix.
Starting invoice number.
Default billing period.
Default invoice due date.
Currency.
App Settings
Theme.
Week start day.
Default work description.
Data export.
Data import.
Clear application data.
Do not hardcode private information.

Sensitive payment information should remain on the device and should not be included in the application's source code.

11. Reminders and Notifications
Add a Friday invoice reminder feature.

The app should:

Remind the user to review the weekly timesheet.
Remind the user to generate an invoice.
Highlight weeks that have not yet been invoiced.
Warn about active clock-in sessions.
Use local notifications where reliably supported.

Do not depend on push notifications or a backend server.

If browser notification support is limited, provide an in-app reminder and a visible weekly invoice status.

12. Data Storage and Backup
Use IndexedDB for persistent storage.

Create a simple and maintainable data structure for:

Settings.
Work sessions.
Invoices.
Invoice line-item snapshots.
Requirements:

Data survives application restarts.
Data survives offline usage.
No external database.
No unnecessary network requests.
Graceful handling of storage errors.
Implement JSON export and import.

Also provide an option to export a backup file.

Consider encrypted backups for sensitive financial information.

Do not store sensitive information in publicly accessible source files.

13. PWA Requirements
Implement:

Web app manifest.
Application name.
Custom application icon.
Service worker.
Offline caching.
Standalone display mode.
Mobile responsive layouts.
Appropriate theme colours.
The application should be installable on both iOS and Android.

The application should remain functional without an internet connection after initial loading.

14. Error Handling and Reliability
Pay particular attention to:

Forgotten clock-outs.
Application closing while a session is active.
Incorrect system times.
Duplicate sessions.
Editing invoiced sessions.
PDF generation failures.
Data import/export failures.
Accidental deletion.
Ask for confirmation before destructive actions.

Use clear, friendly error messages.

Never silently discard work-session data.

15. Development Instructions
Build this project in stages.

STAGE 1: Create the project structure, navigation, design system and home dashboard.

STAGE 2: Implement clock-in, clock-out and session management.

STAGE 3: Implement weekly timesheets and calculations.

STAGE 4: Implement settings and persistent local data storage.

STAGE 5: Implement professional PDF invoice generation.

STAGE 6: Implement invoice history and email sharing.

STAGE 7: Implement PWA installation and offline functionality.

STAGE 8: Test thoroughly on mobile devices.

Do not attempt to build everything as one enormous component.

Use clean, modular, maintainable code.

Provide clear instructions for running the application locally and deploying it using free static hosting.

After completing each stage, explain what has been implemented and identify any outstanding issues.

16. Definition of Done
The application is complete when the user can:

Open the application on her phone.
Clock in with one tap.
Record a description of her work.
Clock out with one tap.
Review her weekly hours.
Correct or add sessions.
Generate a professional weekly PDF invoice.
See her correct payment information on the invoice.
Share the invoice through her email application.
Review previously generated invoices.
Use the application without an internet connection.
Back up and restore her data.
The finished product should feel like a small, polished, private business application rather than a prototype.

Prioritise reliability, simplicity and ease of use over unnecessary features.
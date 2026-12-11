# Company Research Workspace

## Goal

Give interview candidates one reusable workspace for researching each company, while keeping
role-specific preparation separate when the candidate applies to multiple roles at that company.
The workspace should make missing research visible before the next interview.

## Data model

The application stores a company profile keyed by a normalized company name. Normalization trims
leading and trailing whitespace and compares names case-insensitively, so `Figma` and `figma`
reuse the same profile.

Each company profile stores shared research:

- company facts
- general talking points
- general questions to ask

Each company can have multiple role research records. A role record stores:

- the role name
- role requirements
- role-specific talking points
- role-specific questions to ask

When an interview is created, the server creates or reuses the company profile and creates or
reuses the matching role record. Interviews remain connected to their company and role research.
Deleting an interview never deletes company or role research, including when it was the last
interview for that company.

## User experience

The main navigation gains a Companies view. It lists saved companies and opens a workspace for a
selected company. The workspace shows:

1. shared company research with editable fields;
2. associated interviews;
3. role sections with editable role-specific fields; and
4. an obvious incomplete state when required research is missing.

The student can open the workspace from an upcoming interview. The dashboard also shows a prompt
for the next upcoming interview when its company facts or role requirements are incomplete. The
prompt names what is missing and links to the matching company and role section.

Research completion is based on whether the shared company facts and role requirements contain
content. It does not depend on word count and does not claim that research quality can be judged
automatically.

## API and boundaries

Authenticated API endpoints support listing companies, reading a company workspace, creating or
updating shared research, and creating or updating role research. Interview creation and updates
use the same normalization and association logic so duplicate company profiles are not created.

The feature does not fetch external company information, scrape websites, or send personal
interview notes outside the application. All research is entered by the student and stored in the
existing SQLite database.

## Error handling and persistence

- Blank company names and blank role names continue to be rejected by existing interview validation.
- A missing company or role returns a normal not-found API response.
- Research saves return validation errors without discarding the last saved version.
- Company profiles, role sections, associations, and dashboard completion state survive a server
  restart through the existing database.
- Existing interview, practice, readiness, authentication, and restart behavior continues to work.

## Success criteria

- Adding two interviews for the same company reuses one company profile.
- Two roles at one company have separate role-specific research sections.
- Shared facts, general talking points, general questions, role requirements, role talking points,
  and role questions can be saved and loaded.
- The Companies page exposes the workspace and associated interviews.
- The dashboard identifies incomplete research for the next interview and links to the correct
  workspace.
- Deleting an interview leaves company research available.
- Tests cover normalization, reuse, separate roles, incomplete reminders, persistence, and
  regression of the existing readiness and practice features.

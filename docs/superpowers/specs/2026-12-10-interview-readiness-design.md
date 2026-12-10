# Interview Readiness Plan and Answer Quality

## Goal

Help a student prepare for a specific interview by showing which preparation milestones are
complete and by evaluating practice answers against visible examples and a consistent rubric.
The feature must distinguish answer quality from confidence: confidence records how sure the
student feels, while answer quality records whether the answer demonstrates the elements of a
strong interview response.

## User experience

Each interview has a readiness area with two parts:

1. A milestone checklist for preparation work, including researching the company, reviewing the
   role, preparing questions to ask, completing practice, and reviewing weak areas.
2. An answer-quality summary based on the practice answers saved for that interview.

The dashboard shows milestone completion, average Answer Quality, and a combined readiness
estimate. The combined estimate is explicitly labeled as a preparation indicator, not a promise
of interview performance.

When the student saves a practice answer, the practice flow offers an answer-quality review.
The review shows the student's answer beside a strong example answer when one exists, and asks
the student to score five criteria from 0 to 2:

- Directly answers the question.
- Uses a specific example.
- Explains the student's actions or ownership.
- Includes a result or measurable outcome.
- Is clear and concise.

The five criteria produce an Answer Quality score out of 10. The existing confidence rating,
which is a 1–5 self-report, remains visible and stored separately and does not contribute to the
Answer Quality score.

Starter questions have example answers that demonstrate the rubric. A custom question may have
an optional example answer. If it has none, the rubric remains available without inventing a
benchmark.

## Scoring and readiness

Answer Quality is the sum of the five 0–2 criterion scores. For an interview, the answer-quality
component is the average of its reviewed practice answers, normalized to a percentage. If no
practice answer has been reviewed, the component is unscored rather than treated as zero.

Milestone completion is the percentage of that interview's required milestones marked complete.
When both components have data, the readiness estimate is the average of milestone completion
and average Answer Quality. When only one component has data, the interface shows that component
and explains what is still missing instead of implying a complete assessment.

## Data and boundaries

The server stores milestones per interview, example answers per question, and the five rubric
scores for each practice attempt. Existing practice answers and confidence values remain valid;
new review data is optional so existing records continue to load.

Starter example answers are seeded as course-safe reference content. Custom-question example
answers are entered by the student and are not required.

The feature does not claim to predict hiring outcomes, replace human feedback, or use confidence
as a proxy for answer quality. It does not require an external AI service or send interview data
outside the application.

## Success criteria

- A student can create or open an interview and see its readiness milestones.
- A student can mark milestones complete and see completion update.
- A student can save a practice answer with a confidence rating and separately review its five
  answer-quality criteria.
- The review displays an example answer for starter questions and keeps the student's confidence
  score separate from Answer Quality.
- The dashboard shows the interview's milestone progress, answer-quality result, and readiness
  estimate with clear incomplete-state messaging.
- Existing interview, question, practice, restart, and authentication behavior continues to work.
- Tests cover persistence, scoring, incomplete states, and the distinction between confidence and
  Answer Quality.

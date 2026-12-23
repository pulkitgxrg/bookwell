from app.ai.schemas import Issue

PATIENT_STEPS = {"ask-details", "ask-prescription", "start-booking"}


def resolve_issue(issue: Issue) -> str:
    """Decide the next step for a request or problem. The model reports, Python decides."""
    step = next_step(issue)
    if step not in PATIENT_STEPS | {"escalate"} and not issue.booking_id:
        return "ask-details"
    return step


def next_step(issue: Issue) -> str:
    if issue.problem == "new-booking":
        if issue.service in {"lab-test", "home-collection", "scan"} and not issue.test_names:
            return "ask-details"
        if issue.service == "scan" and not issue.prescription_shared:
            return "ask-prescription"
        return "start-booking"

    if issue.problem == "reschedule":
        return "reschedule-booking"
    if issue.problem == "cancel":
        return "cancel-booking"
    if issue.problem == "missed-home-visit" and issue.service == "home-collection":
        return "rebook-home-visit"

    if issue.problem == "report-delayed":
        if issue.days_since_visit is None:
            return "ask-details"

        return "check-report-status" if issue.days_since_visit <= 2 else "escalate"

    return "escalate"
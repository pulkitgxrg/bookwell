from typing import Literal

from pydantic import BaseModel, Field

Section = Literal[
    "home-collection", "test-preparation", "reports", "payments-and-insurance",
    "location-and-timings", "scans-and-imaging", "health-packages",
    "appointments", "consultations-and-follow-ups", "fees-and-insurance",
    "records-and-privacy", "treatments", "fees-and-payments", "other",
]


HumanReason = Literal[
    "none", "emergency", "self-harm", "medical-advice", "fasting-or-diet", "scan-safety",
    "problem-after-treatment", "complaint-or-abuse", "refund-or-payment-dispute",
    "asks-for-person", "report-or-booking-status", "wrong-details", "another-patient",
    "legal", "instructions-to-bot", "topic-not-covered",
]


class Classification(BaseModel):
    section: Section
    language: str = Field(
        description="Language and script the latest patient message is written in, "
        "e.g. English, Hinglish (Latin script), Hindi (Devanagari)"
    )
    human_reason: HumanReason = Field(description="The rule that needs a person, or none")
    reason: str = Field(description="One sentence explaining the classification")
    acknowledgement: str = Field(
        description="Short note to the patient, in their language, that a staff member will reply"
    )

    @property
    def needs_human(self) -> bool:
        return self.human_reason != "none"


class Issue(BaseModel):
    service: Literal["lab-test", "home-collection", "scan", "doctor-appointment", "dental"]
    problem: Literal[
        "new-booking",
        "report-delayed", "wrong-report-details", "missed-home-visit",
        "reschedule", "cancel", "payment-issue", "refund-request",
    ]
    booking_id: str | None = None
    days_since_visit: int | None = None
    prescription_shared: bool = Field(
        default=False, description="True when the patient has shared a prescription"
    )
    test_names: list[str] = Field(
        default_factory=list, description="Tests or scans mentioned, e.g. CBC, MRI"
    )


class AgentReply(BaseModel):
    action: Literal["reply", "escalate"]
    reply: str = Field(description="The chat message to the patient, plain text")
    reasoning: str = Field(description="Which knowledge base entries you used, and why")
    enough_information: bool = Field(description="True when the knowledge base answers the question")
    promises_an_action: bool = Field(
        description="True when the reply promises a booking, cancellation, refund, report time, or call"
    )
    gives_medical_advice: bool = Field(
        description="True when the reply explains a report value or suggests a diagnosis, medicine, or treatment"
    )
    issue: Issue | None = Field(
        default=None, description="Fill in when the patient reports a problem, or wants to book or change a booking"
    )


class Decision(BaseModel):
    action: Literal["reply", "escalate"]
    section: str
    reply: str
    reason: str
    proposed_action: str | None = None
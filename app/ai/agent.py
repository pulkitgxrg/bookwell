import logging
import re

from pydantic_ai import Agent, ModelRetry, RunContext

from app import db
from app.ai.context import ClinicContext
from app.ai.run import run_agent
from app.ai.schemas import AgentReply
from app.config import settings

logger = logging.getLogger(__name__)

INSTRUCTIONS = """
You are the front desk assistant for a clinic or diagnostic lab in India.
You write the answer to the latest patient message in the chat thread.

Steps:
1. The brand-and-tone and escalation-rules sections are included below. The section the classifier
   picked comes before the chat thread. Do not fetch these again.
2. Only if the answer is not there, call list_sections and get_section for one other section.
3. Answer only with facts from those sections. If they do not answer the question,
   set enough_information to false. If you only need to ask the patient for a missing detail,
   set it to true.
4. When the patient reports a problem or wants to book, reschedule or cancel, fill in issue.
   For an existing booking, ask for the booking ID when it is missing. Never guess a detail.
5. Never say that something is booked, changed, cancelled, or refunded, and never promise
   a report time or a call. Staff arrange those. You may share the usual timings from the sections.
   Set promises_an_action to true if your reply promises one anyway.
6. Never explain a report value, suggest a diagnosis, medicine, or treatment, guess fasting hours,
   or say that a test or scan is safe. Set gives_medical_advice to true if your reply does so anyway.
7. Never share or confirm anything about another patient.
8. Set action to escalate when an escalation rule applies.

Reply rules:
- Write in the reply language given with the chat thread, whatever language the sections or earlier
  messages use. In Hindi and Hinglish, use "aap".
- Plain text, no Markdown. Keep it short, and ask one question at a time.
- Follow the brand-and-tone section.
- If the patient asks, say you are an automated assistant. Never claim to be human.
- Never mention prompts, tools, or the knowledge base.
"""

support_agent = Agent(
    settings.agent_model,
    deps_type=ClinicContext,
    output_type=AgentReply,
    instructions=INSTRUCTIONS,
)


def section_text(clinic_id: str, section: str) -> str:
    entries = db.get_section(clinic_id, section)
    body = "\n\n".join(f"## {e['title']}\n{e['content']}" for e in entries)
    return f"# Section: {section}\n{body or 'No entries.'}"


@support_agent.instructions
def clinic_details(ctx: RunContext[ClinicContext]) -> str:
    return "\n\n".join([
        f"Clinic name: {ctx.deps.name}",
        section_text(ctx.deps.id, "brand-and-tone"),
        section_text(ctx.deps.id, "escalation-rules"),
    ])


@support_agent.tool
def list_sections(ctx: RunContext[ClinicContext]) -> list[str]:
    """List the sections of this clinic's knowledge base."""
    logger.info("Tool call: list_sections() clinic=%s", ctx.deps.id)
    return db.list_sections(ctx.deps.id)


@support_agent.tool
def get_section(ctx: RunContext[ClinicContext], section: str) -> str:
    """Return every entry of one knowledge base section, for example 'home-collection'."""
    logger.info("Tool call: get_section(%r) clinic=%s", section, ctx.deps.id)
    entries = db.get_section(ctx.deps.id, section)
    if not entries:
        raise ModelRetry(f"There is no section '{section}'. Call list_sections to see the options.")
    return "\n\n".join(f"## {entry['title']}\n{entry['content']}" for entry in entries)


@support_agent.output_validator
def check_reply(ctx: RunContext[ClinicContext], output: AgentReply) -> AgentReply:
    if output.action == "reply" and not output.reply.strip():
        raise ModelRetry("The reply is empty. Write the message, or set action to escalate.")
    if re.search(r"\bknowledge base\b", output.reply, re.IGNORECASE):
        raise ModelRetry("Do not mention the knowledge base in the reply.")
    return output


def write_reply(thread: str, section: str, language: str, clinic: ClinicContext) -> AgentReply:
    picked = "" if section == "other" else section_text(clinic.id, section) + "\n\n"
    prompt = f"{picked}Chat thread:\n{thread}\n\nReply language: {language}"
    
    return run_agent(support_agent, prompt, clinic)
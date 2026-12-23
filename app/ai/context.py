from dataclasses import dataclass

@dataclass
class ClinicContext:
    id: str
    name: str
    sections: list[str]
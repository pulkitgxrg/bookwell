from fastapi import FastAPI

app = FastAPI(title="Bookwell - Your AI customer support")

@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
from fastapi import FastAPI

from app.kb_routes import router as kb_router

app = FastAPI(title="Bookwell - Your AI customer support")
app.include_router(kb_router)

@app.get("/health")
def health() -> dict:
    return {"status": "ok"}
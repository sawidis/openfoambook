"""Main FastAPI application for Aggelos OpenFOAM Dashboard."""

import os
from contextlib import asynccontextmanager
from pathlib import Path

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from .api import cases_router, studies_router
from .api.cases import init_case_manager


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Application lifespan handler."""
    # Initialize case manager with configured path
    cases_path = os.environ.get("AGGELOS_CASES_PATH", "./tutorials")
    cases_path = str(Path(cases_path).resolve())
    print(f"Initializing case manager with path: {cases_path}")
    init_case_manager(cases_path)
    yield


app = FastAPI(
    title="Aggelos",
    description="OpenFOAM Case Management Dashboard",
    version="0.1.0",
    lifespan=lifespan,
)

# Configure CORS for local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://localhost:3000"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Include routers
app.include_router(cases_router, prefix="/api")
app.include_router(studies_router, prefix="/api")


@app.get("/")
async def root():
    """Root endpoint."""
    return {
        "name": "Aggelos",
        "description": "OpenFOAM Case Management Dashboard",
        "version": "0.1.0",
    }


@app.get("/health")
async def health():
    """Health check endpoint."""
    return {"status": "healthy"}

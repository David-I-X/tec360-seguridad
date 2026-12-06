# ============================================
# Backend Dockerfile — FastAPI + Gunicorn
# ============================================
FROM python:3.15-slim AS base

# Prevent Python from writing .pyc files and buffer stdout/stderr
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1

WORKDIR /app

# System deps for psycopg2 and geoalchemy2
RUN apt-get update && apt-get install -y --no-install-recommends \
    gcc \
    libpq-dev \
    libgeos-dev \
    && rm -rf /var/lib/apt/lists/*

# Install Python deps
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt

# Copy application code
COPY app/ ./app/
COPY migrations/ ./migrations/
COPY alembic.ini .

# Create deterministic non-root runtime user (UID/GID 10001) and own app/upload directories
RUN addgroup --system --gid 10001 appuser && adduser --system --uid 10001 --ingroup appuser appuser \
    && mkdir -p /app/uploads/_private /opt/tec360-seguridad/uploads/_private/topups /opt/tec360-seguridad/uploads/_private/documents \
    && chown -R appuser:appuser /app /opt/tec360-seguridad/uploads

USER appuser

# Expose port
EXPOSE 8000

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=10s --retries=3 \
    CMD python -c "import urllib.request; urllib.request.urlopen('http://localhost:8000/health')" || exit 1

# Run with gunicorn + uvicorn workers (omit HTTP access logfile so WS query JWTs are not logged)
CMD ["gunicorn", "app.main:app", \
    "--worker-class", "uvicorn.workers.UvicornWorker", \
    "--workers", "1", \
    "--bind", "0.0.0.0:8000", \
    "--timeout", "120", \
    "--graceful-timeout", "30"]

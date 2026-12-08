FROM node:24-bookworm-slim AS frontend-build

WORKDIR /app
COPY package.json ./
RUN npm install --no-audit --no-fund
COPY . .
RUN npm run build

FROM python:3.12-slim AS app

ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    DJANGO_DEBUG=false \
    DJANGO_SECRET_KEY=container-build-only

WORKDIR /app
COPY requirements.txt ./
RUN python -m pip install --no-cache-dir -r requirements.txt
COPY . .
COPY --from=frontend-build /app/dist ./dist
RUN DATABASE_URL=postgresql://build:build@localhost:5432/build DJANGO_SECRET_KEY=container-build-only python manage.py collectstatic --noinput

EXPOSE 10000
CMD ["sh", "-c", "exec gunicorn backend.config.wsgi:application --bind 0.0.0.0:${PORT:-10000} --workers 1 --threads 4 --timeout 90"]

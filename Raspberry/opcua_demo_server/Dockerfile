FROM python:3.11-slim

WORKDIR /app

COPY requirements.txt .
RUN pip install --upgrade pip && pip install --no-cache-dir -r requirements.txt

COPY server.py anlage.py aufzeichnung.py simulation.py steuerung.py pruefen.py ./
COPY aufzeichnungen ./aufzeichnungen

# Die UAExpert-Exporte der Stationen werden von docker-compose nach
# /app/UAExpertExport eingehängt (siehe Raspberry/compose/docker-compose.yml).
ENV UAEXPORT_DIR=/app/UAExpertExport \
    PYTHONUNBUFFERED=1

# 4840 = Steuerung, 4841-4850 = Stationen 1-10 der Modellanlage
EXPOSE 4840-4850

CMD ["python3", "server.py"]
